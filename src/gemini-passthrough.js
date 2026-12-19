// ==================== 原生 Gemini API 透明透传模块 ====================
// 特性：
// - 兼容 /gemini/v1beta/...、/v1beta/...、/v1/models/{model}:{action}
// - 仅缓冲一次请求体字节，失败切 Key 重试时复用原始请求体
// - 剥离客户端认证头/参数，改用池内 Key 通过 x-goog-api-key 鉴权
// - 零重编码直通上游响应流（支持 alt=sse 等全部原生特性）

import { API_BASE_URL } from './constants.js';
import { executeWithFailover } from './failover.js';
import { normalizeModelName, CORS_HEADERS } from './utils.js';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

const STRIPPED_REQUEST_HEADERS = new Set([
  'authorization',
  'x-goog-api-key',
  'host',
  'content-length',
  'connection',
]);

/**
 * 解析原生 Gemini 透传路径
 * 支持可选 /gemini 前缀
 * @param {string} pathname
 * @returns {{ geminiPath: string, modelName: string, action: string, isModelList: boolean } | null}
 */
export function parseGeminiPassthroughPath(pathname) {
  if (!pathname || typeof pathname !== 'string') return null;

  const stripped = pathname.startsWith('/gemini/')
    ? pathname.slice('/gemini'.length)
    : pathname === '/gemini'
      ? '/'
      : pathname;

  // 1. 模型列表：/v1beta/models 或 /v1/models
  const listMatch = stripped.match(/^\/(v1beta|v1)\/models\/?$/);
  if (listMatch) {
    return {
      geminiPath: `/${listMatch[1]}/models`,
      modelName: '',
      action: 'listModels',
      isModelList: true,
    };
  }

  // 2. 模型动作：/v1beta/models/{model}:{action} 或 /v1/models/{model}:{action}
  const actionMatch = stripped.match(/^\/(v1beta|v1)\/models\/([^/:]+):([^/]+)$/);
  if (actionMatch) {
    let rawModel = actionMatch[2];
    try {
      rawModel = decodeURIComponent(rawModel);
    } catch {
      // keep rawModel
    }
    return {
      geminiPath: stripped,
      modelName: normalizeModelName(rawModel),
      action: actionMatch[3],
      isModelList: false,
    };
  }

  // 3. 获取单个模型元数据：/v1beta/models/{model}
  const modelGetMatch = stripped.match(/^\/v1beta\/models\/([^/:]+)$/);
  if (modelGetMatch) {
    let rawModel = modelGetMatch[1];
    try {
      rawModel = decodeURIComponent(rawModel);
    } catch {
      // keep rawModel
    }
    return {
      geminiPath: stripped,
      modelName: normalizeModelName(rawModel),
      action: 'getModel',
      isModelList: false,
    };
  }

  // 4. 其他 /v1beta/... 端点直接透传
  if (stripped.startsWith('/v1beta/')) {
    return {
      geminiPath: stripped,
      modelName: '',
      action: '',
      isModelList: false,
    };
  }

  return null;
}

/**
 * 过滤并构造发往上游 Gemini 的安全请求头
 */
function buildUpstreamHeaders(incomingHeaders) {
  const headers = new Headers();
  for (const [key, value] of incomingHeaders.entries()) {
    const lower = key.toLowerCase();
    if (STRIPPED_REQUEST_HEADERS.has(lower) || lower.startsWith('cf-')) {
      continue;
    }
    headers.set(key, value);
  }
  return headers;
}

/**
 * 透明透传原生 Gemini API 请求（自动 Key 轮换、冷却与重试）
 */
export async function forwardGeminiPassthrough(env, ctx, request, pool, parsedPath) {
  const method = request.method.toUpperCase();
  const hasBody = METHODS_WITH_BODY.has(method);
  const bodyBuffer = hasBody ? await request.arrayBuffer() : null;

  // 移除客户端携带的 key / apikey，保留其他所有查询参数（如 alt=sse、pageSize 等）
  const incomingUrl = new URL(request.url);
  const cleanParams = new URLSearchParams(incomingUrl.searchParams);
  cleanParams.delete('key');
  cleanParams.delete('apikey');
  const search = cleanParams.toString() ? `?${cleanParams.toString()}` : '';

  const baseHeaders = buildUpstreamHeaders(request.headers);
  const targetUrl = `${API_BASE_URL}${parsedPath.geminiPath}${search}`;

  return executeWithFailover({
    env,
    ctx,
    pool,
    modelName: parsedPath.modelName,
    responseFormat: 'gemini',
    executeAttempt: async (keyObj) => {
      const upstreamHeaders = new Headers(baseHeaders);
      upstreamHeaders.set('x-goog-api-key', keyObj.key);

      const fetchOptions = {
        method,
        headers: upstreamHeaders,
      };
      if (bodyBuffer !== null) {
        fetchOptions.body = bodyBuffer.slice(0);
      }

      const upstreamResponse = await fetch(targetUrl, fetchOptions);

      // 非 2xx 原样交回 failover.js 进行分类、冷却与切 Key 重试
      if (!upstreamResponse.ok) {
        return upstreamResponse;
      }

      const responseHeaders = new Headers(upstreamResponse.headers);
      responseHeaders.delete('connection');
      responseHeaders.delete('transfer-encoding');
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        responseHeaders.set(k, v);
      }

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    },
  });
}
