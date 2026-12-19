-- =====================================================
-- Gemini API 多池管理系统 v4.0 - D1 数据库初始化脚本
-- =====================================================
-- 注意：Worker 冷启动时会自动执行 CREATE TABLE IF NOT EXISTS，
-- 一般无需手动执行；如需手工预初始化可运行：
--   wrangler d1 execute gemini-pool-db --remote --file=init-d1.sql
-- =====================================================

CREATE TABLE IF NOT EXISTS pools (
  id TEXT PRIMARY KEY,
  config TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_mappings (
  auth_key TEXT PRIMARY KEY,
  pool_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- 独立冷却状态表：按 (池, Key, 模型) 记录冷却截止时间；到期即自动恢复
CREATE TABLE IF NOT EXISTS key_cooldowns (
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
);

-- 原子统计表：每个 Key 的累计调用/成功/失败/429/5xx/Token
CREATE TABLE IF NOT EXISTS key_stats (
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
  total_latency_ms INTEGER NOT NULL DEFAULT 0,
  last_used_at INTEGER,
  last_status_code INTEGER,
  last_error TEXT DEFAULT '',
  PRIMARY KEY (pool_id, key_id)
);

-- 分钟级用量聚合桶：用于 RPM / TPM / RPD / TPD 计算
CREATE TABLE IF NOT EXISTS usage_buckets (
  pool_id TEXT NOT NULL,
  bucket_minute INTEGER NOT NULL,
  requests INTEGER NOT NULL DEFAULT 0,
  success_requests INTEGER NOT NULL DEFAULT 0,
  failed_requests INTEGER NOT NULL DEFAULT 0,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pool_id, bucket_minute)
);

-- 按模型维度聚合统计：调用数、成功率、429/5xx、输入/输出 Token 与累计耗时
CREATE TABLE IF NOT EXISTS model_stats (
  pool_id TEXT NOT NULL,
  model TEXT NOT NULL,
  total_requests INTEGER NOT NULL DEFAULT 0,
  success_requests INTEGER NOT NULL DEFAULT 0,
  failed_requests INTEGER NOT NULL DEFAULT 0,
  error_429_count INTEGER NOT NULL DEFAULT 0,
  error_5xx_count INTEGER NOT NULL DEFAULT 0,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  total_latency_ms INTEGER NOT NULL DEFAULT 0,
  last_used_at INTEGER,
  PRIMARY KEY (pool_id, model)
);

-- 最近请求流水（仅存元数据，不存正文，默认保留最近 500 条）
CREATE TABLE IF NOT EXISTS request_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp INTEGER NOT NULL,
  pool_id TEXT NOT NULL,
  key_id TEXT NOT NULL,
  model TEXT NOT NULL,
  protocol TEXT NOT NULL DEFAULT 'openai',
  is_stream INTEGER NOT NULL DEFAULT 0,
  status_code INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  error_summary TEXT DEFAULT ''
);

-- 系统元数据表：保存自动同步的免费层级模型清单与运行时学习记录
CREATE TABLE IF NOT EXISTS system_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pools_updated ON pools(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_pool ON auth_mappings(pool_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_cooldowns_until ON key_cooldowns(cooldown_until);
CREATE INDEX IF NOT EXISTS idx_cooldowns_pool ON key_cooldowns(pool_id);
CREATE INDEX IF NOT EXISTS idx_usage_pool_minute ON usage_buckets(pool_id, bucket_minute DESC);
