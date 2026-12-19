// ==================== 路由模块 ====================
// 处理请求路由、authKey 提取与验证、模型允许检查

import { loadAuthKeyMapping, loadPoolConfig } from './d1-storage.js';
import { HTTP_STATUS, ERROR_TYPES, POOL_TIERS, isFreeTierModel } from './constants.js';
import { isModelFreeDynamic } from './free-tier-sync.js';
import { normalizeModelName } from './utils.js';

/**
 * 从请求中提取 authKey
 * 优先级：
 * 1. Authorization 请求头（剥离 Bearer 前缀）
 * 2. x-goog-api-key 请求头（兼容原生 Gemini 客户端）
 * 3. URL 查询参数 key 或 apikey
 * @param {Request} request
 * @returns {string|null}
 */
export function extractAuthKey(request) {
  // 1. Authorization header
  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    const trimmed = authHeader.trim();
    if (/^Bearer\s+/i.test(trimmed)) {
      return trimmed.replace(/^Bearer\s+/i, '').trim();
    }
    return trimmed;
  }

  // 2. x-goog-api-key header (native Gemini clients)
  const googKey = request.headers.get('x-goog-api-key');
  if (googKey && googKey.trim()) {
    return googKey.trim();
  }

  // 3. URL query param key or apikey
  const url = new URL(request.url);
  const keyParam = url.searchParams.get('key') || url.searchParams.get('apikey');
  if (keyParam && keyParam.trim()) {
    return keyParam.trim();
  }

  return null;
}

/**
 * 验证请求中的认证密钥
 * @param {Request} request
 * @returns {{ valid: boolean, authKey?: string, error?: string }}
 */
export function validateRequest(request) {
  const authKey = extractAuthKey(request);

  if (!authKey) {
    return {
      valid: false,
      error: '缺少认证密钥',
    };
  }

  if (!authKey.startsWith('sk-pool-')) {
    return {
      valid: false,
      error: '认证密钥格式无效',
    };
  }

  return {
    valid: true,
    authKey,
  };
}

/**
 * 根据 authKey 从 D1 查找对应的池
 * @param {Object} env
 * @param {string} authKey
 * @returns {Promise<Object|null>}
 */
export async function findPoolByAuthKey(env, authKey) {
  const poolId = await loadAuthKeyMapping(env, authKey);
  if (!poolId) {
    return null;
  }

  const pool = await loadPoolConfig(env, poolId);
  return pool || null;
}

/**
 * 检查模型是否被池允许（忽略 models/ 前缀；免费层级池自动拦截付费模型）
 * @param {Object} pool
 * @param {string} modelName
 * @returns {boolean}
 */
export function isModelAllowed(pool, modelName) {
  const requested = normalizeModelName(modelName);
  if (pool.tier === POOL_TIERS.FREE && !isFreeTierModel(requested)) {
    return false;
  }
  if (!pool.allowedModels || pool.allowedModels.length === 0) {
    return true;
  }

  return pool.allowedModels.some((allowed) => normalizeModelName(allowed) === requested);
}

/**
 * 获取模型被拒绝的具体原因
 */
export function getModelBlockReason(pool, modelName) {
  const requested = normalizeModelName(modelName);
  if (pool.tier === POOL_TIERS.FREE && !isFreeTierModel(requested)) {
    return `模型 ${requested} 属于付费层级或暂未列入免费清单，当前池为「免费层级」模式，已自动拦截`;
  }
  return `模型 ${modelName} 不在该池的允许列表中`;
}

/**
 * 路由请求到对应的池（具体选 Key 与自动轮换由 failover.js 负责）
 * @param {Object} env
 * @param {string} authKey
 * @param {string} [modelName]
 * @returns {Promise<{ success: boolean, pool?: Object, error?: string, errorType?: string, statusCode?: number }>}
 */
export async function routeRequest(env, authKey, modelName) {
  // 1. 查找池
  const pool = await findPoolByAuthKey(env, authKey);
  if (!pool) {
    return {
      success: false,
      error: '无效的认证密钥',
      errorType: ERROR_TYPES.AUTHENTICATION,
      statusCode: HTTP_STATUS.UNAUTHORIZED,
    };
  }

  // 2. 检查池是否启用
  if (!pool.enabled) {
    return {
      success: false,
      error: '该池已被禁用',
      errorType: ERROR_TYPES.POOL_DISABLED,
      statusCode: HTTP_STATUS.FORBIDDEN,
    };
  }

  // 3. 检查模型是否允许（免费层级池自动联动官方同步清单与运行时 limit: 0 学习结果）
  if (modelName) {
    const allowed = pool.tier === POOL_TIERS.FREE
      ? (await isModelFreeDynamic(env, modelName)) && (!pool.allowedModels?.length || pool.allowedModels.some((a) => normalizeModelName(a) === normalizeModelName(modelName)))
      : isModelAllowed(pool, modelName);
    if (!allowed) {
      return {
        success: false,
        error: getModelBlockReason(pool, modelName),
        errorType: ERROR_TYPES.MODEL_NOT_ALLOWED,
        statusCode: HTTP_STATUS.FORBIDDEN,
      };
    }
  }

  // 4. 检查池中是否至少有一个启用的 Key
  const enabledKeys = Array.isArray(pool.geminiKeys)
    ? pool.geminiKeys.filter((k) => k && k.enabled)
    : [];

  if (enabledKeys.length === 0) {
    return {
      success: false,
      error: '该池没有可用的 Gemini API Key',
      errorType: ERROR_TYPES.NO_AVAILABLE_KEY,
      statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
    };
  }

  return {
    success: true,
    pool,
  };
}
