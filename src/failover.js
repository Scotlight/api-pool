// ==================== 智能故障转移与冷却管理模块 ====================
// 特性：
// - isolate 本地冷却缓存 + D1 持久化冷却表双层保护
// - 并发请求立刻跳过刚触发冷却的 Key，无需等待异步 D1 写入
// - 支持按模型粒度冷却（429/5xx）和 Key 全局冷却（401/403）
// - 加权随机无放回轮询，自动重试并回传清晰诊断与恢复时间

import {
  GLOBAL_MODEL_KEY,
  DEFAULT_COOLDOWN_CONFIG,
  COOLDOWN_REASONS,
  HTTP_STATUS,
  ERROR_TYPES,
  POOL_TIERS,
} from './constants.js';
import { learnModelAsPaidOnly } from './free-tier-sync.js';
import {
  getActiveCooldowns,
  setKeyCooldown,
  resetKeyErrorStreak,
  recordRequestOutcome,
} from './d1-storage.js';
import {
  Logger,
  normalizeModelName,
  classifyGeminiError,
  errorResponse,
  geminiErrorResponse,
  formatResetTimes,
  CORS_HEADERS,
} from './utils.js';

// isolate 本地冷却缓存：`${poolId}::${keyId}::${modelKey}` -> cooldownRecord
const localCooldowns = new Map();

function buildLocalCacheKey(poolId, keyId, modelKey) {
  return `${poolId}::${keyId}::${modelKey}`;
}

function setLocalCooldown(record) {
  const key = buildLocalCacheKey(record.pool_id, record.key_id, record.model);
  const existing = localCooldowns.get(key);
  if (!existing) {
    localCooldowns.set(key, { ...record });
    return;
  }

  const keepNewReason = record.cooldown_until >= existing.cooldown_until;
  localCooldowns.set(key, {
    ...existing,
    status_code: keepNewReason ? record.status_code : existing.status_code,
    reason: keepNewReason ? record.reason : existing.reason,
    cooldown_until: Math.max(existing.cooldown_until, record.cooldown_until),
    consecutive_errors: Math.max(existing.consecutive_errors || 0, record.consecutive_errors || 0),
    last_error: keepNewReason ? record.last_error : existing.last_error,
    updated_at: Math.max(existing.updated_at || 0, record.updated_at || 0),
  });
}

function deleteLocalCooldown(poolId, keyId, modelKey) {
  localCooldowns.delete(buildLocalCacheKey(poolId, keyId, modelKey));
}

/**
 * 清除 isolate 本地冷却缓存（管理员手动解除冷却时调用）
 */
export function clearLocalCooldownCache(poolId = null, keyId = null, model = null) {
  if (!poolId) {
    localCooldowns.clear();
    return;
  }

  const normalizedModel = model ? normalizeModelName(model) : null;
  for (const [cacheKey, rec] of localCooldowns.entries()) {
    if (rec.pool_id !== poolId) continue;
    if (keyId && rec.key_id !== keyId) continue;
    if (model && rec.model !== model && rec.model !== normalizedModel) continue;
    localCooldowns.delete(cacheKey);
  }
}

/**
 * 合并 D1 与本地缓存中的未过期冷却记录（保留最大 cooldown_until）
 */
function mergeActiveCooldowns(d1Cooldowns, poolId, now) {
  const merged = new Map();

  for (const rec of d1Cooldowns || []) {
    if (!rec || rec.cooldown_until <= now) continue;
    const key = buildLocalCacheKey(rec.pool_id, rec.key_id, rec.model);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...rec });
    } else {
      const useNew = rec.cooldown_until >= existing.cooldown_until;
      merged.set(key, {
        ...existing,
        status_code: useNew ? rec.status_code : existing.status_code,
        reason: useNew ? rec.reason : existing.reason,
        cooldown_until: Math.max(existing.cooldown_until, rec.cooldown_until),
        consecutive_errors: Math.max(existing.consecutive_errors || 0, rec.consecutive_errors || 0),
        last_error: useNew ? rec.last_error : existing.last_error,
        updated_at: Math.max(existing.updated_at || 0, rec.updated_at || 0),
      });
    }
  }

  for (const [cacheKey, rec] of localCooldowns.entries()) {
    if (rec.cooldown_until <= now) {
      localCooldowns.delete(cacheKey);
      continue;
    }
    if (rec.pool_id !== poolId) continue;

    const existing = merged.get(cacheKey);
    if (!existing) {
      merged.set(cacheKey, { ...rec });
    } else {
      const useNew = rec.cooldown_until >= existing.cooldown_until;
      merged.set(cacheKey, {
        ...existing,
        status_code: useNew ? rec.status_code : existing.status_code,
        reason: useNew ? rec.reason : existing.reason,
        cooldown_until: Math.max(existing.cooldown_until, rec.cooldown_until),
        consecutive_errors: Math.max(existing.consecutive_errors || 0, rec.consecutive_errors || 0),
        last_error: useNew ? rec.last_error : existing.last_error,
        updated_at: Math.max(existing.updated_at || 0, rec.updated_at || 0),
      });
    }
  }

  return Array.from(merged.values());
}

/**
 * 获取指定 Key 在指定模型下当前生效的最长冷却记录
 * （确保每日配额耗尽不会被短时间 RPM 冷却遮蔽）
 */
export function getEffectiveKeyCooldown(cooldowns, keyId, modelName, now = Date.now()) {
  const normalized = normalizeModelName(modelName);
  let best = null;

  for (const rec of cooldowns || []) {
    if (!rec || rec.key_id !== keyId || rec.cooldown_until <= now) continue;
    const matchesModel = rec.model === GLOBAL_MODEL_KEY || (normalized && rec.model === normalized);
    if (!matchesModel) continue;
    if (!best || rec.cooldown_until > best.cooldown_until) {
      best = rec;
    }
  }

  return best;
}

/**
 * 汇总池中所有 Key 的健康与冷却状态（Dashboard / API 展示用）
 */
export function summarizePoolCooldowns(pool, cooldowns, now = Date.now()) {
  const keys = Array.isArray(pool?.geminiKeys) ? pool.geminiKeys : [];
  let enabled = 0;
  let disabled = 0;
  let healthy = 0;
  let shortCooldown = 0;
  let dailyExhausted = 0;
  let authError = 0;
  let nextResetAt = null;

  for (const keyObj of keys) {
    if (!keyObj || !keyObj.enabled) {
      disabled++;
      continue;
    }
    enabled++;

    const active = (cooldowns || []).filter(
      (rec) => rec && rec.key_id === keyObj.id && rec.cooldown_until > now
    );

    if (active.length === 0) {
      healthy++;
      continue;
    }

    for (const rec of active) {
      if (nextResetAt === null || rec.cooldown_until < nextResetAt) {
        nextResetAt = rec.cooldown_until;
      }
    }

    if (active.some((rec) => rec.reason === COOLDOWN_REASONS.AUTH_ERROR)) {
      authError++;
    } else if (active.some((rec) => rec.reason === COOLDOWN_REASONS.DAILY_QUOTA)) {
      dailyExhausted++;
    } else {
      shortCooldown++;
    }
  }

  return {
    total: keys.length,
    enabled,
    disabled,
    healthy,
    shortCooldown,
    dailyExhausted,
    authError,
    nextResetAt,
  };
}

/**
 * 加权随机无放回排列
 */
function orderKeysWeighted(enabledKeys) {
  const remaining = [...enabledKeys];
  const ordered = [];

  while (remaining.length > 0) {
    const totalWeight = remaining.reduce(
      (sum, k) => sum + Math.max(1, Number(k.weight) || 1),
      0
    );
    let r = Math.random() * totalWeight;
    let chosenIdx = remaining.length - 1;

    for (let i = 0; i < remaining.length; i++) {
      r -= Math.max(1, Number(remaining[i].weight) || 1);
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }

    ordered.push(remaining.splice(chosenIdx, 1)[0]);
  }

  return ordered;
}

/**
 * 查找指定 Key 的最大连续错误计数（用于 5xx / 网络错误退避）
 */
function findConsecutiveErrors(cooldowns, keyId, normalizedModel) {
  let maxErrors = 0;
  for (const rec of cooldowns || []) {
    if (!rec || rec.key_id !== keyId) continue;
    if (rec.model === normalizedModel || rec.model === GLOBAL_MODEL_KEY) {
      maxErrors = Math.max(maxErrors, Number(rec.consecutive_errors) || 0);
    }
  }
  return maxErrors;
}

/**
 * 在 Cloudflare Workers 中通过 waitUntil 异步执行；无 ctx 时（如单元测试）直接 await
 */
async function runInBackground(ctx, promise) {
  const safePromise = Promise.resolve(promise).catch((err) => {
    Logger.warn('后台任务执行失败:', err?.message || err);
  });

  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(safePromise);
  } else {
    await safePromise;
  }
}

/**
 * 在保留流式 body 的前提下附加池调度诊断响应头
 */
function attachPoolHeaders(response, keyId, attempts) {
  const headers = new Headers(response.headers);
  headers.set('X-Pool-Key-Id', keyId);
  headers.set('X-Pool-Attempts', String(attempts));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * 构造无可用 Key 或全部重试失败时的友好响应（支持 OpenAI / Gemini 双格式）
 */
function buildExhaustedResponse({
  responseFormat,
  coolingRecords,
  modelName,
  attempts,
  lastFailure,
  now,
}) {
  const activeRecords = (coolingRecords || []).filter((r) => r && r.cooldown_until > now);
  let earliest = null;
  for (const rec of activeRecords) {
    if (earliest === null || rec.cooldown_until < earliest) {
      earliest = rec.cooldown_until;
    }
  }

  const retryAfterSec = earliest
    ? Math.max(1, Math.ceil((earliest - now) / 1000))
    : DEFAULT_COOLDOWN_CONFIG.DEFAULT_RETRY_AFTER_SEC;

  const extraHeaders = {
    'Retry-After': String(retryAfterSec),
    'X-Pool-Attempts': String(attempts),
  };
  if (earliest) {
    extraHeaders['X-Pool-Next-Reset'] = new Date(earliest).toISOString();
  }

  const hasRateLimit = activeRecords.some(
    (r) =>
      r.reason === COOLDOWN_REASONS.DAILY_QUOTA ||
      r.reason === COOLDOWN_REASONS.RATE_LIMIT_RPM
  );
  const hasDaily = activeRecords.some((r) => r.reason === COOLDOWN_REASONS.DAILY_QUOTA);
  const hasAuthOnly =
    activeRecords.length > 0 &&
    activeRecords.every((r) => r.reason === COOLDOWN_REASONS.AUTH_ERROR);

  const status = hasRateLimit ? HTTP_STATUS.TOO_MANY_REQUESTS : HTTP_STATUS.SERVICE_UNAVAILABLE;
  const errorType = hasRateLimit ? ERROR_TYPES.RATE_LIMIT : ERROR_TYPES.NO_AVAILABLE_KEY;
  const grpcStatus = hasRateLimit ? 'RESOURCE_EXHAUSTED' : 'UNAVAILABLE';

  const modelLabel =
    modelName && modelName !== GLOBAL_MODEL_KEY ? modelName : '当前请求';

  let message =
    attempts === 0
      ? `模型 ${modelLabel} 当前无可用 Key，所有启用的 Key 均处于冷却或限流状态`
      : `已尝试 ${attempts} 个 Key，模型 ${modelLabel} 请求均失败`;

  if (hasAuthOnly) {
    message += '（所有 Key 认证失败或已失效，请检查 API Key 状态）';
  }

  if (earliest) {
    const reset = formatResetTimes(earliest);
    if (hasDaily) {
      message += `；存在每日配额耗尽 Key，预计最早恢复时间：${reset.beijing}（${reset.pacific}），约 ${retryAfterSec} 秒后可重试`;
    } else {
      message += `；预计最早恢复时间：${reset.beijing}（${reset.pacific}），约 ${retryAfterSec} 秒后可重试`;
    }
  } else {
    message += `；请约 ${retryAfterSec} 秒后重试`;
  }

  if (lastFailure?.message) {
    message += `；最后上游错误：${lastFailure.message}`;
  }

  if (responseFormat === 'gemini') {
    return geminiErrorResponse(message, status, grpcStatus, extraHeaders);
  }
  return errorResponse(message, errorType, status, extraHeaders);
}

/**
 * 执行带自动 Key 轮换、冷却隔离、指数退避与统计上报的请求调度
 * @param {Object} options
 * @param {Object} options.env
 * @param {Object} options.ctx
 * @param {Object} options.pool
 * @param {string} options.modelName
 * @param {'openai'|'gemini'} [options.responseFormat='openai']
 * @param {(keyObj: Object) => Promise<Response | { response: Response, usage?: Object }>} options.executeAttempt
 * @returns {Promise<Response>}
 */
export async function executeWithFailover({
  env,
  ctx,
  pool,
  modelName,
  responseFormat = 'openai',
  protocol = null,
  isStream = false,
  executeAttempt,
}) {
  const effectiveProtocol = protocol || (responseFormat === 'gemini' ? 'gemini' : 'openai');
  const now = Date.now();
  const normalizedModel = normalizeModelName(modelName) || GLOBAL_MODEL_KEY;
  const enabledKeys = Array.isArray(pool?.geminiKeys)
    ? pool.geminiKeys.filter((k) => k && k.enabled)
    : [];

  if (enabledKeys.length === 0) {
    const msg = '该池没有可用的 Gemini API Key';
    return responseFormat === 'gemini'
      ? geminiErrorResponse(msg, HTTP_STATUS.SERVICE_UNAVAILABLE, 'UNAVAILABLE')
      : errorResponse(msg, ERROR_TYPES.NO_AVAILABLE_KEY, HTTP_STATUS.SERVICE_UNAVAILABLE);
  }

  let d1Cooldowns = [];
  try {
    d1Cooldowns = await getActiveCooldowns(env, pool.id, now);
  } catch (err) {
    Logger.warn('读取 D1 冷却状态失败，仅使用本地缓存:', err?.message || err);
  }

  const mergedCooldowns = mergeActiveCooldowns(d1Cooldowns, pool.id, now);

  const availableKeys = [];
  const allCoolingRecords = [];

  for (const keyObj of enabledKeys) {
    const effective = getEffectiveKeyCooldown(mergedCooldowns, keyObj.id, normalizedModel, now);
    if (effective) {
      allCoolingRecords.push(effective);
    } else {
      availableKeys.push(keyObj);
    }
  }

  if (availableKeys.length === 0) {
    return buildExhaustedResponse({
      responseFormat,
      coolingRecords: allCoolingRecords,
      modelName: normalizedModel,
      attempts: 0,
      lastFailure: null,
      now,
    });
  }

  const ordered = orderKeysWeighted(availableKeys);
  const configuredMax = Number(env?.MAX_RETRIES) || DEFAULT_COOLDOWN_CONFIG.MAX_RETRIES;
  const maxAttempts = Math.min(ordered.length, Math.max(1, configuredMax));

  let attempts = 0;
  let lastFailure = null;

  for (let i = 0; i < maxAttempts; i++) {
    const keyObj = ordered[i];
    attempts++;
    const attemptStart = Date.now();

    let attemptResult;
    try {
      attemptResult = await executeAttempt(keyObj, { attempts, startedAt: attemptStart });
    } catch (networkError) {
      const latencyMs = Date.now() - attemptStart;
      const errorMsg = networkError?.message || '网络连接失败或超时';
      const prevErrors = findConsecutiveErrors(mergedCooldowns, keyObj.id, normalizedModel);
      const nextErrors = prevErrors + 1;
      const baseMs =
        Number(env?.SERVER_ERROR_COOLDOWN_MS) || DEFAULT_COOLDOWN_CONFIG.SERVER_ERROR_BASE_MS;
      const backoff = Math.min(Math.pow(2, Math.max(0, prevErrors)), 16);
      const delayMs = Math.min(baseMs * backoff, DEFAULT_COOLDOWN_CONFIG.SERVER_ERROR_MAX_MS);
      const cooldownUntil = Date.now() + delayMs;

      const rec = {
        pool_id: pool.id,
        key_id: keyObj.id,
        model: normalizedModel,
        status_code: 0,
        reason: COOLDOWN_REASONS.NETWORK_ERROR,
        cooldown_until: cooldownUntil,
        consecutive_errors: nextErrors,
        last_error: String(errorMsg).slice(0, 500),
        updated_at: Date.now(),
      };

      setLocalCooldown(rec);
      allCoolingRecords.push(rec);
      mergedCooldowns.push(rec);

      await runInBackground(
        ctx,
        Promise.all([
          setKeyCooldown(env, {
            poolId: pool.id,
            keyId: keyObj.id,
            model: rec.model,
            statusCode: 0,
            reason: rec.reason,
            cooldownUntil: rec.cooldown_until,
            consecutiveErrors: rec.consecutive_errors,
            lastError: rec.last_error,
          }),
          recordRequestOutcome(env, {
            poolId: pool.id,
            keyId: keyObj.id,
            model: normalizedModel === GLOBAL_MODEL_KEY ? '' : normalizedModel,
            protocol: effectiveProtocol,
            isStream,
            attempts,
            latencyMs,
            success: false,
            statusCode: 0,
            isRateLimit: false,
            isServerError: true,
            lastError: errorMsg,
          }),
        ])
      );

      lastFailure = { status: HTTP_STATUS.BAD_GATEWAY, message: errorMsg };
      continue;
    }

    const response = attemptResult instanceof Response ? attemptResult : attemptResult?.response;
    const usage = attemptResult instanceof Response ? null : (attemptResult?.usage || null);
    const deferStats = attemptResult instanceof Response ? false : Boolean(attemptResult?.deferStats);
    const latencyMs = Date.now() - attemptStart;

    if (!response) {
      lastFailure = { status: HTTP_STATUS.INTERNAL_ERROR, message: '上游调用未返回有效响应' };
      continue;
    }

    // 成功：清除可能存在的历史错误退避记录并上报成功统计（流式由 flush 补记真实 Token）
    if (response.ok) {
      deleteLocalCooldown(pool.id, keyObj.id, normalizedModel);
      deleteLocalCooldown(pool.id, keyObj.id, GLOBAL_MODEL_KEY);

      const okTasks = [resetKeyErrorStreak(env, pool.id, keyObj.id, normalizedModel)];
      if (!deferStats) {
        okTasks.push(
          recordRequestOutcome(env, {
            poolId: pool.id,
            keyId: keyObj.id,
            model: normalizedModel === GLOBAL_MODEL_KEY ? '' : normalizedModel,
            protocol: effectiveProtocol,
            isStream,
            attempts,
            latencyMs,
            success: true,
            statusCode: response.status,
            promptTokens: usage?.promptTokens || 0,
            completionTokens: usage?.completionTokens || 0,
            totalTokens: usage?.totalTokens || 0,
          })
        );
      }

      await runInBackground(ctx, Promise.all(okTasks));

      return attachPoolHeaders(response, keyObj.id, attempts);
    }

    // 失败：安全读取错误文本并分类
    let errorText = '';
    try {
      errorText = await response.text();
    } catch {
      errorText = '';
    }

    const prevErrors = findConsecutiveErrors(mergedCooldowns, keyObj.id, normalizedModel);
    const cls = classifyGeminiError(
      response.status,
      errorText,
      response.headers,
      normalizedModel,
      prevErrors,
      env
    );

    const bgTasks = [
      recordRequestOutcome(env, {
        poolId: pool.id,
        keyId: keyObj.id,
        model: normalizedModel === GLOBAL_MODEL_KEY ? '' : normalizedModel,
        protocol: effectiveProtocol,
        isStream,
        attempts,
        latencyMs,
        success: false,
        statusCode: response.status,
        isRateLimit: cls.isRateLimit,
        isServerError: cls.isServerError,
        lastError: cls.message,
      }),
    ];

    if (cls.isZeroQuota && pool.tier === POOL_TIERS.FREE && normalizedModel && normalizedModel !== GLOBAL_MODEL_KEY) {
      bgTasks.push(learnModelAsPaidOnly(env, normalizedModel));
    }

    if (cls.shouldCooldown) {
      const modelKey = cls.modelKey || normalizedModel;
      const rec = {
        pool_id: pool.id,
        key_id: keyObj.id,
        model: modelKey,
        status_code: response.status,
        reason: cls.reason,
        cooldown_until: cls.cooldownUntil,
        consecutive_errors: prevErrors + 1,
        last_error: String(cls.message || '').slice(0, 500),
        updated_at: Date.now(),
      };

      setLocalCooldown(rec);
      allCoolingRecords.push(rec);
      mergedCooldowns.push(rec);

      bgTasks.push(
        setKeyCooldown(env, {
          poolId: pool.id,
          keyId: keyObj.id,
          model: rec.model,
          statusCode: rec.status_code,
          reason: rec.reason,
          cooldownUntil: rec.cooldown_until,
          consecutiveErrors: rec.consecutive_errors,
          lastError: rec.last_error,
        })
      );
    }

    await runInBackground(ctx, Promise.all(bgTasks));

    // 不可重试错误（如地区限制 / 400 请求体错误）：原样返回给客户端
    if (!cls.shouldRetry) {
      const safeHeaders = new Headers();
      const contentType = response.headers.get('content-type');
      safeHeaders.set('Content-Type', contentType || 'application/json; charset=utf-8');
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        safeHeaders.set(k, v);
      }
      safeHeaders.set('X-Pool-Key-Id', keyObj.id);
      safeHeaders.set('X-Pool-Attempts', String(attempts));

      return new Response(errorText, {
        status: response.status,
        statusText: response.statusText,
        headers: safeHeaders,
      });
    }

    lastFailure = { status: response.status, message: cls.message };
  }

  return buildExhaustedResponse({
    responseFormat,
    coolingRecords: allCoolingRecords,
    modelName: normalizedModel,
    attempts,
    lastFailure,
    now: Date.now(),
  });
}
