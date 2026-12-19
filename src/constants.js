// ==================== 常量定义模块 ====================
// 定义所有系统常量：API URL、HTTP 状态码、错误类型、冷却策略等

// Gemini API 基础 URL
export const API_BASE_URL = "https://generativelanguage.googleapis.com";

// 通用模型标识（用于 Key 级别的全局冷却，如 401/403 无效密钥）
export const GLOBAL_MODEL_KEY = "__all__";

// 缓存配置
export const CACHE_TTL = 30000; // 30 秒内存缓存
export const MODEL_CACHE_TTL = 3600000; // 1 小时模型列表缓存

// 冷却默认策略（可通过环境变量覆盖）
export const DEFAULT_COOLDOWN_CONFIG = {
  MAX_RETRIES: 8,                    // 单次请求最多尝试的 Key 数量
  RPM_COOLDOWN_MS: 60 * 1000,        // 429 RPM/突发限流默认冷却 60s
  MIN_RETRY_DELAY_MS: 15 * 1000,     // 服务端建议重试延迟下限 15s
  MAX_SHORT_COOLDOWN_MS: 10 * 60 * 1000, // 短冷却上限 10 分钟
  SERVER_ERROR_BASE_MS: 30 * 1000,   // 503/500/502/504 基础冷却 30s（指数退避）
  SERVER_ERROR_MAX_MS: 5 * 60 * 1000,// 5xx 冷却上限 5 分钟（绝不整天封禁）
  AUTH_ERROR_COOLDOWN_MS: 24 * 60 * 60 * 1000, // 401/403 无效 Key 冷却 24 小时
  MAX_DAILY_BACKOFF_EXTRA_MS: 60 * 1000, // 次日 PT 零点后额外缓冲 60s
  DEFAULT_RETRY_AFTER_SEC: 60,
};

// 冷却原因枚举
export const COOLDOWN_REASONS = {
  DAILY_QUOTA: "daily_quota",      // 每日配额耗尽（冷却至下一个太平洋时间零点）
  RATE_LIMIT_RPM: "rate_limit_rpm",// 每分钟限流 / 突发 429（短冷却）
  SERVER_ERROR: "server_error",    // 503 / 500 / 502 / 504 临时过载（短冷却 + 退避）
  AUTH_ERROR: "auth_error",        // 401 / 403 密钥无效/封禁（全局长冷却）
  NETWORK_ERROR: "network_error",  // 网络超时 / 连接失败（短冷却）
};

// KV 存储键（保留常量以便向后兼容）
export const KV_KEYS = {
  POOLS: "pools",
  POOL_AUTH_MAPPING: "pool_auth_mapping",
  ADMIN_PASSWORD: "admin_password",
  SESSION_SECRET: "session_secret",
};

// 池计费层级
export const POOL_TIERS = {
  FREE: "free",
  PAID: "paid",
};

// 免费层级模型白名单（依据 Google Gemini API 官方 pricing 文档 2026-12 核对，均标注 Free of charge）
export const FREE_TIER_MODELS = [
  // Gemini 4 / 新一代免费旗舰与主力
  "gemini-helium",
  "gemini-4-hydrogen",
  // Gemini 3.x 免费文本/多模态
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3-flash-preview",
  // Gemini 2.5 免费文本/多模态
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  // 指向免费 Flash/Lite 系列的动态别名
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  // 免费 TTS 语音合成
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
  // 免费语音转写
  "gemini-3.5-transcribe",
  "gemini-3.5-transcribe-live",
  "gemini-transcribe-1",
  "gemini-transcribe-live-1",
  // 免费 Live / Decision / Robotics
  "gemini-live-1",
  "gemini-live-duplex-1",
  "gemini-4-live",
  "gemini-4-live-translate",
  "gemini-3.8-live",
  "gemini-3.8-live-extended-thinking",
  "gemini-3.1-flash-live-preview",
  "gemini-3.5-live-translate-preview",
  "gemini-2.5-flash-native-audio-preview-12-2025",
  "gemini-decision-1",
  "gemini-decision-2",
  "gemini-robotics-er-2-preview",
  "gemini-robotics-er-2-streaming-preview",
  // 免费向量嵌入
  "gemini-embedding-001",
  "gemini-embedding-2",
  // Gemma 开源系列（仅提供免费层级）
  "gemma-4-26b-a4b-it",
  "gemma-4-31b-it",
];

const FREE_TIER_MODEL_SET = new Set(FREE_TIER_MODELS);

// 明确仅限付费层级的模型匹配规则（兜底拦截新出的付费变体）
export const PAID_ONLY_PATTERNS = [
  /^gemini-4-(carbon|neon|argon)\b/i,
  /^gemini-\d+(?:\.\d+)?-pro(?!-preview-tts-free)/i,
  /^gemini-pro-latest$/i,
  /-image(?:-|$)/i,
  /nano-banana/i,
  /^gemini-omni-/i,
  /^lyria-/i,
  /^antigravity-/i,
  /computer-use/i,
  /^genie-/i,
];

/**
 * 判断模型是否属于 Google Gemini API 免费层级（每日可免费调用）
 * @param {string} modelId
 * @returns {boolean}
 */
export function isFreeTierModel(modelId) {
  const id = String(modelId || "").trim().replace(/^models\//, "").toLowerCase();
  if (!id) return false;
  if (PAID_ONLY_PATTERNS.some((re) => re.test(id))) return false;
  if (FREE_TIER_MODEL_SET.has(id)) return true;
  if (id.startsWith("gemma-")) return true;
  return false;
}

// 备用 Gemini 模型列表（当动态拉取全部失败时兜底）
export const ALL_GEMINI_MODELS = [
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemma-4-31b-it",
  "gemma-4-26b-a4b-it",
];

// HTTP 状态码
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
};

// 错误类型
export const ERROR_TYPES = {
  INVALID_REQUEST: "invalid_request_error",
  AUTHENTICATION: "authentication_error",
  PERMISSION: "permission_error",
  POOL_DISABLED: "pool_disabled_error",
  MODEL_NOT_ALLOWED: "model_not_allowed_error",
  NO_AVAILABLE_KEY: "no_available_key_error",
  NOT_FOUND: "not_found_error",
  RATE_LIMIT: "rate_limit_error",
  API_ERROR: "api_error",
  SERVER_ERROR: "server_error",
};
