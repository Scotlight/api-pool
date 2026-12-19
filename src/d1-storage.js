// ==================== D1 数据库存储模块 ====================
// 特性：
// - 每个 Worker 实例只执行一次 schema 初始化（避免每次请求建表开销）
// - 独立 key_cooldowns 表：按 (pool_id, key_id, model) 精确冷却，次日 PT 零点到期自动恢复
// - 独立 key_stats 表：原子 UPSERT，并发请求绝不互相覆盖
// - 独立 usage_buckets 表：按分钟聚合 RPM/RPD/TPM/TPD，替代池 JSON 里膨胀的大数组

import { CACHE_TTL, GLOBAL_MODEL_KEY } from './constants.js';
import { Logger } from './utils.js';

// 实例级内存缓存
let poolsCache = null;
let poolsCacheTime = 0;
let authMappingCache = null;
let authMappingCacheTime = 0;
let dbInitPromise = null;
let initializedDbRef = null;
let lastCleanupTime = 0;

/**
 * 仅在冷启动或 DB 引用变化时初始化表结构（兼容单测中替换 mock DB）
 */
export async function initializeDatabase(db) {
  if (!db) {
    throw new Error('未绑定 D1 数据库 env.DB');
  }
  if (initializedDbRef === db && dbInitPromise) {
    return dbInitPromise;
  }

  initializedDbRef = db;
  dbInitPromise = (async () => {
    try {
      await db.batch([
        db.prepare(`CREATE TABLE IF NOT EXISTS pools (
          id TEXT PRIMARY KEY,
          config TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS auth_mappings (
          auth_key TEXT PRIMARY KEY,
          pool_id TEXT NOT NULL,
          created_at INTEGER NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS key_cooldowns (
          pool_id TEXT NOT NULL,
          key_id TEXT NOT NULL,
          model TEXT NOT NULL,
          status_code INTEGER NOT NULL,
          reason TEXT NOT NULL,
          cooldown_until INTEGER NOT NULL,
          consecutive_errors INTEGER NOT NULL DEFAULT 1,
          last_error TEXT DEFAULT '',
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (pool_id, key_id, model)
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS key_stats (
          pool_id TEXT NOT NULL,
          key_id TEXT NOT NULL,
          total_requests INTEGER NOT NULL DEFAULT 0,
          success_requests INTEGER NOT NULL DEFAULT 0,
          failed_requests INTEGER NOT NULL DEFAULT 0,
          error_429_count INTEGER NOT NULL DEFAULT 0,
          error_5xx_count INTEGER NOT NULL DEFAULT 0,
          prompt_tokens INTEGER NOT NULL DEFAULT 0,
          completion_tokens INTEGER NOT NULL DEFAULT 0,
          total_tokens INTEGER NOT NULL DEFAULT 0,
          last_used_at INTEGER,
          last_status_code INTEGER,
          last_error TEXT DEFAULT '',
          PRIMARY KEY (pool_id, key_id)
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS usage_buckets (
          pool_id TEXT NOT NULL,
          bucket_minute INTEGER NOT NULL,
          requests INTEGER NOT NULL DEFAULT 0,
          success_requests INTEGER NOT NULL DEFAULT 0,
          failed_requests INTEGER NOT NULL DEFAULT 0,
          tokens INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (pool_id, bucket_minute)
        )`),
        db.prepare(`CREATE TABLE IF NOT EXISTS system_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_pools_updated ON pools(updated_at DESC)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_auth_pool ON auth_mappings(pool_id)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_cooldowns_until ON key_cooldowns(cooldown_until)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_cooldowns_pool ON key_cooldowns(pool_id)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS idx_usage_pool_minute ON usage_buckets(pool_id, bucket_minute DESC)`),
      ]);
      Logger.info('D1 数据库初始化成功');
    } catch (error) {
      dbInitPromise = null;
      initializedDbRef = null;
      Logger.error('D1 数据库初始化失败:', error);
      throw error;
    }
  })();

  return dbInitPromise;
}

// ==================== 池配置 CRUD ====================
export async function loadPools(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && poolsCache && (now - poolsCacheTime < CACHE_TTL)) {
    return poolsCache;
  }

  try {
    await initializeDatabase(env.DB);
    const result = await env.DB.prepare(
      'SELECT id, config FROM pools ORDER BY updated_at DESC'
    ).all();

    const pools = {};
    for (const row of (result.results || [])) {
      try {
        pools[row.id] = JSON.parse(row.config);
      } catch (e) {
        Logger.warn(`池 ${row.id} JSON 解析失败，已跳过`, e);
      }
    }

    poolsCache = pools;
    poolsCacheTime = now;
    return pools;
  } catch (error) {
    Logger.error('Failed to load pools from D1:', error);
    return {};
  }
}

export async function savePools(env, pools) {
  poolsCache = pools;
  poolsCacheTime = Date.now();
  return true;
}

export async function savePoolConfig(env, poolId, poolConfig) {
  await initializeDatabase(env.DB);
  const now = Date.now();
  const createdAt = poolConfig.createdAt || now;
  const configStr = JSON.stringify(poolConfig);

  await env.DB.prepare(`
    INSERT INTO pools (id, config, created_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      config = excluded.config,
      updated_at = excluded.updated_at
  `).bind(poolId, configStr, createdAt, now).run();

  poolsCache = null;
  return true;
}

export async function loadPoolConfig(env, poolId, forceRefresh = false) {
  if (!forceRefresh && poolsCache && (Date.now() - poolsCacheTime < CACHE_TTL)) {
    return poolsCache[poolId] || null;
  }
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare(
    'SELECT config FROM pools WHERE id = ?'
  ).bind(poolId).first();
  if (!result) return null;
  try {
    return JSON.parse(result.config);
  } catch {
    return null;
  }
}

export async function loadAllPoolConfigs(env, forceRefresh = false) {
  const pools = await loadPools(env, forceRefresh);
  return Object.values(pools);
}

export async function deletePoolConfig(env, poolId) {
  await initializeDatabase(env.DB);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pools WHERE id = ?').bind(poolId),
    env.DB.prepare('DELETE FROM auth_mappings WHERE pool_id = ?').bind(poolId),
    env.DB.prepare('DELETE FROM key_cooldowns WHERE pool_id = ?').bind(poolId),
    env.DB.prepare('DELETE FROM key_stats WHERE pool_id = ?').bind(poolId),
    env.DB.prepare('DELETE FROM usage_buckets WHERE pool_id = ?').bind(poolId),
  ]);
  poolsCache = null;
  authMappingCache = null;
  return true;
}

// ==================== Auth Key 映射 CRUD ====================
export async function loadAuthMapping(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && authMappingCache && (now - authMappingCacheTime < CACHE_TTL)) {
    return authMappingCache;
  }
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare('SELECT auth_key, pool_id FROM auth_mappings').all();
  const mapping = {};
  for (const row of (result.results || [])) {
    mapping[row.auth_key] = row.pool_id;
  }
  authMappingCache = mapping;
  authMappingCacheTime = now;
  return mapping;
}

export async function saveAuthMapping(env, mapping) {
  authMappingCache = mapping;
  authMappingCacheTime = Date.now();
  return true;
}

export async function saveAuthKeyMapping(env, authKey, poolId) {
  await initializeDatabase(env.DB);
  const now = Date.now();
  await env.DB.prepare(`
    INSERT INTO auth_mappings (auth_key, pool_id, created_at)
    VALUES (?, ?, ?)
    ON CONFLICT(auth_key) DO UPDATE SET pool_id = excluded.pool_id
  `).bind(authKey, poolId, now).run();
  authMappingCache = null;
  return true;
}

export async function deleteAuthKeyMapping(env, authKey) {
  await initializeDatabase(env.DB);
  await env.DB.prepare('DELETE FROM auth_mappings WHERE auth_key = ?').bind(authKey).run();
  authMappingCache = null;
  return true;
}

export async function loadAuthKeyMapping(env, authKey) {
  const now = Date.now();
  if (authMappingCache && (now - authMappingCacheTime < CACHE_TTL)) {
    if (authMappingCache[authKey]) return authMappingCache[authKey];
  }
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare(
    'SELECT pool_id FROM auth_mappings WHERE auth_key = ?'
  ).bind(authKey).first();
  if (result?.pool_id) {
    if (!authMappingCache) {
      authMappingCache = {};
      authMappingCacheTime = now;
    }
    authMappingCache[authKey] = result.pool_id;
    return result.pool_id;
  }
  return null;
}

// ==================== 独立冷却状态表（key_cooldowns） ====================
/**
 * 查询某个池下所有未过期的冷却记录
 */
export async function getActiveCooldowns(env, poolId, now = Date.now()) {
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare(`
    SELECT pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at
    FROM key_cooldowns
    WHERE pool_id = ? AND cooldown_until > ?
    ORDER BY cooldown_until ASC
  `).bind(poolId, now).all();
  return result.results || [];
}

/**
 * 查询所有池下未过期的冷却记录（Dashboard 概览用）
 */
export async function getAllActiveCooldowns(env, now = Date.now()) {
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare(`
    SELECT pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at
    FROM key_cooldowns
    WHERE cooldown_until > ?
  `).bind(now).all();
  return result.results || [];
}

/**
 * 查询指定 Key + Model 的冷却记录（用于退避计数）
 */
export async function getCooldownRecord(env, poolId, keyId, modelKey = GLOBAL_MODEL_KEY) {
  await initializeDatabase(env.DB);
  return await env.DB.prepare(`
    SELECT pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at
    FROM key_cooldowns
    WHERE pool_id = ? AND key_id = ? AND model = ?
  `).bind(poolId, keyId, modelKey).first();
}

/**
 * 写入或更新冷却记录（自动保留更长的 cooldown_until，避免并发短冷却覆盖每日耗尽）
 */
export async function setKeyCooldown(env, {
  poolId,
  keyId,
  model = GLOBAL_MODEL_KEY,
  statusCode,
  reason,
  cooldownUntil,
  consecutiveErrors = 1,
  lastError = '',
}) {
  await initializeDatabase(env.DB);
  const now = Date.now();
  const safeError = String(lastError || '').slice(0, 500);

  await env.DB.prepare(`
    INSERT INTO key_cooldowns (pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(pool_id, key_id, model) DO UPDATE SET
      status_code = excluded.status_code,
      reason = CASE WHEN excluded.cooldown_until >= key_cooldowns.cooldown_until THEN excluded.reason ELSE key_cooldowns.reason END,
      cooldown_until = MAX(key_cooldowns.cooldown_until, excluded.cooldown_until),
      consecutive_errors = key_cooldowns.consecutive_errors + 1,
      last_error = excluded.last_error,
      updated_at = excluded.updated_at
  `).bind(poolId, keyId, model, statusCode, reason, cooldownUntil, consecutiveErrors, safeError, now).run();
}

/**
 * Key 成功请求后，清除该 (pool_id, key_id, model) 以及全局的已过期/退避计数记录
 */
export async function resetKeyErrorStreak(env, poolId, keyId, model = GLOBAL_MODEL_KEY) {
  await initializeDatabase(env.DB);
  await env.DB.prepare(`
    DELETE FROM key_cooldowns
    WHERE pool_id = ? AND key_id = ? AND model = ?
  `).bind(poolId, keyId, model).run();
}

/**
 * 清除冷却记录（支持整个池、单个 Key 或单个 Key+Model）
 */
export async function clearCooldowns(env, poolId, keyId = null, model = null) {
  await initializeDatabase(env.DB);
  let result;
  if (keyId && model) {
    result = await env.DB.prepare(
      'DELETE FROM key_cooldowns WHERE pool_id = ? AND key_id = ? AND model = ?'
    ).bind(poolId, keyId, model).run();
  } else if (keyId) {
    result = await env.DB.prepare(
      'DELETE FROM key_cooldowns WHERE pool_id = ? AND key_id = ?'
    ).bind(poolId, keyId).run();
  } else {
    result = await env.DB.prepare(
      'DELETE FROM key_cooldowns WHERE pool_id = ?'
    ).bind(poolId).run();
  }
  return result.meta?.changes || 0;
}

/**
 * 清理已过期的冷却记录与超过 48 小时的用量桶（低频惰性执行）
 */
export async function cleanupExpiredRecords(env, now = Date.now()) {
  if (now - lastCleanupTime < 15 * 60 * 1000) return;
  lastCleanupTime = now;
  try {
    await initializeDatabase(env.DB);
    const cutoffMinute = Math.floor((now - 48 * 60 * 60 * 1000) / 60000);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM key_cooldowns WHERE cooldown_until < ?').bind(now - 60 * 60 * 1000),
      env.DB.prepare('DELETE FROM usage_buckets WHERE bucket_minute < ?').bind(cutoffMinute),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    ]);
  } catch (error) {
    Logger.warn('惰性清理过期记录失败:', error);
  }
}

// ==================== 原子统计表（key_stats & usage_buckets） ====================
export async function recordRequestOutcome(env, {
  poolId,
  keyId,
  success,
  statusCode = 0,
  isRateLimit = false,
  isServerError = false,
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  lastError = '',
}) {
  await initializeDatabase(env.DB);
  const now = Date.now();
  const bucketMinute = Math.floor(now / 60000);
  const computedTotal = totalTokens || (promptTokens + completionTokens);
  const safeError = success ? '' : String(lastError || '').slice(0, 300);

  await env.DB.batch([
    env.DB.prepare(`
      INSERT INTO key_stats (
        pool_id, key_id, total_requests, success_requests, failed_requests,
        error_429_count, error_5xx_count, prompt_tokens, completion_tokens,
        total_tokens, last_used_at, last_status_code, last_error
      )
      VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(pool_id, key_id) DO UPDATE SET
        total_requests = key_stats.total_requests + 1,
        success_requests = key_stats.success_requests + excluded.success_requests,
        failed_requests = key_stats.failed_requests + excluded.failed_requests,
        error_429_count = key_stats.error_429_count + excluded.error_429_count,
        error_5xx_count = key_stats.error_5xx_count + excluded.error_5xx_count,
        prompt_tokens = key_stats.prompt_tokens + excluded.prompt_tokens,
        completion_tokens = key_stats.completion_tokens + excluded.completion_tokens,
        total_tokens = key_stats.total_tokens + excluded.total_tokens,
        last_used_at = excluded.last_used_at,
        last_status_code = excluded.last_status_code,
        last_error = excluded.last_error
    `).bind(
      poolId,
      keyId,
      success ? 1 : 0,
      success ? 0 : 1,
      isRateLimit ? 1 : 0,
      isServerError ? 1 : 0,
      promptTokens,
      completionTokens,
      computedTotal,
      now,
      statusCode,
      safeError
    ),
    env.DB.prepare(`
      INSERT INTO usage_buckets (pool_id, bucket_minute, requests, success_requests, failed_requests, tokens)
      VALUES (?, ?, 1, ?, ?, ?)
      ON CONFLICT(pool_id, bucket_minute) DO UPDATE SET
        requests = usage_buckets.requests + 1,
        success_requests = usage_buckets.success_requests + excluded.success_requests,
        failed_requests = usage_buckets.failed_requests + excluded.failed_requests,
        tokens = usage_buckets.tokens + excluded.tokens
    `).bind(poolId, bucketMinute, success ? 1 : 0, success ? 0 : 1, computedTotal),
  ]);

  // Trigger occasional lazy cleanup
  await cleanupExpiredRecords(env, now);
}

export async function getPoolKeyStats(env, poolId) {
  await initializeDatabase(env.DB);
  const result = await env.DB.prepare(`
    SELECT key_id, total_requests, success_requests, failed_requests,
           error_429_count, error_5xx_count, prompt_tokens, completion_tokens,
           total_tokens, last_used_at, last_status_code, last_error
    FROM key_stats
    WHERE pool_id = ?
  `).bind(poolId).all();

  const map = {};
  for (const row of (result.results || [])) {
    map[row.key_id] = row;
  }
  return map;
}

export async function getPoolUsageMetrics(env, poolId, now = Date.now()) {
  await initializeDatabase(env.DB);
  const currentMinute = Math.floor(now / 60000);
  const oneMinuteStart = currentMinute; // current minute bucket (inclusive)
  const oneDayStart = currentMinute - 24 * 60;

  const [minuteRow, dayRow, totalsRow, hourlyRows] = await env.DB.batch([
    env.DB.prepare(`
      SELECT COALESCE(SUM(requests), 0) AS rpm,
             COALESCE(SUM(tokens), 0) AS tpm
      FROM usage_buckets
      WHERE pool_id = ? AND bucket_minute >= ?
    `).bind(poolId, oneMinuteStart),
    env.DB.prepare(`
      SELECT COALESCE(SUM(requests), 0) AS rpd,
             COALESCE(SUM(success_requests), 0) AS success_rpd,
             COALESCE(SUM(failed_requests), 0) AS failed_rpd,
             COALESCE(SUM(tokens), 0) AS tpd
      FROM usage_buckets
      WHERE pool_id = ? AND bucket_minute >= ?
    `).bind(poolId, oneDayStart),
    env.DB.prepare(`
      SELECT COALESCE(SUM(total_requests), 0) AS total_requests,
             COALESCE(SUM(success_requests), 0) AS success_requests,
             COALESCE(SUM(failed_requests), 0) AS failed_requests,
             COALESCE(SUM(error_429_count), 0) AS error_429_count,
             COALESCE(SUM(error_5xx_count), 0) AS error_5xx_count,
             COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
             COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
             COALESCE(SUM(total_tokens), 0) AS total_tokens,
             MAX(last_used_at) AS last_request_time
      FROM key_stats
      WHERE pool_id = ?
    `).bind(poolId),
    env.DB.prepare(`
      SELECT (bucket_minute / 60) AS hour_bucket,
             SUM(requests) AS requests,
             SUM(tokens) AS tokens
      FROM usage_buckets
      WHERE pool_id = ? AND bucket_minute >= ?
      GROUP BY hour_bucket
      ORDER BY hour_bucket ASC
    `).bind(poolId, oneDayStart),
  ]);

  const m = minuteRow.results?.[0] || {};
  const d = dayRow.results?.[0] || {};
  const t = totalsRow.results?.[0] || {};

  return {
    rpm: m.rpm || 0,
    tpm: m.tpm || 0,
    rpd: d.rpd || 0,
    successRpd: d.success_rpd || 0,
    failedRpd: d.failed_rpd || 0,
    tpd: d.tpd || 0,
    totalRequests: t.total_requests || 0,
    successRequests: t.success_requests || 0,
    failedRequests: t.failed_requests || 0,
    error429Count: t.error_429_count || 0,
    error5xxCount: t.error_5xx_count || 0,
    promptTokens: t.prompt_tokens || 0,
    completionTokens: t.completion_tokens || 0,
    totalTokens: t.total_tokens || 0,
    lastRequestTime: t.last_request_time || null,
    hourly: hourlyRows.results || [],
  };
}

export async function getAllPoolsUsageMetrics(env, now = Date.now()) {
  await initializeDatabase(env.DB);
  const currentMinute = Math.floor(now / 60000);
  const oneDayStart = currentMinute - 24 * 60;

  const [minuteRow, dayRow, totalsRow, hourlyRows] = await env.DB.batch([
    env.DB.prepare(`
      SELECT COALESCE(SUM(requests), 0) AS rpm,
             COALESCE(SUM(tokens), 0) AS tpm
      FROM usage_buckets
      WHERE bucket_minute >= ?
    `).bind(currentMinute),
    env.DB.prepare(`
      SELECT COALESCE(SUM(requests), 0) AS rpd,
             COALESCE(SUM(success_requests), 0) AS success_rpd,
             COALESCE(SUM(failed_requests), 0) AS failed_rpd,
             COALESCE(SUM(tokens), 0) AS tpd
      FROM usage_buckets
      WHERE bucket_minute >= ?
    `).bind(oneDayStart),
    env.DB.prepare(`
      SELECT COALESCE(SUM(total_requests), 0) AS total_requests,
             COALESCE(SUM(success_requests), 0) AS success_requests,
             COALESCE(SUM(failed_requests), 0) AS failed_requests,
             COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
             COALESCE(SUM(completion_tokens), 0) AS completion_tokens,
             COALESCE(SUM(total_tokens), 0) AS total_tokens
      FROM key_stats
    `),
    env.DB.prepare(`
      SELECT (bucket_minute / 60) AS hour_bucket,
             SUM(requests) AS requests,
             SUM(tokens) AS tokens
      FROM usage_buckets
      WHERE bucket_minute >= ?
      GROUP BY hour_bucket
      ORDER BY hour_bucket ASC
    `).bind(oneDayStart),
  ]);

  const m = minuteRow.results?.[0] || {};
  const d = dayRow.results?.[0] || {};
  const t = totalsRow.results?.[0] || {};

  return {
    rpm: m.rpm || 0,
    tpm: m.tpm || 0,
    rpd: d.rpd || 0,
    successRpd: d.success_rpd || 0,
    failedRpd: d.failed_rpd || 0,
    tpd: d.tpd || 0,
    totalRequests: t.total_requests || 0,
    successRequests: t.success_requests || 0,
    failedRequests: t.failed_requests || 0,
    promptTokens: t.prompt_tokens || 0,
    completionTokens: t.completion_tokens || 0,
    totalTokens: t.total_tokens || 0,
    hourly: hourlyRows.results || [],
  };
}

// 兼容旧接口
export async function incrementPoolStats(env, poolId, tokenUsage = 0) {
  await recordRequestOutcome(env, {
    poolId,
    keyId: '__pool__',
    success: true,
    totalTokens: tokenUsage,
  });
}

export function clearCache() {
  poolsCache = null;
  poolsCacheTime = 0;
  authMappingCache = null;
  authMappingCacheTime = 0;
}

export function acquireDataLock(operationId = null) {
  return operationId || `op-${Date.now()}`;
}

export function releaseDataLock() {
  return true;
}
