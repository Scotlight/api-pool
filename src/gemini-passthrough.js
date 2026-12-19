// ==================== 原生 Gemini API 透明透传模块 ====================
// 特性：
// - 兼容 /gemini/v1beta/...、/v1beta/...、/v1/models/{model}:{action}
// - 仅缓冲一次请求体字节，失败切 Key 重试时复用原始请求体
// - 剥离客户端认证头/参数，改用池内 Key 通过 x-goog-api-key 鉴权
// - 零重编码直通上游响应流，并无损嗅探 usageMetadata 实时计入 Token 统计

import { API_BASE_URL } from './constants.js';
import { executeWithFailover } from './failover.js';
import { recordRequestOutcome } from './d1-storage.js';
import { normalizeModelName, safeJsonParse, CORS_HEADERS } from './utils.js';

const METHODS_WITH_BODY = new Set(['POST', 'PUT', 'PATCH']);

const STRIPPED_REQUEST_HEADERS = new Set([
  'authorization',
  'x-goog-api-key',
  'host',
  'content-length',
  'connection',
]);

/**
 * 解析原生 Gemini 透传路径（支持可选 /gemini 前缀）
 */
export function parseGeminiPassthroughPath(pathname) {
  if (!pathname || typeof pathname !== 'string') return null;

  const stripped = pathname.startsWith('/gemini/')
    ? pathname.slice('/gemini'.length)
    : pathname === '/gemini'
      ? '/'
      : pathname;

  const listMatch = stripped.match(/^\/(v1beta|v1)\/models\/?$/);
  if (listMatch) {
    return {
      geminiPath: `/${listMatch[1]}/models`,
      modelName: '',
      action: 'listModels',
      isModelList: true,
    };
  }

  const actionMatch = stripped.match(/^\/(v1beta|v1)\/models\/([^/:]+):([^/]+)$/);
  if (actionMatch) {
    let rawModel = actionMatch[2];
    try { rawModel = decodeURIComponent(rawModel); } catch {}
    return {
      geminiPath: stripped,
      modelName: normalizeModelName(rawModel),
      action: actionMatch[3],
      isModelList: false,
    };
  }

  const modelGetMatch = stripped.match(/^\/v1beta\/models\/([^/:]+)$/);
  if (modelGetMatch) {
    let rawModel = modelGetMatch[1];
    try { rawModel = decodeURIComponent(rawModel); } catch {}
    return {
      geminiPath: stripped,
      modelName: normalizeModelName(rawModel),
      action: 'getModel',
      isModelList: false,
    };
  }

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

function buildUpstreamHeaders(incomingHeaders) {
  const headers = new Headers();
  for (const [key, value] of incomingHeaders.entries()) {
    const lower = key.toLowerCase();
    if (STRIPPED_REQUEST_HEADERS.has(lower) || lower.startsWith('cf-')) continue;
    headers.set(key, value);
  }
  return headers;
}

function extractUsageFromMetadata(meta) {
  if (!meta || typeof meta !== 'object') {
    return { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  }
  const promptTokens = Number(meta.promptTokenCount || 0);
  const completionTokens = Number(meta.candidatesTokenCount || 0) + Number(meta.thoughtsTokenCount || 0);
  const totalTokens = Number(meta.totalTokenCount || (promptTokens + completionTokens));
  return { promptTokens, completionTokens, totalTokens };
}

/**
 * 创建零改动的字节流嗅探器：原样透传每一字节，仅在尾段提取 usageMetadata 计数
 */
function createPassthroughUsageTap(onFinish) {
  const decoder = new TextDecoder();
  let tail = '';
  let lastUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  const scan = (text) => {
    const combined = tail + text;
    const pMatch = combined.match(/"promptTokenCount"\s*:\s*(\d+)/g);
    const cMatch = combined.match(/"candidatesTokenCount"\s*:\s*(\d+)/g);
    const thMatch = combined.match(/"thoughtsTokenCount"\s*:\s*(\d+)/g);
    const tMatch = combined.match(/"totalTokenCount"\s*:\s*(\d+)/g);

    if (pMatch) {
      const m = pMatch[pMatch.length - 1].match(/(\d+)/);
      if (m) lastUsage.promptTokens = Number(m[1]);
    }
    if (cMatch) {
      const m = cMatch[cMatch.length - 1].match(/(\d+)/);
      if (m) lastUsage.completionTokens = Number(m[1]);
    }
    if (thMatch) {
      const m = thMatch[thMatch.length - 1].match(/(\d+)/);
      if (m) lastUsage._thoughts = Number(m[1]);
    }
    if (tMatch) {
      const m = tMatch[tMatch.length - 1].match(/(\d+)/);
      if (m) lastUsage.totalTokens = Number(m[1]);
    }
    tail = combined.slice(-512);
  };

  return new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      try {
        scan(decoder.decode(chunk, { stream: true }));
      } catch {}
    },
    flush() {
      try { scan(decoder.decode()); } catch {}
      const completionTokens = lastUsage.completionTokens + (lastUsage._thoughts || 0);
      const totalTokens = lastUsage.totalTokens || (lastUsage.promptTokens + completionTokens);
      if (typeof onFinish === 'function') {
        return onFinish({
          promptTokens: lastUsage.promptTokens || 0,
          completionTokens,
          totalTokens,
        });
      }
    },
  });
}

/**
 * 透明透传原生 Gemini API 请求（自动 Key 轮换、冷却、重试与实时 Token 计量）
 */
export async function forwardGeminiPassthrough(env, ctx, request, pool, parsedPath) {
  const method = request.method.toUpperCase();
  const hasBody = METHODS_WITH_BODY.has(method);
  const bodyBuffer = hasBody ? await request.arrayBuffer() : null;

  const incomingUrl = new URL(request.url);
  const cleanParams = new URLSearchParams(incomingUrl.searchParams);
  cleanParams.delete('key');
  cleanParams.delete('apikey');
  const search = cleanParams.toString() ? `?${cleanParams.toString()}` : '';

  const isStream =
    parsedPath.action === 'streamGenerateContent' ||
    cleanParams.get('alt') === 'sse';
  const shouldMeterTokens =
    parsedPath.action === 'generateContent' ||
    parsedPath.action === 'streamGenerateContent';

  const baseHeaders = buildUpstreamHeaders(request.headers);
  const targetUrl = `${API_BASE_URL}${parsedPath.geminiPath}${search}`;

  return executeWithFailover({
    env,
    ctx,
    pool,
    modelName: parsedPath.modelName,
    responseFormat: 'gemini',
    protocol: 'gemini',
    isStream,
    executeAttempt: async (keyObj, meta = {}) => {
      const upstreamHeaders = new Headers(baseHeaders);
      upstreamHeaders.set('x-goog-api-key', keyObj.key);

      const fetchOptions = { method, headers: upstreamHeaders };
      if (bodyBuffer !== null) fetchOptions.body = bodyBuffer.slice(0);

      const upstreamResponse = await fetch(targetUrl, fetchOptions);
      if (!upstreamResponse.ok) {
        return upstreamResponse;
      }

      const responseHeaders = new Headers(upstreamResponse.headers);
      responseHeaders.delete('connection');
      responseHeaders.delete('transfer-encoding');
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        responseHeaders.set(k, v);
      }

      // 流式透传：零改写字节流，仅在末尾提取 usageMetadata 上报
      if (shouldMeterTokens && isStream && upstreamResponse.body) {
        const startedAt = meta.startedAt || Date.now();
        const attempts = meta.attempts || 1;
        const tappedStream = upstreamResponse.body.pipeThrough(
          createPassthroughUsageTap((usage) => {
            const p = recordRequestOutcome(env, {
              poolId: pool.id,
              keyId: keyObj.id,
              model: parsedPath.modelName,
              protocol: 'gemini',
              isStream: true,
              attempts,
              latencyMs: Date.now() - startedAt,
              success: true,
              statusCode: upstreamResponse.status,
              promptTokens: usage.promptTokens,
              completionTokens: usage.completionTokens,
              totalTokens: usage.totalTokens,
            }).catch(() => {});
            if (ctx && typeof ctx.waitUntil === 'function') {
              ctx.waitUntil(p);
              return undefined;
            }
            return p;
          })
        );

        return {
          response: new Response(tappedStream, {
            status: upstreamResponse.status,
            statusText: upstreamResponse.statusText,
            headers: responseHeaders,
          }),
          deferStats: true,
        };
      }

      // 非流式 generateContent：读取原文本提取 usageMetadata，原样返回字节
      if (shouldMeterTokens && !isStream) {
        const rawText = await upstreamResponse.text();
        const parsed = safeJsonParse(rawText, null);
        const usage = extractUsageFromMetadata(parsed?.usageMetadata);
        responseHeaders.delete('content-length');
        return {
          response: new Response(rawText, {
            status: upstreamResponse.status,
            statusText: upstreamResponse.statusText,
            headers: responseHeaders,
          }),
          usage,
        };
      }

      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    },
  });
}
