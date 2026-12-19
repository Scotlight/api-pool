# Gemini API 多池轮询与冷却代理 v4.0

运行在 **Cloudflare Workers + D1** 上的轻量级 Gemini API Key 池管理系统。无需定时任务（Cron），遇错自动切 Key 重试，**每日配额耗尽的 429 自动冻结至下一个美国太平洋时间零点（北京时间 15:00/16:00）自动恢复**，同时支持 **OpenAI 兼容接口** 与 **原生 Gemini 透传接口**。

## 核心特性

- **智能冷却与次日自动刷新（无需 Cron）**
  - `429` 每日配额耗尽（`PerDay` / `daily` / `RPD`）：按 `(池, Key, 模型)` 精确冻结至下一个 `America/Los_Angeles` 00:00:00（自动适配 PDT/PST 夏令时，对应北京时间 15:00 或 16:00）。
  - `429` 每分钟限流（`PerMinute` / `RPM` / `TPM`）：解析 `Retry-After` / `RetryInfo.retryDelay`，短冷却 15s–10min。
  - `500 / 502 / 503 / 504` 与网络异常：短冷却 30s 起指数退避（上限 5min），绝不因临时波动误封一整天。
  - `401 / 403`（及 400 无效密钥）：全局冷却 24 小时并自动切走。
  - 地区限制报错（`User location is not supported`）：不冷却 Key，直接透传报错。
- **自动换 Key 重试**：单次请求最多按权重轮换尝试 `MAX_RETRIES`（默认 8）个可用 Key；全部冷却时返回带 `Retry-After`、`X-Pool-Next-Reset` 和北京时间/PT 恢复时间的 `429`/`503`。
- **双协议支持**
  - **OpenAI 兼容**：`POST /v1/chat/completions`（含多段 `system`/`developer`、`tools`/`tool_calls`、思考内容 `reasoning_content`、`response_format`、健壮 SSE 流式、`stream_options.include_usage`）、`POST /v1/embeddings`、`GET /v1/models`。
  - **原生 Gemini 透传**：`/v1beta/models/{model}:{action}`（如 `generateContent`、`streamGenerateContent?alt=sse`、`countTokens`、`embedContent`、`batchEmbedContents`）、`/v1beta/models`、`/v1beta/*`、`/v1/models/{model}:{action}` 以及 `/gemini/v1beta/*` 前缀；支持 `x-goog-api-key`、`Authorization: Bearer`、`?key=`。
- **安全与性能修复**
  - 修复原版管理后台 `verifyAdminRequest` 未 `await` / 漏传 `env` 导致的鉴权绕过漏洞，密码校验改为常量时间比较，HTML/JS 输出全部转义防 XSS。
  - D1 拆分为独立 `key_cooldowns`、`key_stats`、`usage_buckets` 表，并发更新原子化，schema 仅在冷启动初始化一次。
  - 改为 Wrangler 原生 ES Modules（`main = "src/index.js"`），无需再跑 `merge-d1.js`。
- **可视化管理后台**
  - 实时展示每个 Key 的状态（正常 / 短冷却倒计时 / 今日耗尽 / 鉴权错误 / 手动禁用）、按模型冷却详情、累计统计与 429/5xx 次数。
  - 支持单个 Key 或整个池一键解除冷却、模型白名单、批量导入/复制/启用/禁用/删除、Key 脱敏显示切换。

## 快速部署

```bash
# 1. 创建 D1 数据库（如沿用已有数据库，保留 wrangler.toml 里的 database_id 即可）
npx wrangler d1 create gemini-pool-db

# 2. 设置管理密码（必填）
npx wrangler secret put ADMIN_PASSWORD

# 3. 直接部署（原生 ES Modules，表结构会在首次请求自动创建/迁移）
npx wrangler deploy
```

> 可在 `wrangler.toml` `[vars]` 中调整：`MAX_RETRIES`（默认 `8`）、`RPM_COOLDOWN_MS`（默认 `60000`）、`SERVER_ERROR_COOLDOWN_MS`（默认 `30000`）。

## 调用示例

### OpenAI 兼容

```bash
curl https://your-worker.workers.dev/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-pool-xxxxxxxx" \
  -d '{
    "model": "gemini-2.5-flash",
    "messages": [{"role": "user", "content": "你好"}],
    "stream": true
  }'
```

### 原生 Gemini 透传

```bash
curl "https://your-worker.workers.dev/v1beta/models/gemini-2.5-flash:generateContent" \
  -H "Content-Type: application/json" \
  -H "x-goog-api-key: sk-pool-xxxxxxxx" \
  -d '{
    "contents": [{"parts": [{"text": "你好"}]}]
  }'
```

流式透传：

```bash
curl "https://your-worker.workers.dev/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse" \
  -H "Content-Type: application/json" \
  -H "x-goog-api-key: sk-pool-xxxxxxxx" \
  -d '{
    "contents": [{"parts": [{"text": "你好"}]}]
  }'
```

## 本地测试与构建检查

```bash
npm test       # 运行自动化单元测试（含 D1 mock、429/503 冷却切换、鉴权、双协议测试）
npm run dry-run # 验证 Wrangler 打包无错误
```

## 常用端点

| 路径 | 说明 |
| --- | --- |
| `GET /health` | 无需鉴权健康检查与下次太平洋时间零点重置时间 |
| `GET /login` / `GET /admin` | 登录与控制面板 |
| `GET /admin/create-pool` | 创建池与批量导入 Key |
| `GET /admin/pools/{poolId}` | 池详情、Key 冷却状态与一键恢复 |
| `POST /api/pools/{poolId}/cooldowns/clear` | 清除整池或指定 Key/模型冷却 |
| `POST /v1/chat/completions` | OpenAI 兼容聊天接口 |
| `POST /v1/embeddings` | OpenAI 兼容嵌入接口 |
| `GET /v1/models` | OpenAI 格式模型列表（传池 Auth Key 时按白名单过滤） |
| `ALL /v1beta/*` | 原生 Gemini API 透明透传 |
