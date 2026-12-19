// ==================== 主入口文件 ====================
// Cloudflare Workers ES Modules 入口（原生多模块，无需 merge 脚本）

import { HTTP_STATUS, ERROR_TYPES } from './constants.js';
import {
  CORS_HEADERS,
  jsonResponse,
  errorResponse,
  geminiErrorResponse,
  htmlResponse,
  getNextPacificMidnightMs,
  formatResetTimes,
} from './utils.js';
import { validateRequest, routeRequest } from './routing.js';
import { forwardChatCompletion, forwardEmbedding } from './gemini-forward.js';
import { parseGeminiPassthroughPath, forwardGeminiPassthrough } from './gemini-passthrough.js';
import {
  login,
  logout,
  extractSessionToken,
  verifyAdminRequest,
  createSessionCookie,
  clearSessionCookie,
  SESSION_TIMEOUT_SECONDS,
} from './session.js';
import { generateLoginHTML, generateDashboardHTML } from './admin-ui-new.js';
import { generateCreatePoolHTML } from './pool-create-ui.js';
import { generatePoolDetailHTML } from './pool-detail-ui.js';
import { generateModelsHTML } from './models-ui.js';
import { generateLogsHTML } from './logs-ui.js';
import { FAVICON_SVG } from './ui-theme.js';
import { routeApiRequest, handleGetModels, handleGetModelsDetailsAdmin, handleSyncFreeModels, handleGetRequestLogs, handleClearRequestLogs } from './api-handlers.js';
import { getEnrichedPoolsDashboard } from './pool-manager.js';
import { getModelCacheStatus } from './model-fetcher.js';

function redirectToLogin() {
  return new Response(null, {
    status: 302,
    headers: { Location: "/login" },
  });
}

function isGeminiNativeModelsRequest(request, url) {
  return (
    request.headers.has('x-goog-api-key') ||
    url.searchParams.has('key') ||
    url.searchParams.has('pageSize') ||
    url.searchParams.has('pageToken')
  );
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
      // CORS 预检
      if (method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      // 站点图标
      if ((path === "/favicon.svg" || path === "/favicon.ico") && method === "GET") {
        return new Response(FAVICON_SVG, {
          status: 200,
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
          },
        });
      }

      // 无需鉴权的健康检查接口
      if (path === "/health" && method === "GET") {
        const modelCacheStatus = getModelCacheStatus();
        return jsonResponse({
          status: "ok",
          version: "4.0",
          features: [
            "multi-pool",
            "auto-failover-retry",
            "daily-pt-midnight-reset",
            "short-cooldown-5xx-rpm",
            "openai-compatible",
            "native-gemini-passthrough",
          ],
          nextPacificReset: formatResetTimes(getNextPacificMidnightMs()),
          modelCache: modelCacheStatus,
        });
      }

      // ===========================================
      // 登录 / 登出与管理界面路由（严格 await 鉴权）
      // ===========================================
      if (path === "/login" && method === "GET") {
        return htmlResponse(generateLoginHTML());
      }

      if (path === "/api/login" && method === "POST") {
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ success: false, message: "请求体必须是有效的 JSON" }, HTTP_STATUS.BAD_REQUEST);
        }
        const result = await login(env, body?.password);
        if (result.success) {
          return jsonResponse(result, HTTP_STATUS.OK, {
            "Set-Cookie": createSessionCookie(result.sessionToken, SESSION_TIMEOUT_SECONDS),
          });
        }
        return jsonResponse(result, HTTP_STATUS.UNAUTHORIZED);
      }

      if (path === "/api/logout" && method === "POST") {
        const token = extractSessionToken(request);
        await logout(env, token);
        return jsonResponse({ success: true }, HTTP_STATUS.OK, {
          "Set-Cookie": clearSessionCookie(),
        });
      }

      if ((path === "/admin" || path === "/") && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return redirectToLogin();
        }
        const { pools, summaryMetrics } = await getEnrichedPoolsDashboard(env);
        return htmlResponse(generateDashboardHTML(pools, summaryMetrics));
      }

      if (path === "/admin/create-pool" && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return redirectToLogin();
        }
        return htmlResponse(generateCreatePoolHTML());
      }

      if (path === "/admin/models" && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return redirectToLogin();
        }
        return htmlResponse(generateModelsHTML());
      }

      if (path === "/admin/logs" && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return redirectToLogin();
        }
        return htmlResponse(generateLogsHTML());
      }

      if (path === "/api/logs" && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return jsonResponse({ success: false, message: "未授权：请先登录" }, HTTP_STATUS.UNAUTHORIZED);
        }
        return await handleGetRequestLogs(env, url);
      }

      if (path === "/api/logs" && method === "DELETE") {
        if (!(await verifyAdminRequest(env, request))) {
          return jsonResponse({ success: false, message: "未授权：请先登录" }, HTTP_STATUS.UNAUTHORIZED);
        }
        return await handleClearRequestLogs(env, url);
      }

      if (path === "/api/models/details" && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return jsonResponse({ success: false, message: "未授权：请先登录" }, HTTP_STATUS.UNAUTHORIZED);
        }
        const forceRefresh = url.searchParams.get("refresh") === "1";
        return await handleGetModelsDetailsAdmin(env, forceRefresh);
      }

      if (path === "/api/models/sync-free" && method === "POST") {
        if (!(await verifyAdminRequest(env, request))) {
          return jsonResponse({ success: false, message: "未授权：请先登录" }, HTTP_STATUS.UNAUTHORIZED);
        }
        return await handleSyncFreeModels(env);
      }

      const poolDetailMatch = path.match(/^\/admin\/pools\/([^\/]+)$/);
      if (poolDetailMatch && method === "GET") {
        if (!(await verifyAdminRequest(env, request))) {
          return redirectToLogin();
        }
        return htmlResponse(generatePoolDetailHTML(poolDetailMatch[1]));
      }

      // 管理 API
      if (path.startsWith("/api/pools")) {
        if (!(await verifyAdminRequest(env, request))) {
          return jsonResponse({
            success: false,
            message: "未授权：请先登录",
          }, HTTP_STATUS.UNAUTHORIZED);
        }
        return await routeApiRequest(request, env);
      }

      // ===========================================
      // OpenAI 兼容接口
      // ===========================================
      if ((path === "/v1/chat/completions" || path === "/api/chat/completions") && method === "POST") {
        const validation = validateRequest(request);
        if (!validation.valid) {
          return errorResponse(validation.error, ERROR_TYPES.AUTHENTICATION, HTTP_STATUS.UNAUTHORIZED);
        }

        let reqBody;
        try {
          reqBody = await request.json();
        } catch {
          return errorResponse("请求体必须是有效的 JSON", ERROR_TYPES.INVALID_REQUEST, HTTP_STATUS.BAD_REQUEST);
        }

        const modelName = reqBody?.model;
        if (!modelName) {
          return errorResponse("缺少模型名称", ERROR_TYPES.INVALID_REQUEST, HTTP_STATUS.BAD_REQUEST);
        }

        const routeResult = await routeRequest(env, validation.authKey, modelName);
        if (!routeResult.success) {
          return errorResponse(routeResult.error, routeResult.errorType, routeResult.statusCode);
        }

        return await forwardChatCompletion(env, ctx, routeResult.pool, reqBody);
      }

      if (path === "/v1/embeddings" && method === "POST") {
        const validation = validateRequest(request);
        if (!validation.valid) {
          return errorResponse(validation.error, ERROR_TYPES.AUTHENTICATION, HTTP_STATUS.UNAUTHORIZED);
        }

        let reqBody;
        try {
          reqBody = await request.json();
        } catch {
          return errorResponse("请求体必须是有效的 JSON", ERROR_TYPES.INVALID_REQUEST, HTTP_STATUS.BAD_REQUEST);
        }

        const modelName = reqBody?.model || "text-embedding-004";
        const routeResult = await routeRequest(env, validation.authKey, modelName);
        if (!routeResult.success) {
          return errorResponse(routeResult.error, routeResult.errorType, routeResult.statusCode);
        }

        return await forwardEmbedding(env, ctx, routeResult.pool, reqBody);
      }

      // OpenAI /v1/models（若携带 Gemini 原生 x-goog-api-key 或 ?key= 则走原生透传）
      if ((path === "/v1/models" || path === "/api/models") && method === "GET") {
        if (path === "/v1/models" && isGeminiNativeModelsRequest(request, url)) {
          const parsed = parseGeminiPassthroughPath(path);
          if (parsed) {
            const validation = validateRequest(request);
            if (!validation.valid) {
              return geminiErrorResponse(validation.error, HTTP_STATUS.UNAUTHORIZED, "UNAUTHENTICATED");
            }
            const routeResult = await routeRequest(env, validation.authKey, "");
            if (!routeResult.success) {
              return geminiErrorResponse(routeResult.error, routeResult.statusCode, "FAILED_PRECONDITION");
            }
            return await forwardGeminiPassthrough(env, ctx, request, routeResult.pool, parsed);
          }
        }
        return await handleGetModels(env, request);
      }

      if (path === "/api/chat/completed" && method === "POST") {
        return jsonResponse({ success: true, message: "Chat completed" });
      }

      // ===========================================
      // 原生 Gemini API 透传（/v1beta/*, /v1/models/:model::action, /gemini/*）
      // ===========================================
      const passthroughParsed = parseGeminiPassthroughPath(path);
      if (passthroughParsed) {
        const validation = validateRequest(request);
        if (!validation.valid) {
          return geminiErrorResponse(validation.error, HTTP_STATUS.UNAUTHORIZED, "UNAUTHENTICATED");
        }

        const routeResult = await routeRequest(env, validation.authKey, passthroughParsed.modelName);
        if (!routeResult.success) {
          const grpcStatus = routeResult.statusCode === 401
            ? "UNAUTHENTICATED"
            : routeResult.statusCode === 403
              ? "PERMISSION_DENIED"
              : "UNAVAILABLE";
          return geminiErrorResponse(routeResult.error, routeResult.statusCode, grpcStatus);
        }

        return await forwardGeminiPassthrough(env, ctx, request, routeResult.pool, passthroughParsed);
      }

      // 未匹配路由
      return errorResponse(`未找到端点: ${method} ${path}`, ERROR_TYPES.NOT_FOUND, HTTP_STATUS.NOT_FOUND);
    } catch (error) {
      console.error("请求处理错误:", error);
      return errorResponse(
        "服务器内部错误: " + (error.message || String(error)),
        ERROR_TYPES.SERVER_ERROR,
        HTTP_STATUS.INTERNAL_ERROR
      );
    }
  },
};
