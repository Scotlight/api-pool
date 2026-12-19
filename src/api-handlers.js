// ==================== API 处理器模块 ====================
// 处理所有 /api/pools/* 管理端点与 /v1/models 动态模型列表

import {
  createPool,
  getPool,
  getAllPools,
  getEnrichedPool,
  getEnrichedPoolsDashboard,
  updatePool,
  deletePool,
  regeneratePoolAuthKey,
  clearPoolCooldowns,
  getPoolStatsWithMetrics,
  validatePoolConfig,
} from './pool-manager.js';
import { jsonResponse, errorResponse, obfuscateKey, Logger } from './utils.js';
import { HTTP_STATUS, ERROR_TYPES, POOL_TIERS } from './constants.js';
import { getFreeTierState, syncFreeTierRegistry, checkModelIsFree } from './free-tier-sync.js';
import { getRequestLogs, clearRequestLogs } from './d1-storage.js';
import { getGeminiModelsFromPool, getModelCacheStatus } from './model-fetcher.js';
import { extractAuthKey, findPoolByAuthKey, isModelAllowed } from './routing.js';

export async function handleGetPools(env) {
  try {
    const { pools, summaryMetrics } = await getEnrichedPoolsDashboard(env);
    const safePools = pools.map(pool => ({
      ...pool,
      authKey: obfuscateKey(pool.authKey),
      geminiKeys: pool.geminiKeys.map(k => ({
        ...k,
        key: obfuscateKey(k.key),
      })),
    }));

    return jsonResponse({
      success: true,
      pools: safePools,
      total: safePools.length,
      summaryMetrics,
    });
  } catch (error) {
    Logger.error('获取池列表失败:', error);
    return errorResponse(
      "获取池列表失败: " + (error.message || String(error)),
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleCreatePool(env, reqBody) {
  try {
    const validation = validatePoolConfig(reqBody);
    if (!validation.valid) {
      return jsonResponse({
        success: false,
        message: "池配置无效",
        errors: validation.errors,
      }, HTTP_STATUS.BAD_REQUEST);
    }

    const pool = await createPool(env, reqBody);
    return jsonResponse({
      success: true,
      message: "池创建成功",
      pool,
    }, HTTP_STATUS.CREATED);
  } catch (error) {
    Logger.error('创建池失败:', error);
    return errorResponse(
      "创建池失败: " + (error.message || String(error)),
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleGetPoolDetail(env, poolId) {
  try {
    const pool = await getEnrichedPool(env, poolId);
    if (!pool) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    return jsonResponse({ success: true, pool });
  } catch (error) {
    Logger.error('获取池详情失败:', error);
    return errorResponse(
      "获取池详情失败: " + (error.message || String(error)),
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleUpdatePool(env, poolId, updates) {
  try {
    const pool = await updatePool(env, poolId, updates);
    if (!pool) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    return jsonResponse({ success: true, message: "池更新成功", pool });
  } catch (error) {
    Logger.error('更新池失败:', error);
    return errorResponse(
      "更新池失败: " + (error.message || String(error)),
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleDeletePool(env, poolId) {
  try {
    const success = await deletePool(env, poolId);
    if (!success) {
      return jsonResponse({ success: false, message: "池不存在或删除失败" }, HTTP_STATUS.NOT_FOUND);
    }
    return jsonResponse({ success: true, message: "池删除成功" });
  } catch (error) {
    Logger.error('删除池失败:', error);
    return errorResponse(
      "删除池失败: " + (error.message || String(error)),
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleRegenerateAuthKey(env, poolId) {
  try {
    const pool = await regeneratePoolAuthKey(env, poolId);
    if (!pool) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    return jsonResponse({
      success: true,
      message: "AuthKey 重新生成成功",
      pool,
    });
  } catch (error) {
    return errorResponse(
      "重新生成 authKey 失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleGetPoolStats(env, poolId) {
  try {
    const stats = await getPoolStatsWithMetrics(env, poolId);
    if (!stats) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    return jsonResponse({ success: true, stats });
  } catch (error) {
    return errorResponse(
      "获取池统计失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleGetPoolModels(env, poolId) {
  try {
    const pool = await getPool(env, poolId, true);
    if (!pool) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    const keys = (pool.geminiKeys || []).filter(k => k.enabled).map(k => k.key);
    const models = await getGeminiModelsFromPool(keys);
    return jsonResponse({
      success: true,
      models: models.map(m => m.id),
      details: models,
    });
  } catch (error) {
    return errorResponse(
      "获取模型列表失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleClearCooldowns(env, poolId, body = {}) {
  try {
    const pool = await getPool(env, poolId, true);
    if (!pool) {
      return jsonResponse({ success: false, message: "池不存在" }, HTTP_STATUS.NOT_FOUND);
    }
    const keyId = body?.keyId || null;
    const model = body?.model || null;
    const cleared = await clearPoolCooldowns(env, poolId, keyId, model);
    return jsonResponse({
      success: true,
      cleared,
      message: keyId ? `已清除该 Key 的 ${cleared} 条冷却记录` : `已清除本池 ${cleared} 条冷却记录`,
    });
  } catch (error) {
    return errorResponse(
      "清除冷却记录失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

/**
 * GET /v1/models 或 /api/models（OpenAI 格式）
 * 如果提供了有效的池 Auth Key，则自动按该池 allowedModels 过滤
 */
export async function handleGetModels(env, request = null) {
  try {
    let targetPool = null;
    if (request) {
      const authKey = extractAuthKey(request);
      if (authKey && authKey.startsWith('sk-pool-')) {
        targetPool = await findPoolByAuthKey(env, authKey);
      }
    }

    const pools = targetPool ? [targetPool] : await getAllPools(env);
    const allGeminiKeys = [];
    for (const pool of pools) {
      if (pool.enabled && Array.isArray(pool.geminiKeys)) {
        allGeminiKeys.push(...pool.geminiKeys.filter(k => k.enabled).map(k => k.key));
      }
    }

    const models = await getGeminiModelsFromPool(allGeminiKeys);
    const freeState = targetPool?.tier === POOL_TIERS.FREE
      ? await getFreeTierState(env, { autoSync: false })
      : null;
    const filtered = targetPool
      ? models.filter((m) => {
          if (targetPool.tier === POOL_TIERS.FREE && !checkModelIsFree(m.id, freeState)) return false;
          return isModelAllowed({ ...targetPool, tier: POOL_TIERS.PAID }, m.id);
        })
      : models;

    const openAiModels = filtered.map(model => ({
      id: model.id,
      object: "model",
      created: Math.floor(Date.now() / 1000),
      owned_by: "google",
      permission: [],
      root: model.id,
      parent: null,
    }));

    const cacheStatus = getModelCacheStatus();
    Logger.debug(`返回 ${openAiModels.length} 个模型，缓存有效: ${cacheStatus.isValid}`);

    return jsonResponse({
      object: "list",
      data: openAiModels,
    });
  } catch (error) {
    Logger.error('获取模型列表失败:', error);
    return errorResponse(
      "获取模型列表失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleGetModelsDetailsAdmin(env, forceRefresh = false) {
  try {
    const pools = await getAllPools(env);
    const allGeminiKeys = [];
    for (const pool of pools) {
      if (pool.enabled && Array.isArray(pool.geminiKeys)) {
        allGeminiKeys.push(...pool.geminiKeys.filter(k => k.enabled).map(k => k.key));
      }
    }
    const [models, freeState] = await Promise.all([
      getGeminiModelsFromPool(allGeminiKeys, forceRefresh),
      getFreeTierState(env, { autoSync: true }),
    ]);
    return jsonResponse({
      success: true,
      models: models.map((m) => ({
        ...m,
        isFree: checkModelIsFree(m.id, freeState),
      })),
      freeTierCount: models.filter((m) => checkModelIsFree(m.id, freeState)).length,
      freeTierMeta: {
        source: freeState.source,
        syncedAt: freeState.syncedAt,
        isAutoSynced: freeState.isAutoSynced,
        officialFreeCount: freeState.freeModels.length,
        officialPaidCount: freeState.paidOnlyModels.length,
        learnedPaidCount: freeState.learnedPaid.length,
        learnedPaid: freeState.learnedPaid,
      },
      cache: getModelCacheStatus(),
    });
  } catch (error) {
    Logger.error('获取模型详情失败:', error);
    return errorResponse(
      "获取模型详情失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}

export async function handleSyncFreeModels(env) {
  const result = await syncFreeTierRegistry(env);
  if (!result.success) {
    return errorResponse(
      '同步官方免费模型清单失败: ' + result.error,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.BAD_GATEWAY
    );
  }
  const state = await getFreeTierState(env, { autoSync: false });
  return jsonResponse({
    success: true,
    message: `已同步官方清单：${result.registry.freeModels.length} 个免费 / ${result.registry.paidOnlyModels.length} 个付费专属`,
    freeTierMeta: {
      source: state.source,
      syncedAt: state.syncedAt,
      isAutoSynced: true,
      officialFreeCount: state.freeModels.length,
      officialPaidCount: state.paidOnlyModels.length,
      learnedPaidCount: state.learnedPaid.length,
      learnedPaid: state.learnedPaid,
    },
  });
}

export async function handleGetRequestLogs(env, url) {
  try {
    const logs = await getRequestLogs(env, {
      poolId: url.searchParams.get('poolId') || '',
      model: url.searchParams.get('model') || '',
      status: url.searchParams.get('status') || 'all',
      protocol: url.searchParams.get('protocol') || 'all',
      limit: Number(url.searchParams.get('limit') || 100),
    });
    return jsonResponse({ success: true, logs });
  } catch (error) {
    return errorResponse('获取日志失败: ' + error.message, ERROR_TYPES.SERVER_ERROR, HTTP_STATUS.INTERNAL_ERROR);
  }
}

export async function handleClearRequestLogs(env, url) {
  try {
    const poolId = url.searchParams.get('poolId') || null;
    const cleared = await clearRequestLogs(env, poolId);
    return jsonResponse({ success: true, cleared });
  } catch (error) {
    return errorResponse('清空日志失败: ' + error.message, ERROR_TYPES.SERVER_ERROR, HTTP_STATUS.INTERNAL_ERROR);
  }
}

export async function routeApiRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  try {
    if (path === "/api/pools" && method === "GET") {
      return await handleGetPools(env);
    }

    if (path === "/api/pools" && method === "POST") {
      const body = await request.json();
      return await handleCreatePool(env, body);
    }

    const poolDetailMatch = path.match(/^\/api\/pools\/([^\/]+)$/);
    if (poolDetailMatch && method === "GET") {
      return await handleGetPoolDetail(env, poolDetailMatch[1]);
    }
    if (poolDetailMatch && method === "PUT") {
      const body = await request.json();
      return await handleUpdatePool(env, poolDetailMatch[1], body);
    }
    if (poolDetailMatch && method === "DELETE") {
      return await handleDeletePool(env, poolDetailMatch[1]);
    }

    const regenMatch = path.match(/^\/api\/pools\/([^\/]+)\/regenerate-auth$/);
    if (regenMatch && method === "POST") {
      return await handleRegenerateAuthKey(env, regenMatch[1]);
    }

    const statsMatch = path.match(/^\/api\/pools\/([^\/]+)\/stats$/);
    if (statsMatch && method === "GET") {
      return await handleGetPoolStats(env, statsMatch[1]);
    }

    const modelsMatch = path.match(/^\/api\/pools\/([^\/]+)\/models$/);
    if (modelsMatch && method === "GET") {
      return await handleGetPoolModels(env, modelsMatch[1]);
    }

    const keysMatch = path.match(/^\/api\/pools\/([^\/]+)\/keys$/);
    if (keysMatch && method === "PUT") {
      const body = await request.json();
      return await handleUpdatePool(env, keysMatch[1], body);
    }

    const clearMatch = path.match(/^\/api\/pools\/([^\/]+)\/cooldowns\/clear$/);
    if (clearMatch && method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        body = {};
      }
      return await handleClearCooldowns(env, clearMatch[1], body);
    }

    const keyClearMatch = path.match(/^\/api\/pools\/([^\/]+)\/keys\/([^\/]+)\/clear-cooldown$/);
    if (keyClearMatch && method === "POST") {
      return await handleClearCooldowns(env, keyClearMatch[1], { keyId: keyClearMatch[2] });
    }

    return jsonResponse({ success: false, message: "API 端点不存在" }, HTTP_STATUS.NOT_FOUND);
  } catch (error) {
    return errorResponse(
      "API 请求处理失败: " + error.message,
      ERROR_TYPES.SERVER_ERROR,
      HTTP_STATUS.INTERNAL_ERROR
    );
  }
}
