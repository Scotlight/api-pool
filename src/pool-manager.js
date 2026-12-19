// ==================== 池管理模块 ====================
// 处理池的 CRUD、Key 规范化与冷却/统计聚合视图

import {
  savePoolConfig,
  loadPoolConfig,
  loadAllPoolConfigs,
  deletePoolConfig,
  saveAuthKeyMapping,
  deleteAuthKeyMapping,
  getActiveCooldowns,
  getAllActiveCooldowns,
  getPoolKeyStats,
  getPoolModelStats,
  getGlobalModelStats,
  getRequestLogs,
  getPoolUsageMetrics,
  getAllPoolsUsageMetrics,
  clearCooldowns as dbClearCooldowns,
} from './d1-storage.js';
import {
  generatePoolId,
  generateAuthKey,
  generateKeyId,
  normalizeModelName,
  getNextPacificMidnightMs,
  formatResetTimes,
  Logger,
} from './utils.js';
import { COOLDOWN_REASONS, GLOBAL_MODEL_KEY, POOL_TIERS } from './constants.js';
import { summarizePoolCooldowns, clearLocalCooldownCache } from './failover.js';

/**
 * 验证池配置
 */
export function validatePoolConfig(config) {
  const errors = [];

  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['配置必须是 JSON 对象'] };
  }

  if (!config.name || typeof config.name !== 'string' || !config.name.trim()) {
    errors.push('池名称必须是非空字符串');
  }

  if (!Array.isArray(config.geminiKeys) || config.geminiKeys.length === 0) {
    errors.push('至少需要一个 Gemini API Key');
  } else {
    config.geminiKeys.forEach((keyObj, index) => {
      const val = typeof keyObj === 'string' ? keyObj : keyObj?.key;
      if (!val || typeof val !== 'string' || !val.trim()) {
        errors.push(`Gemini Key #${index + 1} 无效`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * 规范化 Key 列表，保留已有 id/name 并自动去重
 */
function normalizeKeys(rawKeys, existingKeys = []) {
  const existingByKey = new Map(existingKeys.map(k => [k.key, k]));
  const result = [];
  const seenKeys = new Set();

  for (const item of rawKeys) {
    const raw = typeof item === 'string' ? { key: item } : item;
    const keyStr = String(raw?.key || '').trim();
    if (!keyStr || seenKeys.has(keyStr)) continue;
    seenKeys.add(keyStr);

    const prev = existingByKey.get(keyStr);
    const id = raw.id || prev?.id || generateKeyId(result.concat(existingKeys));
    result.push({
      id,
      key: keyStr,
      name: (raw.name || prev?.name || `Key ${result.length + 1}`).trim(),
      enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : (prev ? prev.enabled : true),
      weight: Math.max(1, Math.min(100, Number(raw.weight ?? prev?.weight ?? 1) || 1)),
    });
  }
  return result;
}

export async function createPool(env, config) {
  const validation = validatePoolConfig(config);
  if (!validation.valid) {
    throw new Error('池配置无效: ' + validation.errors.join(', '));
  }

  const poolId = generatePoolId();
  const authKey = generateAuthKey();
  const now = Date.now();
  const geminiKeys = normalizeKeys(config.geminiKeys, []);
  if (geminiKeys.length === 0) {
    throw new Error('没有有效的 Gemini API Key');
  }

  const allowedModels = Array.isArray(config.allowedModels)
    ? [...new Set(config.allowedModels.map(normalizeModelName).filter(Boolean))]
    : [];

  const tier = config.tier === POOL_TIERS.FREE ? POOL_TIERS.FREE : POOL_TIERS.PAID;

  const pool = {
    id: poolId,
    name: config.name.trim(),
    description: String(config.description || '').trim(),
    tier,
    authKey,
    geminiKeys,
    allowedModels,
    enabled: config.enabled !== undefined ? Boolean(config.enabled) : true,
    createdAt: now,
    updatedAt: now,
  };

  await savePoolConfig(env, poolId, pool);
  await saveAuthKeyMapping(env, authKey, poolId);
  return pool;
}

export async function getPool(env, poolId, forceRefresh = false) {
  return await loadPoolConfig(env, poolId, forceRefresh);
}

export async function getAllPools(env, forceRefresh = false) {
  return await loadAllPoolConfigs(env, forceRefresh);
}

/**
 * 推导单个 Key 的实时状态（healthy / short_cooldown / daily_exhausted / auth_error / disabled）
 */
function deriveKeyStatus(keyObj, keyCooldowns) {
  if (!keyObj.enabled) return 'disabled';
  if (!keyCooldowns || keyCooldowns.length === 0) return 'healthy';
  if (keyCooldowns.some(c => c.reason === COOLDOWN_REASONS.AUTH_ERROR)) return 'auth_error';
  if (keyCooldowns.some(c => c.reason === COOLDOWN_REASONS.DAILY_QUOTA)) return 'daily_exhausted';
  return 'short_cooldown';
}

/**
 * 获取单个池的完整视图（包含每个 Key 的实时冷却状态、原子统计和下次 PT 零点时间）
 */
export async function getEnrichedPool(env, poolId) {
  const pool = await getPool(env, poolId, true);
  if (!pool) return null;

  const now = Date.now();
  const [cooldowns, keyStatsMap, metrics, modelStats, recentLogs] = await Promise.all([
    getActiveCooldowns(env, poolId, now),
    getPoolKeyStats(env, poolId),
    getPoolUsageMetrics(env, poolId, now),
    getPoolModelStats(env, poolId),
    getRequestLogs(env, { poolId, limit: 20 }),
  ]);

  const cooldownsByKey = new Map();
  for (const c of cooldowns) {
    if (!cooldownsByKey.has(c.key_id)) cooldownsByKey.set(c.key_id, []);
    cooldownsByKey.get(c.key_id).push(c);
  }

  const enrichedKeys = pool.geminiKeys.map(k => {
    const activeCooldowns = cooldownsByKey.get(k.id) || [];
    const maxCooldownUntil = activeCooldowns.length > 0
      ? Math.max(...activeCooldowns.map(c => c.cooldown_until))
      : null;
    const rawStat = keyStatsMap[k.id] || {};

    return {
      ...k,
      status: deriveKeyStatus(k, activeCooldowns),
      cooldownUntil: maxCooldownUntil,
      activeCooldowns: activeCooldowns.map(c => ({
        model: c.model === GLOBAL_MODEL_KEY ? '全部模型' : c.model,
        rawModel: c.model,
        status_code: c.status_code,
        reason: c.reason,
        cooldown_until: c.cooldown_until,
        consecutive_errors: c.consecutive_errors,
        last_error: c.last_error,
      })),
      stats: {
        totalRequests: rawStat.total_requests || 0,
        successRequests: rawStat.success_requests || 0,
        failedRequests: rawStat.failed_requests || 0,
        error429Count: rawStat.error_429_count || 0,
        error5xxCount: rawStat.error_5xx_count || 0,
        promptTokens: rawStat.prompt_tokens || 0,
        completionTokens: rawStat.completion_tokens || 0,
        totalTokens: rawStat.total_tokens || 0,
        lastUsedAt: rawStat.last_used_at || null,
        lastStatusCode: rawStat.last_status_code || null,
        lastError: rawStat.last_error || '',
      },
    };
  });

  const cooldownSummary = summarizePoolCooldowns(pool, cooldowns, now);
  const nextPacificReset = formatResetTimes(getNextPacificMidnightMs(now));

  return {
    ...pool,
    geminiKeys: enrichedKeys,
    metrics,
    modelStats,
    recentLogs,
    cooldownSummary,
    nextPacificReset,
  };
}

/**
 * 获取所有池及全局指标（Dashboard 用）
 */
export async function getEnrichedPoolsDashboard(env) {
  const now = Date.now();
  const [pools, allCooldowns, summaryMetrics, modelStats] = await Promise.all([
    getAllPools(env, true),
    getAllActiveCooldowns(env, now),
    getAllPoolsUsageMetrics(env, now),
    getGlobalModelStats(env),
  ]);

  const cooldownsByPool = new Map();
  for (const c of allCooldowns) {
    if (!cooldownsByPool.has(c.pool_id)) cooldownsByPool.set(c.pool_id, []);
    cooldownsByPool.get(c.pool_id).push(c);
  }

  const enrichedPools = await Promise.all(pools.map(async (pool) => {
    const poolCooldowns = cooldownsByPool.get(pool.id) || [];
    const cooldownSummary = summarizePoolCooldowns(pool, poolCooldowns, now);
    const metrics = await getPoolUsageMetrics(env, pool.id, now);
    const cooldownsByKey = new Map();
    for (const c of poolCooldowns) {
      if (!cooldownsByKey.has(c.key_id)) cooldownsByKey.set(c.key_id, []);
      cooldownsByKey.get(c.key_id).push(c);
    }

    return {
      ...pool,
      geminiKeys: pool.geminiKeys.map(k => ({
        ...k,
        status: deriveKeyStatus(k, cooldownsByKey.get(k.id) || []),
      })),
      cooldownSummary,
      metrics,
    };
  }));

  return {
    pools: enrichedPools,
    summaryMetrics: {
      ...summaryMetrics,
      modelStats,
      nextPacificReset: formatResetTimes(getNextPacificMidnightMs(now)),
    },
  };
}

export async function updatePool(env, poolId, updates) {
  const pool = await getPool(env, poolId, true);
  if (!pool) return null;

  if (updates.name !== undefined) pool.name = String(updates.name).trim();
  if (updates.description !== undefined) pool.description = String(updates.description).trim();
  if (updates.tier !== undefined) {
    pool.tier = updates.tier === POOL_TIERS.FREE ? POOL_TIERS.FREE : POOL_TIERS.PAID;
  }
  if (updates.enabled !== undefined) pool.enabled = Boolean(updates.enabled);
  if (updates.allowedModels !== undefined && Array.isArray(updates.allowedModels)) {
    pool.allowedModels = [...new Set(updates.allowedModels.map(normalizeModelName).filter(Boolean))];
  }
  if (updates.geminiKeys !== undefined && Array.isArray(updates.geminiKeys)) {
    const nextKeys = normalizeKeys(updates.geminiKeys, pool.geminiKeys || []);
    if (nextKeys.length === 0) {
      throw new Error('至少需要保留一个有效的 Gemini API Key');
    }
    pool.geminiKeys = nextKeys;
  }

  const validation = validatePoolConfig(pool);
  if (!validation.valid) {
    throw new Error('更新后的配置无效: ' + validation.errors.join(', '));
  }

  pool.updatedAt = Date.now();
  await savePoolConfig(env, poolId, pool);
  return pool;
}

export async function deletePool(env, poolId) {
  const pool = await getPool(env, poolId, true);
  if (!pool) return false;
  await deletePoolConfig(env, poolId);
  await deleteAuthKeyMapping(env, pool.authKey);
  clearLocalCooldownCache(poolId);
  return true;
}

export async function regeneratePoolAuthKey(env, poolId) {
  const pool = await getPool(env, poolId, true);
  if (!pool) return null;

  await deleteAuthKeyMapping(env, pool.authKey);
  const newAuthKey = generateAuthKey();
  pool.authKey = newAuthKey;
  pool.updatedAt = Date.now();

  await savePoolConfig(env, poolId, pool);
  await saveAuthKeyMapping(env, newAuthKey, poolId);
  return pool;
}

export async function clearPoolCooldowns(env, poolId, keyId = null, model = null) {
  const normalizedModel = model ? normalizeModelName(model) : null;
  const cleared = await dbClearCooldowns(env, poolId, keyId, normalizedModel);
  clearLocalCooldownCache(poolId, keyId, normalizedModel);
  return cleared;
}

export async function getPoolStatsWithMetrics(env, poolId) {
  const pool = await getPool(env, poolId, true);
  if (!pool) return null;
  const now = Date.now();
  const [metrics, cooldowns] = await Promise.all([
    getPoolUsageMetrics(env, poolId, now),
    getActiveCooldowns(env, poolId, now),
  ]);
  const cooldownSummary = summarizePoolCooldowns(pool, cooldowns, now);

  return {
    poolId: pool.id,
    poolName: pool.name,
    enabled: pool.enabled,
    createdAt: pool.createdAt,
    geminiKeysCount: pool.geminiKeys.length,
    enabledKeysCount: pool.geminiKeys.filter(k => k.enabled).length,
    allowedModelsCount: pool.allowedModels.length || 0,
    cooldownSummary,
    nextPacificReset: formatResetTimes(getNextPacificMidnightMs(now)),
    ...metrics,
  };
}
