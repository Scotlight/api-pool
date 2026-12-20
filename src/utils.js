// ==================== 工具函数模块 ====================
// 通用工具函数：ID 生成、Key 混淆、HTML/JS 转义、太平洋时间零点计算、错误分类

import {
  HTTP_STATUS,
  DEFAULT_COOLDOWN_CONFIG,
  COOLDOWN_REASONS,
  GLOBAL_MODEL_KEY,
} from './constants.js';

// ==================== 日志类 ====================
let logLevel = "info"; // debug, info, warn, error

export class Logger {
  static debug(message, ...args) {
    if (logLevel === "debug") {
      console.debug("[DEBUG] " + message, ...args);
    }
  }

  static info(message, ...args) {
    if (logLevel === "debug" || logLevel === "info") {
      console.info("[INFO] " + message, ...args);
    }
  }

  static warn(message, ...args) {
    if (logLevel === "debug" || logLevel === "info" || logLevel === "warn") {
      console.warn("[WARN] " + message, ...args);
    }
  }

  static error(message, ...args) {
    console.error("[ERROR] " + message, ...args);
  }
}

export function setLogLevel(level) {
  if (["debug", "info", "warn", "error"].includes(level)) {
    logLevel = level;
  }
}

// ==================== ID / 密钥生成 ====================
export function generateId(prefix = "pool") {
  const randomPart = crypto.randomUUID().replace(/-/g, '');
  return `${prefix}-${randomPart}`;
}

export function generatePoolAuthKey() {
  const randomPart = crypto.randomUUID().replace(/-/g, '').substring(0, 32);
  return `sk-pool-${randomPart}`;
}

export function generatePoolId() {
  return generateId('pool');
}

export function generateAuthKey() {
  return generatePoolAuthKey();
}

export function generateKeyId(existingKeys = []) {
  const existingIds = new Set(existingKeys.map(k => k.id).filter(Boolean));
  let idx = existingKeys.length + 1;
  while (existingIds.has(`key_${idx}`)) idx++;
  // Avoid collision after deletions by mixing short random suffix if needed
  return `key_${idx}_${crypto.randomUUID().replace(/-/g, '').slice(0, 6)}`;
}

export function generateRandomKey(length = 32) {
  const uuidCount = Math.ceil(length / 32);
  let result = '';
  for (let i = 0; i < uuidCount; i++) {
    result += crypto.randomUUID().replace(/-/g, '');
  }
  return result.substring(0, length);
}

export function obfuscateKey(key) {
  if (!key || key.length < 12) return "***";
  return key.substring(0, 8) + "..." + key.substring(key.length - 4);
}

// ==================== HTTP 响应工具 ====================
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-goog-api-key, x-goog-api-client, anthropic-version",
  "Access-Control-Expose-Headers": "Retry-After, X-Pool-Key-Id, X-Pool-Attempts, X-Pool-Next-Reset",
};

export function jsonResponse(data, status = HTTP_STATUS.OK, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...headers,
    },
  });
}

export function htmlResponse(html, status = HTTP_STATUS.OK, headers = {}) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

export function errorResponse(message, type, status, extraHeaders = {}, extraBody = {}) {
  return jsonResponse({
    error: {
      message,
      type,
      param: null,
      code: status,
      ...extraBody,
    },
  }, status, extraHeaders);
}

export function geminiErrorResponse(message, status = HTTP_STATUS.TOO_MANY_REQUESTS, grpcStatus = "RESOURCE_EXHAUSTED", extraHeaders = {}) {
  return jsonResponse({
    error: {
      code: status,
      message,
      status: grpcStatus,
    },
  }, status, extraHeaders);
}

// ==================== 字符串与安全转义 ====================
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeJsString(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/</g, '\\x3c')
    .replace(/>/g, '\\x3e');
}

export function safeJsonParse(str, defaultValue = null) {
  try {
    return JSON.parse(str);
  } catch {
    return defaultValue;
  }
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function isValidApiKey(key) {
  if (!key || typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (trimmed.startsWith('sk-pool-')) return trimmed.length > 15;
  return /^[a-zA-Z0-9\-_.]{20,}$/.test(trimmed);
}

export function normalizeModelName(model) {
  if (!model || typeof model !== 'string') return '';
  return model.trim().replace(/^models\//, '');
}

// ==================== 太平洋时间零点计算（自动适配夏令时 PDT/PST） ====================
/**
 * 获取指定时间戳在某个时区下的年月日时分秒
 */
function getTimeZoneParts(timestampMs, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = formatter.formatToParts(new Date(timestampMs));
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = parseInt(part.value, 10);
  }
  // Intl can return hour 24 for midnight in some engines
  if (map.hour === 24) map.hour = 0;
  return map;
}

/**
 * 计算某个时区本地时间对应的 UTC 毫秒偏移量（local - utc）
 */
function getTimeZoneOffsetMs(timestampMs, timeZone) {
  const parts = getTimeZoneParts(timestampMs, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const roundedTs = Math.floor(timestampMs / 1000) * 1000;
  return asUtc - roundedTs;
}

/**
 * 返回下一个美国太平洋时间（America/Los_Angeles）00:00:00 的 UTC 毫秒时间戳
 * 自动处理 PST (UTC-8, 北京时间 16:00) 和 PDT (UTC-7, 北京时间 15:00) 切换
 * @param {number} nowMs - 当前 UTC 毫秒时间戳
 * @param {number} extraBufferMs - 额外缓冲毫秒数（避免踩点竞争）
 */
export function getNextPacificMidnightMs(nowMs = Date.now(), extraBufferMs = DEFAULT_COOLDOWN_CONFIG.MAX_DAILY_BACKOFF_EXTRA_MS) {
  const tz = 'America/Los_Angeles';
  const parts = getTimeZoneParts(nowMs, tz);
  // 下一个太平洋日期的 00:00:00（以 UTC 构造初值）
  const nextDateUtcGuess = Date.UTC(parts.year, parts.month - 1, parts.day + 1, 0, 0, 0);
  // 两步收敛，确保在夏令时切换日（spring forward / fall back）也能精确命中 PT 零点
  const offset1 = getTimeZoneOffsetMs(nextDateUtcGuess, tz);
  const candidate1 = nextDateUtcGuess - offset1;
  const offset2 = getTimeZoneOffsetMs(candidate1, tz);
  const midnightMs = nextDateUtcGuess - offset2;
  return midnightMs + extraBufferMs;
}

export function formatTimeInZone(timestampMs, timeZone) {
  if (!timestampMs) return '';
  const parts = getTimeZoneParts(timestampMs, timeZone);
  const pad = (n) => String(n).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}

export function getBJTimeString(timestampMs = Date.now()) {
  return formatTimeInZone(timestampMs, 'Asia/Shanghai');
}

export function getPTTimeString(timestampMs = Date.now()) {
  return formatTimeInZone(timestampMs, 'America/Los_Angeles');
}

export function formatResetTimes(timestampMs) {
  return {
    epochMs: timestampMs,
    iso: new Date(timestampMs).toISOString(),
    beijing: `${getBJTimeString(timestampMs)} CST`,
    pacific: `${getPTTimeString(timestampMs)} PT`,
  };
}

// ==================== 重试延迟解析与 Gemini 错误智能分类 ====================
/**
 * 解析 Google Retry-After 请求头和 RetryInfo.retryDelay（如 "37s", "1.5s", "2m"）
 */
export function parseRetryDelayMs(headers, errorObj) {
  // 1. Check HTTP Retry-After header
  if (headers) {
    const retryAfter = typeof headers.get === 'function' ? headers.get('retry-after') : headers['retry-after'];
    if (retryAfter) {
      const sec = Number(retryAfter);
      if (Number.isFinite(sec) && sec > 0) {
        return Math.round(sec * 1000);
      }
      const dateMs = Date.parse(retryAfter);
      if (!Number.isNaN(dateMs) && dateMs > Date.now()) {
        return dateMs - Date.now();
      }
    }
  }

  // 2. Check Google RPC details -> RetryInfo.retryDelay
  const details = errorObj?.error?.details;
  if (Array.isArray(details)) {
    for (const detail of details) {
      if (detail?.retryDelay && typeof detail.retryDelay === 'string') {
        const match = detail.retryDelay.match(/^([\d.]+)s$/i);
        if (match) {
          const sec = parseFloat(match[1]);
          if (Number.isFinite(sec) && sec > 0) return Math.round(sec * 1000);
        }
      }
    }
  }

  // 3. Fallback: parse "Please retry in 32.123s" from message text
  const message = errorObj?.error?.message || '';
  const msgMatch = message.match(/retry in\s+([\d.]+)\s*(ms|s|m)/i);
  if (msgMatch) {
    const value = parseFloat(msgMatch[1]);
    const unit = msgMatch[2].toLowerCase();
    if (Number.isFinite(value) && value > 0) {
      if (unit === 'ms') return Math.round(value);
      if (unit === 's') return Math.round(value * 1000);
      if (unit === 'm') return Math.round(value * 60 * 1000);
    }
  }

  return null;
}

/**
 * 判断错误是否为地区不支持（绝不能把 Key 误封一整天）
 */
export function isGeoBlockedError(errorText) {
  const lower = (errorText || '').toLowerCase();
  return (
    lower.includes('user location is not supported') ||
    lower.includes('location is not supported for the api use') ||
    lower.includes('region not supported')
  );
}

/**
 * 判断 429 是否为“该模型无免费额度（limit: 0）”
 */
export function isZeroQuotaError(errorObj, errorText) {
  const details = errorObj?.error?.details;
  if (Array.isArray(details)) {
    for (const detail of details) {
      const violations = detail?.violations;
      if (Array.isArray(violations)) {
        for (const v of violations) {
          if (v?.quotaValue === '0' || v?.quotaValue === 0) return true;
        }
      }
    }
  }
  const lower = (errorText || '').toLowerCase();
  return /limit:\s*0\b/.test(lower) && (lower.includes('free_tier') || lower.includes('freetier') || lower.includes('quota'));
}

/**
 * 判断 429 是否为每日配额（RPD / PerDay / FreeTier Daily）耗尽
 */
export function isDailyQuotaError(errorObj, errorText) {
  const details = errorObj?.error?.details;
  if (Array.isArray(details)) {
    for (const detail of details) {
      const violations = detail?.violations;
      if (Array.isArray(violations)) {
        for (const v of violations) {
          const quotaId = String(v?.quotaId || '').toLowerCase();
          const quotaMetric = String(v?.quotaMetric || '').toLowerCase();
          const desc = String(v?.description || '').toLowerCase();
          if (
            quotaId.includes('perday') ||
            quotaId.includes('daily') ||
            quotaId.includes('rpd') ||
            quotaMetric.includes('per_day') ||
            quotaMetric.includes('daily') ||
            desc.includes('per day')
          ) {
            return true;
          }
          // Explicitly per-minute -> NOT daily
          if (quotaId.includes('perminute') || quotaMetric.includes('per_minute') || quotaId.includes('rpm')) {
            return false;
          }
        }
      }
    }
  }

  const lower = (errorText || '').toLowerCase();
  if (
    lower.includes('perday') ||
    lower.includes('per day') ||
    lower.includes('daily quota') ||
    lower.includes('requests per day') ||
    lower.includes('quota exceeded for metric') && lower.includes('day')
  ) {
    return true;
  }

  // Note: "PerMinute" / "per minute" / "RPM" / "TPM" are short rate limits
  return false;
}

/**
 * 分类上游 Gemini API 错误，决定是否切 Key 重试以及冷却时长
 * @returns {{
 *   shouldRetry: boolean,
 *   shouldCooldown: boolean,
 *   scope: 'model'|'global',
 *   reason: string|null,
 *   cooldownUntil: number,
 *   isGeoBlocked: boolean,
 *   isRateLimit: boolean,
 *   isServerError: boolean,
 *   message: string
 * }}
 */
export function classifyGeminiError(status, errorText, headers, modelName = '', consecutiveErrors = 0, env = {}) {
  const now = Date.now();
  const errorObj = safeJsonParse(errorText, null);
  const message = errorObj?.error?.message || (errorText ? String(errorText).slice(0, 500) : `HTTP ${status}`);

  // 1. 地区限制：不冷却 Key，直接返回错误给客户端
  if (isGeoBlockedError(errorText) || isGeoBlockedError(message)) {
    return {
      shouldRetry: false,
      shouldCooldown: false,
      scope: 'model',
      modelKey: modelName || GLOBAL_MODEL_KEY,
      reason: null,
      cooldownUntil: 0,
      isGeoBlocked: true,
      isRateLimit: false,
      isServerError: false,
      message,
    };
  }

  // Configurable thresholds from env
  const rpmBaseMs = Number(env?.RPM_COOLDOWN_MS) || DEFAULT_COOLDOWN_CONFIG.RPM_COOLDOWN_MS;
  const serverBaseMs = Number(env?.SERVER_ERROR_COOLDOWN_MS) || DEFAULT_COOLDOWN_CONFIG.SERVER_ERROR_BASE_MS;

  // 2. 429 Too Many Requests
  if (status === 429) {
    // 免费层级下某些模型明确返回 limit: 0（无免费额度，绝非临时耗尽）
    if (isZeroQuotaError(errorObj, errorText)) {
      return {
        shouldRetry: false,
        shouldCooldown: false,
        scope: 'model',
        modelKey: modelName || GLOBAL_MODEL_KEY,
        reason: null,
        cooldownUntil: 0,
        isGeoBlocked: false,
        isZeroQuota: true,
        isRateLimit: true,
        isServerError: false,
        message,
      };
    }

    if (isDailyQuotaError(errorObj, errorText)) {
      const nextMidnight = getNextPacificMidnightMs(now);
      return {
        shouldRetry: true,
        shouldCooldown: true,
        scope: 'model',
        modelKey: modelName || GLOBAL_MODEL_KEY,
        reason: COOLDOWN_REASONS.DAILY_QUOTA,
        cooldownUntil: nextMidnight,
        isGeoBlocked: false,
        isRateLimit: true,
        isServerError: false,
        message,
      };
    }

    const parsedDelay = parseRetryDelayMs(headers, errorObj);
    const shortDelay = parsedDelay
      ? Math.min(Math.max(parsedDelay, DEFAULT_COOLDOWN_CONFIG.MIN_RETRY_DELAY_MS), DEFAULT_COOLDOWN_CONFIG.MAX_SHORT_COOLDOWN_MS)
      : rpmBaseMs;

    return {
      shouldRetry: true,
      shouldCooldown: true,
      scope: 'model',
      modelKey: modelName || GLOBAL_MODEL_KEY,
      reason: COOLDOWN_REASONS.RATE_LIMIT_RPM,
      cooldownUntil: now + shortDelay,
      isGeoBlocked: false,
      isRateLimit: true,
      isServerError: false,
      message,
    };
  }

  // 3. 5xx 临时故障（500/502/503/504）：只做短冷却 + 指数退避，绝不整天禁用
  if (status >= 500 && status <= 599) {
    const backoffFactor = Math.min(Math.pow(2, Math.max(0, consecutiveErrors)), 16);
    const delayMs = Math.min(serverBaseMs * backoffFactor, DEFAULT_COOLDOWN_CONFIG.SERVER_ERROR_MAX_MS);
    return {
      shouldRetry: true,
      shouldCooldown: true,
      scope: 'model',
      modelKey: modelName || GLOBAL_MODEL_KEY,
      reason: COOLDOWN_REASONS.SERVER_ERROR,
      cooldownUntil: now + delayMs,
      isGeoBlocked: false,
      isRateLimit: false,
      isServerError: true,
      message,
    };
  }

  // 4. 401 / 403 密钥无效、泄露、项目被停用：全局冷却 24 小时并自动切换下一个 Key
  if (status === 401 || status === 403) {
    const lower = message.toLowerCase();
    const isModelPermission = lower.includes('billing') === false && lower.includes('model') && lower.includes('not allowed');
    return {
      shouldRetry: true,
      shouldCooldown: true,
      scope: isModelPermission ? 'model' : 'global',
      modelKey: isModelPermission ? (modelName || GLOBAL_MODEL_KEY) : GLOBAL_MODEL_KEY,
      reason: COOLDOWN_REASONS.AUTH_ERROR,
      cooldownUntil: now + DEFAULT_COOLDOWN_CONFIG.AUTH_ERROR_COOLDOWN_MS,
      isGeoBlocked: false,
      isRateLimit: false,
      isServerError: false,
      message,
    };
  }

  // 5. 400 / 404 等客户端参数错误（但注意 "API key not valid" 在 Gemini 有时返回 400!）
  if (status === 400) {
    const lower = (errorText || '').toLowerCase();
    if (
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid') ||
      lower.includes('api key expired') ||
      lower.includes('api_key_expired')
    ) {
      return {
        shouldRetry: true,
        shouldCooldown: true,
        scope: 'global',
        modelKey: GLOBAL_MODEL_KEY,
        reason: COOLDOWN_REASONS.AUTH_ERROR,
        cooldownUntil: now + DEFAULT_COOLDOWN_CONFIG.AUTH_ERROR_COOLDOWN_MS,
        isGeoBlocked: false,
        isRateLimit: false,
        isServerError: false,
        message,
      };
    }
  }

  // 其他 4xx：不冷却、不重试，原样返回
  return {
    shouldRetry: false,
    shouldCooldown: false,
    scope: 'model',
    modelKey: modelName || GLOBAL_MODEL_KEY,
    reason: null,
    cooldownUntil: 0,
    isGeoBlocked: false,
    isRateLimit: false,
    isServerError: false,
    message,
  };
}

// ==================== Token 估算与其他辅助 ====================
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function retry(fn, maxRetries = 3, delay = 1000) {
  let lastError;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < maxRetries - 1) {
        await sleep(delay * (i + 1));
      }
    }
  }
  throw lastError;
}

export function estimateTokenCount(text, isChatMessage = false) {
  if (!text) return 0;
  const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const nonChineseChars = text.length - chineseChars;
  let tokens = Math.ceil(chineseChars * 0.7) + Math.ceil(nonChineseChars / 4);
  if (isChatMessage) tokens += 4;
  return Math.max(1, Math.round(tokens));
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return "从未";
  const diff = Date.now() - new Date(timestamp).getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (seconds < 60) return `${Math.max(0, seconds)}秒前`;
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  return `${days}天前`;
}

export function formatNumber(num) {
  if (num === null || num === undefined) return "0";
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function validateRequiredFields(obj, requiredFields) {
  const missing = requiredFields.filter(
    field => obj[field] === undefined || obj[field] === null || obj[field] === ''
  );
  return { valid: missing.length === 0, missing };
}
