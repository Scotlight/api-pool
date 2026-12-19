// ==================== 单个池详情 UI 模块 ====================
// 提供单个池的详细管理界面：实时指标、冷却详情与倒计时、PT 零点重置、双协议接入示例、Key 批量管理

import { escapeJsString } from './utils.js';

/**
 * 生成单个池详情页面 HTML
 * @param {string} poolId - 池 ID（从 URL 获取）
 * @returns {string} HTML 字符串
 */
export function generatePoolDetailHTML(poolId) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>池详情 - 多池管理系统</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f4f6fb;
      color: #1f2937;
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 1180px;
      margin: 0 auto;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .top-bar-left, .top-bar-right {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 16px;
      background: #ffffff;
      color: #667eea;
      border: 1px solid #e5e7eb;
      text-decoration: none;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9rem;
      transition: all 0.2s;
      cursor: pointer;
    }
    .back-btn:hover {
      background: #eef2ff;
      border-color: #c7d2fe;
    }
    .stats-dashboard {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 20px;
      color: white;
      box-shadow: 0 10px 24px rgba(102, 126, 234, 0.3);
    }
    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .dashboard-title {
      font-size: 1.35rem;
      font-weight: 700;
    }
    .reset-pill {
      background: rgba(255, 255, 255, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 10px;
      padding: 8px 14px;
      font-size: 0.84rem;
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .reset-pill strong {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.92rem;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .metric-card {
      background: rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 12px;
      padding: 14px;
      text-align: center;
    }
    .metric-label {
      font-size: 0.8rem;
      opacity: 0.9;
      margin-bottom: 6px;
    }
    .metric-value {
      font-size: 1.75rem;
      font-weight: 800;
      font-feature-settings: "tnum";
      line-height: 1.1;
    }
    .metric-unit {
      font-size: 0.72rem;
      opacity: 0.85;
      margin-top: 4px;
    }
    .status-breakdown-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.25);
      align-items: center;
    }
    .sb-chip {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.2);
    }
    .sb-healthy { background: rgba(16, 185, 129, 0.35); }
    .sb-short { background: rgba(245, 158, 11, 0.4); }
    .sb-daily { background: rgba(239, 68, 68, 0.42); }
    .sb-auth { background: rgba(127, 29, 29, 0.55); }
    .sb-disabled { background: rgba(107, 114, 128, 0.45); }

    .card {
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      padding: 22px;
      margin-bottom: 20px;
      box-shadow: 0 2px 8px rgba(17, 24, 39, 0.06);
    }
    .pool-header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .pool-name {
      font-size: 1.65rem;
      font-weight: 800;
      color: #1f2937;
      margin-bottom: 4px;
    }
    .pool-id {
      font-size: 0.84rem;
      color: #6b7280;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .pool-status {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 0.85rem;
      font-weight: 700;
    }
    .status-enabled { background: #d1fae5; color: #065f46; }
    .status-disabled { background: #fee2e2; color: #991b1b; }
    .pool-description {
      color: #4b5563;
      margin-bottom: 14px;
      padding: 10px 12px;
      background: #f9fafb;
      border-radius: 8px;
      font-size: 0.92rem;
    }
    .auth-key-section {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      padding: 14px;
      border-radius: 10px;
      margin-bottom: 16px;
    }
    .auth-key-label {
      font-weight: 700;
      font-size: 0.84rem;
      color: #4b5563;
      margin-bottom: 8px;
    }
    .auth-key-value {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.95rem;
      color: #4338ca;
      padding: 10px 12px;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      word-break: break-all;
      flex-wrap: wrap;
    }
    .actions-bar {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    /* 接入示例卡片 */
    .snippet-tabs {
      display: flex;
      gap: 8px;
      margin: 12px 0;
      flex-wrap: wrap;
    }
    .tab-btn {
      padding: 7px 14px;
      border: 1.5px solid #e5e7eb;
      background: #f9fafb;
      color: #374151;
      border-radius: 8px;
      cursor: pointer;
      font-weight: 600;
      font-size: 0.85rem;
      transition: all 0.15s;
    }
    .tab-btn.active {
      background: #667eea;
      color: #fff;
      border-color: #667eea;
    }
    .snippet-panel { display: none; }
    .snippet-panel.active { display: block; }
    .code-block-wrap {
      position: relative;
      margin-top: 8px;
    }
    .code-block {
      background: #0f172a;
      color: #e2e8f0;
      padding: 14px 16px;
      padding-right: 76px;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.82rem;
      line-height: 1.55;
      overflow-x: auto;
      white-space: pre;
    }
    .code-copy-btn {
      position: absolute;
      top: 10px;
      right: 10px;
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 6px;
      padding: 4px 10px;
      font-size: 0.76rem;
      font-weight: 600;
      cursor: pointer;
    }
    .code-copy-btn:hover { background: rgba(255, 255, 255, 0.24); }
    .snippet-caption {
      font-size: 0.82rem;
      font-weight: 600;
      color: #4b5563;
      margin-top: 12px;
    }

    /* 通用按钮 */
    .btn {
      padding: 9px 16px;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.88rem;
      font-weight: 600;
      transition: all 0.15s;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      white-space: nowrap;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { background: #667eea; color: white; }
    .btn-primary:hover { background: #5568d3; }
    .btn-success { background: #10b981; color: white; }
    .btn-success:hover { background: #059669; }
    .btn-warning { background: #f59e0b; color: white; }
    .btn-warning:hover { background: #d97706; }
    .btn-danger { background: #ef4444; color: white; }
    .btn-danger:hover { background: #dc2626; }
    .btn-secondary { background: #e5e7eb; color: #374151; }
    .btn-secondary:hover { background: #d1d5db; }
    .btn-small { padding: 5px 11px; font-size: 0.78rem; }

    .section-title {
      font-size: 1.25rem;
      font-weight: 800;
      color: #1f2937;
      margin: 24px 0 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    /* 工具栏 */
    .batch-actions-bar {
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 12px 16px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      box-shadow: 0 2px 6px rgba(17, 24, 39, 0.05);
    }
    .toolbar-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Key 卡片 */
    .keys-container {
      display: grid;
      gap: 12px;
    }
    .key-card {
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-left: 4px solid #10b981;
      border-radius: 12px;
      padding: 15px 16px;
      box-shadow: 0 2px 6px rgba(17, 24, 39, 0.05);
      display: flex;
      align-items: flex-start;
      gap: 12px;
      transition: box-shadow 0.15s, border-color 0.15s;
    }
    .key-card:hover { box-shadow: 0 4px 12px rgba(17, 24, 39, 0.09); }
    .key-card.st-healthy { border-left-color: #10b981; }
    .key-card.st-short_cooldown { border-left-color: #f59e0b; background: #fffbeb; }
    .key-card.st-daily_exhausted { border-left-color: #ef4444; background: #fef2f2; }
    .key-card.st-auth_error { border-left-color: #991b1b; background: #fef2f2; }
    .key-card.st-disabled { border-left-color: #9ca3af; background: #f9fafb; opacity: 0.78; }
    .key-card.selected { border-color: #667eea; box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.25); }

    .key-checkbox {
      width: 18px;
      height: 18px;
      margin-top: 3px;
      cursor: pointer;
      accent-color: #667eea;
      flex-shrink: 0;
    }
    .key-info {
      flex: 1;
      min-width: 0;
    }
    .key-top-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .key-name {
      font-weight: 700;
      font-size: 0.92rem;
      color: #1f2937;
    }
    .key-id-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.74rem;
      color: #6b7280;
      background: #f3f4f6;
      padding: 2px 6px;
      border-radius: 5px;
    }
    .key-value {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.9rem;
      color: #374151;
      word-break: break-all;
      margin-bottom: 8px;
    }
    .key-status-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
    }
    .badge-healthy { background: #d1fae5; color: #065f46; }
    .badge-short_cooldown { background: #fef3c7; color: #92400e; }
    .badge-daily_exhausted { background: #fee2e2; color: #b91c1c; }
    .badge-auth_error { background: #fecaca; color: #7f1d1d; }
    .badge-disabled { background: #e5e7eb; color: #374151; }

    .key-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 0.8rem;
      color: #4b5563;
      margin-bottom: 6px;
    }
    .key-stats {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 0.79rem;
      color: #4b5563;
      padding-top: 6px;
      border-top: 1px dashed #e5e7eb;
    }
    .key-stats strong { color: #111827; }
    .cooldown-detail-box {
      margin-top: 8px;
      padding: 8px 10px;
      background: rgba(255, 255, 255, 0.75);
      border: 1px solid rgba(0, 0, 0, 0.08);
      border-radius: 8px;
      font-size: 0.78rem;
      display: grid;
      gap: 4px;
    }
    .cd-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .cd-model {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      color: #b45309;
    }
    .cd-countdown {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #dc2626;
      font-weight: 600;
    }
    .last-error-line {
      margin-top: 6px;
      font-size: 0.76rem;
      color: #b91c1c;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .key-actions {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-shrink: 0;
    }
    @media (max-width: 680px) {
      .key-card { flex-direction: column; }
      .key-actions { flex-direction: row; flex-wrap: wrap; width: 100%; }
    }

    /* 表单 */
    .form-group { margin-bottom: 14px; }
    .form-label {
      display: block;
      margin-bottom: 6px;
      font-weight: 600;
      font-size: 0.88rem;
      color: #374151;
    }
    .form-input {
      width: 100%;
      padding: 10px 12px;
      border: 1.5px solid #d1d5db;
      border-radius: 8px;
      font-size: 13.5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .form-input:focus {
      outline: none;
      border-color: #667eea;
      box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.14);
    }
    .form-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .model-tag {
      background: #eef2ff;
      color: #4338ca;
      border: 1px solid #c7d2fe;
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 600;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .loading {
      text-align: center;
      color: #667eea;
      font-size: 1.1rem;
      font-weight: 600;
      padding: 60px 20px;
    }
    .error {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fecaca;
      padding: 16px;
      border-radius: 10px;
      margin: 20px 0;
    }
    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: #1f2937;
      color: #fff;
      padding: 11px 18px;
      border-radius: 10px;
      font-size: 0.88rem;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
      opacity: 0;
      transform: translateY(10px);
      transition: all 0.25s;
      pointer-events: none;
      z-index: 9999;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    .toast.success { background: #059669; }
    .toast.error { background: #dc2626; }
  </style>
</head>
<body>
  <div class="container">
    <div class="top-bar">
      <div class="top-bar-left">
        <a href="/admin" class="back-btn">← 返回 Dashboard</a>
        <a href="/health" class="back-btn" target="_blank">💓 健康检查</a>
      </div>
      <div class="top-bar-right">
        <button type="button" class="back-btn" id="refreshStatusBtn">🔄 刷新状态</button>
      </div>
    </div>

    <div id="loading" class="loading">⏳ 正在加载池详情...</div>
    <div id="error" class="error" style="display: none;"></div>

    <div id="pool-content" style="display: none;">
      <!-- 实时统计仪表盘 -->
      <div class="stats-dashboard">
        <div class="dashboard-header">
          <div class="dashboard-title">📊 实时监控与冷却状态</div>
          <div class="reset-pill" id="resetInfoPill">
            <span id="resetTimesText">下次 PT 零点重置: 计算中...</span>
            <strong id="resetCountdown">--:--:--</strong>
          </div>
        </div>

        <div class="metrics-grid">
          <div class="metric-card">
            <div class="metric-label">RPM</div>
            <div class="metric-value" id="rpm">0</div>
            <div class="metric-unit">每分钟请求</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">RPD</div>
            <div class="metric-value" id="rpd">0</div>
            <div class="metric-unit">近 24h 请求</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">TPM</div>
            <div class="metric-value" id="tpm">0</div>
            <div class="metric-unit">每分钟令牌</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">TPD</div>
            <div class="metric-value" id="tpd">0</div>
            <div class="metric-unit">近 24h 令牌</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">总令牌数</div>
            <div class="metric-value" id="totalTokens">0</div>
            <div class="metric-unit">累计 Tokens</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">成功率</div>
            <div class="metric-value" id="successRate">100.0%</div>
            <div class="metric-unit" id="reqSummary">0 / 0</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">429 次数</div>
            <div class="metric-value" id="error429Count">0</div>
            <div class="metric-unit">限流 / 配额</div>
          </div>
          <div class="metric-card">
            <div class="metric-label">5xx 次数</div>
            <div class="metric-value" id="error5xxCount">0</div>
            <div class="metric-unit">上游临时故障</div>
          </div>
        </div>

        <div class="status-breakdown-bar" id="statusBreakdownBar">
          <span class="sb-chip sb-healthy" id="sbHealthy">✓ 正常 0</span>
          <span class="sb-chip sb-short" id="sbShort">⏳ 短冷却 0</span>
          <span class="sb-chip sb-daily" id="sbDaily">🌙 今日耗尽 0</span>
          <span class="sb-chip sb-auth" id="sbAuth">⛔ 鉴权错误 0</span>
          <span class="sb-chip sb-disabled" id="sbDisabled">✗ 禁用 0</span>
        </div>
      </div>

      <!-- 池基础信息 -->
      <div class="card">
        <div class="pool-header-row">
          <div>
            <div class="pool-name" id="poolName"></div>
            <div class="pool-id" id="poolId"></div>
          </div>
          <span class="pool-status" id="poolStatus"></span>
        </div>
        <div class="pool-description" id="poolDescription" style="display: none;"></div>

        <div class="auth-key-section">
          <div class="auth-key-label">🔑 Pool Auth Key（调用凭证）</div>
          <div class="auth-key-value">
            <span id="authKey"></span>
            <button type="button" class="btn btn-primary btn-small" id="copyAuthKeyBtn">📋 复制</button>
          </div>
        </div>

        <div class="actions-bar">
          <button type="button" class="btn btn-warning" id="clearPoolCooldownBtn">🔄 一键解除本池冷却</button>
          <button type="button" class="btn btn-success" id="regenAuthKeyBtn">🔑 重新生成 Auth Key</button>
          <button type="button" class="btn btn-danger" id="deletePoolBtn">🗑️ 删除此池</button>
        </div>
      </div>

      <!-- 接入示例卡片 -->
      <div class="card">
        <h3 style="font-size: 1.1rem; margin-bottom: 4px;">🔌 接入示例（OpenAI 兼容 & 原生 Gemini 透传）</h3>
        <p style="font-size: 0.84rem; color: #6b7280;">已自动填入当前域名与本池 Auth Key，可直接复制调用。</p>

        <div class="snippet-tabs">
          <button type="button" class="tab-btn active" data-tab="openai">OpenAI 兼容</button>
          <button type="button" class="tab-btn" data-tab="gemini">原生 Gemini 透传</button>
        </div>

        <div class="snippet-panel active" id="panel-openai">
          <div class="snippet-caption">POST /v1/chat/completions（Authorization: Bearer &lt;authKey&gt;）</div>
          <div class="code-block-wrap">
            <pre class="code-block" id="snippetOpenAI"></pre>
            <button type="button" class="code-copy-btn" data-copy-target="snippetOpenAI">复制</button>
          </div>
        </div>

        <div class="snippet-panel" id="panel-gemini">
          <div class="snippet-caption">非流式 generateContent（x-goog-api-key: &lt;authKey&gt; 或 ?key=&lt;authKey&gt;）</div>
          <div class="code-block-wrap">
            <pre class="code-block" id="snippetGemini"></pre>
            <button type="button" class="code-copy-btn" data-copy-target="snippetGemini">复制</button>
          </div>

          <div class="snippet-caption">流式 streamGenerateContent?alt=sse</div>
          <div class="code-block-wrap">
            <pre class="code-block" id="snippetGeminiStream"></pre>
            <button type="button" class="code-copy-btn" data-copy-target="snippetGeminiStream">复制</button>
          </div>
        </div>
      </div>

      <!-- 允许的模型管理 -->
      <div class="section-title">🤖 允许的模型管理</div>
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
          <div>
            <h3 style="font-size: 1rem; margin-bottom: 4px;">当前允许的模型</h3>
            <p style="font-size: 0.84rem; color: #6b7280;">空列表表示允许所有模型</p>
          </div>
          <button type="button" class="btn btn-primary btn-small" id="toggleModelEditorBtn">✏️ 编辑模型</button>
        </div>

        <div id="currentModelsDisplay">
          <div id="modelsList" style="display: flex; flex-wrap: wrap; gap: 8px;"></div>
        </div>

        <div id="modelEditor" style="display: none;">
          <form id="updateModelsForm">
            <div class="form-group">
              <label class="form-label">勾选允许的模型（不勾选表示允许所有）</label>
              <div id="modelCheckboxes" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; max-height: 360px; overflow-y: auto; padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px;"></div>
            </div>
            <div style="display: flex; gap: 8px;">
              <button type="submit" class="btn btn-primary">💾 保存</button>
              <button type="button" class="btn btn-secondary" id="cancelModelEditBtn">取消</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Gemini API Keys 管理 -->
      <div class="section-title">
        <span>📋 Gemini API Keys 管理</span>
        <div class="toolbar-group">
          <button type="button" class="btn btn-secondary btn-small" id="toggleMaskBtn">👁️ 显示完整 Key</button>
          <button type="button" class="btn btn-warning btn-small" id="toolbarClearCooldownBtn">🔄 一键解除本池冷却</button>
        </div>
      </div>

      <!-- 批量导入卡片 -->
      <div class="card" id="batchImportCard" style="display: none;">
        <h3 style="margin-bottom: 14px; font-size: 1.05rem;">📦 批量导入 API Keys</h3>
        <form id="batchImportForm">
          <div class="form-group">
            <label class="form-label">Gemini API Keys（每行一个）</label>
            <textarea id="batchKeysInput" class="form-input" placeholder="AIzaSyABC123...&#10;AIzaSyDEF456..." style="min-height: 140px;" required></textarea>
            <div style="font-size: 0.78rem; color: #6b7280; margin-top: 4px;">
              自动去空行与首尾空格；允许长度 ≥ 20 的字母、数字、连字符 (-) 和下划线 (_)。
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">默认权重</label>
              <input type="number" id="batchKeyWeight" class="form-input" value="1" min="1" max="100">
            </div>
            <div class="form-group">
              <label class="form-label">默认启用状态</label>
              <label style="display: flex; align-items: center; gap: 8px; padding-top: 8px; cursor: pointer;">
                <input type="checkbox" id="batchKeyEnabled" checked style="width: 17px; height: 17px;">
                <span>启用</span>
              </label>
            </div>
          </div>
          <div style="display: flex; gap: 10px;">
            <button type="submit" class="btn btn-success">批量导入</button>
            <button type="button" class="btn btn-secondary" id="cancelBatchImportBtn">取消</button>
          </div>
        </form>
      </div>

      <!-- 单个添加卡片 -->
      <div class="card" id="singleAddCard">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
          <h3 style="font-size: 1.05rem;">➕ 添加新的 API Key</h3>
          <button type="button" class="btn btn-primary btn-small" id="openBatchImportBtn">📦 批量导入</button>
        </div>
        <form id="addKeyForm">
          <div class="form-row">
            <div class="form-group" style="grid-column: span 2;">
              <label class="form-label">Gemini API Key</label>
              <input type="text" id="newKeyValue" class="form-input" placeholder="AIzaSy..." required>
            </div>
            <div class="form-group">
              <label class="form-label">名称（可选）</label>
              <input type="text" id="newKeyName" class="form-input" placeholder="例如：备用 Key 1">
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">权重 (Weight)</label>
              <input type="number" id="newKeyWeight" class="form-input" value="1" min="1" max="100">
            </div>
            <div class="form-group">
              <label class="form-label">启用状态</label>
              <label style="display: flex; align-items: center; gap: 8px; padding-top: 8px; cursor: pointer;">
                <input type="checkbox" id="newKeyEnabled" checked style="width: 17px; height: 17px;">
                <span>启用</span>
              </label>
            </div>
          </div>
          <button type="submit" class="btn btn-success">添加 Key</button>
        </form>
      </div>

      <!-- 批量操作工具栏 -->
      <div class="batch-actions-bar" id="batchActionsBar" style="display: none;">
        <div class="toolbar-group">
          <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input type="checkbox" id="selectAll" style="width: 17px; height: 17px;">
            <span style="font-weight: 600; font-size: 0.9rem;">全选</span>
          </label>
          <span id="selectedCount" style="color: #6b7280; font-size: 0.88rem;">已选择 0 个</span>
        </div>
        <div class="toolbar-group">
          <button type="button" class="btn btn-primary btn-small" id="batchCopyBtn">📋 批量复制</button>
          <button type="button" class="btn btn-warning btn-small" id="batchToggleBtn">批量禁用</button>
          <button type="button" class="btn btn-danger btn-small" id="batchDeleteBtn">批量删除</button>
          <button type="button" class="btn btn-danger btn-small" id="deleteDisabledBtn" style="background: #b91c1c;">🗑️ 删除已禁用</button>
        </div>
      </div>

      <div class="keys-container" id="keysContainer"></div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const POOL_ID = '${escapeJsString(poolId)}';
    const KEY_PATTERN = /^[a-zA-Z0-9\\-_]{20,}$/;
    let poolData = null;
    let availableModels = [];
    let showFullKeys = false;
    let countdownTimer = null;

    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function maskKey(key) {
      if (!key || key.length < 12) return '***';
      return key.substring(0, 8) + '...' + key.substring(key.length - 4);
    }

    function formatNumber(n) {
      return Number(n || 0).toLocaleString();
    }

    function formatRelativeTime(timestamp) {
      if (!timestamp) return '从未';
      const diff = Date.now() - Number(timestamp);
      if (diff < 60000) return Math.max(0, Math.floor(diff / 1000)) + '秒前';
      if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
      if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
      return Math.floor(diff / 86400000) + '天前';
    }

    function formatCountdown(ms) {
      if (!ms || ms <= 0) return '已到期';
      const totalSec = Math.floor(ms / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => String(n).padStart(2, '0');
      if (h > 0) return pad(h) + ':' + pad(m) + ':' + pad(s);
      return pad(m) + ':' + pad(s);
    }

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2800);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast('✓ 已复制 ' + (label || '内容'), 'success');
        }).catch(() => fallbackCopy(text, label));
      } else {
        fallbackCopy(text, label);
      }
    }

    function fallbackCopy(text, label) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('✓ 已复制 ' + (label || '内容'), 'success');
      } catch (e) {
        showToast('✗ 复制失败，请手动复制', 'error');
      }
      document.body.removeChild(ta);
    }

    function stripForUpdate(keys) {
      return keys.map((k) => ({
        id: k.id,
        key: k.key,
        name: k.name,
        enabled: Boolean(k.enabled),
        weight: Math.max(1, Math.min(100, Number(k.weight || 1) || 1)),
      }));
    }

    function getStatusMeta(status) {
      switch (status) {
        case 'short_cooldown':
          return { text: '⏳ 短冷却', badgeClass: 'badge-short_cooldown' };
        case 'daily_exhausted':
          return { text: '🌙 今日耗尽 (PT 零点恢复)', badgeClass: 'badge-daily_exhausted' };
        case 'auth_error':
          return { text: '⛔ 鉴权错误', badgeClass: 'badge-auth_error' };
        case 'disabled':
          return { text: '✗ 已手动禁用', badgeClass: 'badge-disabled' };
        default:
          return { text: '✓ 正常', badgeClass: 'badge-healthy' };
      }
    }

    function getReasonLabel(reason) {
      switch (reason) {
        case 'daily_quota': return '每日配额';
        case 'rate_limit_rpm': return 'RPM限流';
        case 'server_error': return '5xx故障';
        case 'auth_error': return '鉴权错误';
        case 'network_error': return '网络错误';
        default: return reason || '冷却中';
      }
    }

    function computeStatusCounts() {
      const cs = poolData.cooldownSummary || {};
      const keys = poolData.geminiKeys || [];
      const counted = { healthy: 0, short_cooldown: 0, daily_exhausted: 0, auth_error: 0, disabled: 0 };
      keys.forEach((k) => {
        const st = k.status || (k.enabled ? 'healthy' : 'disabled');
        if (Object.prototype.hasOwnProperty.call(counted, st)) counted[st]++;
        else counted.healthy++;
      });
      return {
        healthy: cs.healthy ?? counted.healthy,
        short_cooldown: cs.shortCooldown ?? cs.short_cooldown ?? counted.short_cooldown,
        daily_exhausted: cs.dailyExhausted ?? cs.daily_exhausted ?? counted.daily_exhausted,
        auth_error: cs.authError ?? cs.auth_error ?? counted.auth_error,
        disabled: cs.disabled ?? counted.disabled,
      };
    }

    async function loadAvailableModels() {
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/models');
        const data = await res.json();
        if (data.success && Array.isArray(data.models)) {
          availableModels = data.models;
        }
      } catch (err) {
        console.error('加载模型列表失败:', err);
      }
    }

    async function loadPoolDetail() {
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID));
        const data = await res.json();
        if (!res.ok || !data.success || !data.pool) {
          showError('加载池详情失败: ' + (data.message || res.status));
          return;
        }
        poolData = data.pool;
        renderPoolDetail();
        await loadAvailableModels();
        renderModelsDisplay();
        document.getElementById('loading').style.display = 'none';
        document.getElementById('error').style.display = 'none';
        document.getElementById('pool-content').style.display = 'block';
        startCountdowns();
      } catch (err) {
        showError('加载池详情失败: ' + err.message);
      }
    }

    function renderPoolDetail() {
      document.getElementById('poolName').textContent = poolData.name || '未命名池';
      document.getElementById('poolId').textContent = poolData.id || poolData.poolId || POOL_ID;

      const statusEl = document.getElementById('poolStatus');
      statusEl.textContent = poolData.enabled ? '✓ 已启用' : '✗ 已禁用';
      statusEl.className = 'pool-status ' + (poolData.enabled ? 'status-enabled' : 'status-disabled');

      const descEl = document.getElementById('poolDescription');
      if (poolData.description) {
        descEl.textContent = poolData.description;
        descEl.style.display = 'block';
      } else {
        descEl.style.display = 'none';
      }

      document.getElementById('authKey').textContent = poolData.authKey || '';

      updateStatsDisplay();
      renderSnippets();
      renderKeys();
    }

    function updateStatsDisplay() {
      const m = poolData.metrics || {};
      const rpm = Number(m.rpm || 0);
      const rpd = Number(m.rpd || 0);
      const tpm = Number(m.tpm || 0);
      const tpd = Number(m.tpd || 0);
      const totalTokens = Number(m.totalTokens || 0);
      const totalReq = Number(m.totalRequests || 0);
      const okReq = Number(m.successRequests || 0);
      const successRate = totalReq > 0 ? ((okReq / totalReq) * 100).toFixed(1) + '%' : '100.0%';

      document.getElementById('rpm').textContent = formatNumber(rpm);
      document.getElementById('rpd').textContent = formatNumber(rpd);
      document.getElementById('tpm').textContent = formatNumber(tpm);
      document.getElementById('tpd').textContent = formatNumber(tpd);
      document.getElementById('totalTokens').textContent = formatNumber(totalTokens);
      document.getElementById('successRate').textContent = successRate;
      document.getElementById('reqSummary').textContent = formatNumber(okReq) + ' / ' + formatNumber(totalReq);
      document.getElementById('error429Count').textContent = formatNumber(m.error429Count || 0);
      document.getElementById('error5xxCount').textContent = formatNumber(m.error5xxCount || 0);

      const sc = computeStatusCounts();
      document.getElementById('sbHealthy').textContent = '✓ 正常 ' + sc.healthy;
      document.getElementById('sbShort').textContent = '⏳ 短冷却 ' + sc.short_cooldown;
      document.getElementById('sbDaily').textContent = '🌙 今日耗尽 ' + sc.daily_exhausted;
      document.getElementById('sbAuth').textContent = '⛔ 鉴权错误 ' + sc.auth_error;
      document.getElementById('sbDisabled').textContent = '✗ 禁用 ' + sc.disabled;

      const reset = poolData.nextPacificReset || {};
      const timesText = [];
      if (reset.beijing) timesText.push('北京 ' + reset.beijing);
      if (reset.pacific) timesText.push('PT ' + reset.pacific);
      document.getElementById('resetTimesText').textContent =
        timesText.length > 0 ? ('下次重置: ' + timesText.join(' | ')) : '下次 PT 零点重置';
    }

    function renderSnippets() {
      const origin = window.location.origin;
      const authKey = poolData.authKey || '<AUTH_KEY>';

      document.getElementById('snippetOpenAI').textContent =
        'curl "' + origin + '/v1/chat/completions" \\\\\\n' +
        '  -H "Content-Type: application/json" \\\\\\n' +
        '  -H "Authorization: Bearer ' + authKey + '" \\\\\\n' +
        '  -d \\'{\\n' +
        '    "model": "gemini-2.5-flash",\\n' +
        '    "messages": [{"role": "user", "content": "Hello"}]\\n' +
        '  }\\'';

      document.getElementById('snippetGemini').textContent =
        'curl "' + origin + '/v1beta/models/gemini-2.5-flash:generateContent" \\\\\\n' +
        '  -H "Content-Type: application/json" \\\\\\n' +
        '  -H "x-goog-api-key: ' + authKey + '" \\\\\\n' +
        '  -d \\'{\\n' +
        '    "contents": [{"parts": [{"text": "Hello"}]}]\\n' +
        '  }\\'';

      document.getElementById('snippetGeminiStream').textContent =
        'curl -N "' + origin + '/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=' + authKey + '" \\\\\\n' +
        '  -H "Content-Type: application/json" \\\\\\n' +
        '  -d \\'{\\n' +
        '    "contents": [{"parts": [{"text": "Hello"}]}]\\n' +
        '  }\\'';
    }

    function renderKeys() {
      const container = document.getElementById('keysContainer');
      const keys = poolData.geminiKeys || [];

      if (keys.length === 0) {
        container.innerHTML = '<div class="card" style="text-align: center; color: #6b7280;">还没有添加任何 API Key</div>';
        document.getElementById('batchActionsBar').style.display = 'none';
        return;
      }

      container.innerHTML = keys.map((keyObj, index) => {
        const status = keyObj.status || (keyObj.enabled ? 'healthy' : 'disabled');
        const meta = getStatusMeta(status);
        const displayKey = showFullKeys ? keyObj.key : maskKey(keyObj.key);
        const activeCooldowns = Array.isArray(keyObj.activeCooldowns) ? keyObj.activeCooldowns : [];
        const hasCooldown = activeCooldowns.length > 0;
        const st = keyObj.stats || {};
        const lastError = st.lastError || (activeCooldowns[0] && activeCooldowns[0].last_error) || '';
        const cooldownUntil = keyObj.cooldownUntil || 0;

        const badgeExtra = (status === 'short_cooldown' || status === 'daily_exhausted') && cooldownUntil > Date.now()
          ? ' <span class="js-cd-timer" data-until="' + Number(cooldownUntil) + '">(' + formatCountdown(cooldownUntil - Date.now()) + ')</span>'
          : '';

        const cooldownRowsHtml = hasCooldown
          ? '<div class="cooldown-detail-box">' + activeCooldowns.map((cd) => {
              const until = Number(cd.cooldown_until || 0);
              return '<div class="cd-row">' +
                '<span class="cd-model">' + escapeHtml(cd.model || '全部模型') + '</span>' +
                '<span>' + escapeHtml(getReasonLabel(cd.reason)) + (cd.status_code ? ' (' + escapeHtml(cd.status_code) + ')' : '') + '</span>' +
                '<span class="cd-countdown js-cd-timer" data-until="' + until + '">' + formatCountdown(until - Date.now()) + '</span>' +
                (cd.consecutive_errors ? '<span style="color:#6b7280;">连续 ' + Number(cd.consecutive_errors) + ' 次</span>' : '') +
                (cd.last_error ? '<span style="color:#b91c1c;" title="' + escapeHtml(cd.last_error) + '">' + escapeHtml(String(cd.last_error).slice(0, 80)) + '</span>' : '') +
              '</div>';
            }).join('') + '</div>'
          : '';

        const lastErrorHtml = lastError
          ? '<div class="last-error-line" title="' + escapeHtml(lastError) + '">最近错误: ' + escapeHtml(lastError) + '</div>'
          : '';

        return (
          '<div class="key-card st-' + escapeHtml(status) + '" id="key-card-' + index + '">' +
            '<input type="checkbox" class="key-checkbox" data-index="' + index + '">' +
            '<div class="key-info">' +
              '<div class="key-top-row">' +
                '<span class="key-name">' + escapeHtml(keyObj.name || ('Key ' + (index + 1))) + '</span>' +
                (keyObj.id ? '<span class="key-id-tag">' + escapeHtml(keyObj.id) + '</span>' : '') +
                '<span class="key-status-badge ' + meta.badgeClass + '">' + meta.text + badgeExtra + '</span>' +
              '</div>' +
              '<div class="key-value">' + escapeHtml(displayKey) + '</div>' +
              '<div class="key-meta">' +
                '<span>权重: <strong>' + Number(keyObj.weight || 1) + '</strong></span>' +
                '<span>开关: <strong>' + (keyObj.enabled ? '启用' : '手动禁用') + '</strong></span>' +
                (st.lastStatusCode ? '<span>末次状态码: <strong>' + escapeHtml(st.lastStatusCode) + '</strong></span>' : '') +
              '</div>' +
              '<div class="key-stats">' +
                '<span>📊 调用: <strong>' + formatNumber(st.totalRequests ?? keyObj.totalRequests ?? 0) + '</strong></span>' +
                '<span style="color:#059669;">✓ 成功: <strong>' + formatNumber(st.successRequests ?? keyObj.successfulRequests ?? 0) + '</strong></span>' +
                '<span style="color:#dc2626;">✗ 失败: <strong>' + formatNumber(st.failedRequests ?? keyObj.failedRequests ?? 0) + '</strong></span>' +
                '<span style="color:#d97706;">429: <strong>' + formatNumber(st.error429Count || 0) + '</strong></span>' +
                '<span style="color:#b91c1c;">5xx: <strong>' + formatNumber(st.error5xxCount || 0) + '</strong></span>' +
                '<span>Tokens: <strong>' + formatNumber(st.totalTokens || 0) + '</strong></span>' +
                '<span>最后使用: <strong>' + escapeHtml(formatRelativeTime(st.lastUsedAt ?? keyObj.lastUsedAt)) + '</strong></span>' +
              '</div>' +
              cooldownRowsHtml +
              lastErrorHtml +
            '</div>' +
            '<div class="key-actions">' +
              '<button type="button" class="btn btn-secondary btn-small js-copy-key" data-index="' + index + '">📋 复制</button>' +
              (hasCooldown ? '<button type="button" class="btn btn-warning btn-small js-clear-key-cd" data-key-id="' + escapeHtml(keyObj.id || '') + '">🔓 解除冷却</button>' : '') +
              '<button type="button" class="btn btn-primary btn-small js-toggle-key" data-index="' + index + '">' + (keyObj.enabled ? '禁用' : '启用') + '</button>' +
              '<button type="button" class="btn btn-danger btn-small js-delete-key" data-index="' + index + '">删除</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      document.getElementById('batchActionsBar').style.display = 'flex';
      bindKeyCardEvents();
      updateSelection();
    }

    function bindKeyCardEvents() {
      document.querySelectorAll('.key-checkbox').forEach((cb) => {
        cb.addEventListener('change', updateSelection);
      });
      document.querySelectorAll('.js-copy-key').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-index'));
          const k = poolData.geminiKeys[idx];
          if (k) copyText(k.key, k.name || ('Key ' + (idx + 1)));
        });
      });
      document.querySelectorAll('.js-clear-key-cd').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const keyId = btn.getAttribute('data-key-id');
          if (!keyId) return;
          btn.disabled = true;
          try {
            const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/cooldowns/clear', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ keyId })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
              showToast('✓ ' + (data.message || '冷却已解除'), 'success');
              loadPoolDetail();
            } else {
              showToast('✗ 解除失败: ' + (data.message || res.status), 'error');
              btn.disabled = false;
            }
          } catch (err) {
            showToast('✗ 解除失败: ' + err.message, 'error');
            btn.disabled = false;
          }
        });
      });
      document.querySelectorAll('.js-toggle-key').forEach((btn) => {
        btn.addEventListener('click', () => toggleKeyStatus(Number(btn.getAttribute('data-index'))));
      });
      document.querySelectorAll('.js-delete-key').forEach((btn) => {
        btn.addEventListener('click', () => deleteKey(Number(btn.getAttribute('data-index'))));
      });
    }

    function updateAllCountdowns() {
      const now = Date.now();
      const resetEpoch = Number(poolData?.nextPacificReset?.epochMs || 0);
      const resetEl = document.getElementById('resetCountdown');
      if (resetEl && resetEpoch > 0) {
        const diff = resetEpoch - now;
        resetEl.textContent = diff > 0 ? formatCountdown(diff) : '已重置，刷新查看';
      }
      document.querySelectorAll('.js-cd-timer').forEach((el) => {
        const until = Number(el.getAttribute('data-until') || 0);
        if (until > 0) {
          const diff = until - now;
          const text = diff > 0 ? formatCountdown(diff) : '已到期';
          el.textContent = el.parentElement && el.parentElement.classList.contains('key-status-badge')
            ? '(' + text + ')'
            : text;
        }
      });
    }

    function startCountdowns() {
      updateAllCountdowns();
      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = setInterval(updateAllCountdowns, 1000);
    }

    function renderModelsDisplay() {
      const modelsList = document.getElementById('modelsList');
      const allowedModels = poolData.allowedModels || [];
      if (allowedModels.length === 0) {
        modelsList.innerHTML = '<span style="color: #059669; font-weight: 700;">✓ 允许所有模型</span>';
      } else {
        modelsList.innerHTML = allowedModels.map((model) =>
          '<span class="model-tag">' + escapeHtml(model) + '</span>'
        ).join('');
      }
    }

    function renderModelCheckboxes() {
      const container = document.getElementById('modelCheckboxes');
      const allowedModels = poolData.allowedModels || [];
      if (availableModels.length === 0) {
        container.innerHTML = '<div style="padding: 12px; color: #6b7280;">暂无可用模型列表</div>';
        return;
      }
      container.innerHTML = availableModels.map((model) => {
        const checked = allowedModels.includes(model) ? 'checked' : '';
        return (
          '<label style="display:flex;align-items:center;gap:8px;padding:8px;background:#fff;border:1px solid #e5e7eb;border-radius:8px;cursor:pointer;">' +
            '<input type="checkbox" name="models" value="' + escapeHtml(model) + '" ' + checked + ' style="width:16px;height:16px;">' +
            '<span style="font-size:0.84rem;font-family:ui-monospace,monospace;">' + escapeHtml(model) + '</span>' +
          '</label>'
        );
      }).join('');
    }

    function toggleModelEditor() {
      const editor = document.getElementById('modelEditor');
      const display = document.getElementById('currentModelsDisplay');
      const btn = document.getElementById('toggleModelEditorBtn');
      if (editor.style.display === 'none') {
        renderModelCheckboxes();
        editor.style.display = 'block';
        display.style.display = 'none';
        btn.textContent = '❌ 取消编辑';
      } else {
        cancelModelEdit();
      }
    }

    function cancelModelEdit() {
      document.getElementById('modelEditor').style.display = 'none';
      document.getElementById('currentModelsDisplay').style.display = 'block';
      document.getElementById('toggleModelEditorBtn').textContent = '✏️ 编辑模型';
    }

    async function saveKeysToPool(updatedKeys, endpoint) {
      const url = endpoint === 'keys'
        ? '/api/pools/' + encodeURIComponent(POOL_ID) + '/keys'
        : '/api/pools/' + encodeURIComponent(POOL_ID);
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geminiKeys: updatedKeys })
      });
      return { res, data: await res.json().catch(() => ({})) };
    }

    async function toggleKeyStatus(index) {
      const updated = stripForUpdate(poolData.geminiKeys);
      updated[index].enabled = !updated[index].enabled;
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('✓ Key 状态已更新', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 更新失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 更新失败: ' + err.message, 'error');
      }
    }

    async function deleteKey(index) {
      if (poolData.geminiKeys.length <= 1) {
        alert('无法删除最后一个 API Key！池至少需要保留一个 Key。');
        return;
      }
      const target = poolData.geminiKeys[index];
      if (!confirm('确定要删除 "' + (target.name || ('Key ' + (index + 1))) + '" (' + maskKey(target.key) + ') 吗？')) {
        return;
      }
      const updated = stripForUpdate(poolData.geminiKeys.filter((_, i) => i !== index));
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('✓ API Key 已删除', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 删除失败: ' + err.message, 'error');
      }
    }

    function updateSelection() {
      const checkboxes = Array.from(document.querySelectorAll('.key-checkbox'));
      const selected = checkboxes.filter((cb) => cb.checked);
      const total = checkboxes.length;

      document.getElementById('selectedCount').textContent = '已选择 ' + selected.length + ' 个';
      const selectAll = document.getElementById('selectAll');
      if (selectAll) {
        selectAll.checked = selected.length === total && total > 0;
        selectAll.indeterminate = selected.length > 0 && selected.length < total;
      }

      checkboxes.forEach((cb) => {
        const card = document.getElementById('key-card-' + cb.getAttribute('data-index'));
        if (card) card.classList.toggle('selected', cb.checked);
      });

      if (selected.length > 0) {
        const enabledCount = selected.filter((cb) => poolData.geminiKeys[Number(cb.getAttribute('data-index'))]?.enabled).length;
        const disabledCount = selected.length - enabledCount;
        const btn = document.getElementById('batchToggleBtn');
        btn.textContent = enabledCount >= disabledCount ? '批量禁用' : '批量启用';
      }
    }

    async function clearAllPoolCooldowns() {
      if (!confirm('确定要一键解除本池所有 Key 的冷却记录吗？')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/cooldowns/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast('✓ ' + (data.message || '冷却已解除'), 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 解除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 解除失败: ' + err.message, 'error');
      }
    }

    function showError(message) {
      document.getElementById('loading').style.display = 'none';
      const errorDiv = document.getElementById('error');
      errorDiv.textContent = message;
      errorDiv.style.display = 'block';
    }

    // 绑定静态事件
    document.getElementById('refreshStatusBtn').addEventListener('click', () => {
      showToast('正在刷新状态...', 'success');
      loadPoolDetail();
    });

    document.getElementById('copyAuthKeyBtn').addEventListener('click', () => {
      copyText(document.getElementById('authKey').textContent, 'Auth Key');
    });

    document.getElementById('clearPoolCooldownBtn').addEventListener('click', clearAllPoolCooldowns);
    document.getElementById('toolbarClearCooldownBtn').addEventListener('click', clearAllPoolCooldowns);

    document.getElementById('regenAuthKeyBtn').addEventListener('click', async () => {
      if (!confirm('确定要重新生成 Auth Key 吗？\\n\\n旧的 Auth Key 将立即失效！')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/regenerate-auth', { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success && data.pool) {
          showToast('✓ Auth Key 已重新生成', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 重新生成失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 重新生成失败: ' + err.message, 'error');
      }
    });

    document.getElementById('deletePoolBtn').addEventListener('click', async () => {
      if (!confirm('确定要删除池 "' + (poolData?.name || POOL_ID) + '" 吗？\\n\\n此操作将：\\n1. 删除池配置\\n2. 使 Auth Key 失效\\n3. 无法撤销！')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID), { method: 'DELETE' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast('✓ 池已删除', 'success');
          setTimeout(() => { window.location.href = '/admin'; }, 400);
        } else {
          showToast('✗ 删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 删除失败: ' + err.message, 'error');
      }
    });

    // 切换显示/隐藏完整 Key
    document.getElementById('toggleMaskBtn').addEventListener('click', () => {
      showFullKeys = !showFullKeys;
      document.getElementById('toggleMaskBtn').textContent = showFullKeys ? '🙈 隐藏完整 Key' : '👁️ 显示完整 Key';
      renderKeys();
    });

    // 接入示例 tabs 与复制按钮
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.snippet-panel').forEach((p) => {
          p.classList.toggle('active', p.id === 'panel-' + tab);
        });
      });
    });

    document.querySelectorAll('.code-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-copy-target');
        const el = document.getElementById(targetId);
        if (el) copyText(el.textContent, '示例命令');
      });
    });

    // 模型管理
    document.getElementById('toggleModelEditorBtn').addEventListener('click', toggleModelEditor);
    document.getElementById('cancelModelEditBtn').addEventListener('click', cancelModelEdit);
    document.getElementById('updateModelsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const selectedModels = Array.from(document.querySelectorAll('input[name="models"]:checked')).map((cb) => cb.value);
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ allowedModels: selectedModels })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          poolData.allowedModels = selectedModels;
          renderModelsDisplay();
          cancelModelEdit();
          showToast('✓ 模型列表已更新', 'success');
        } else {
          showToast('✗ 更新失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 更新失败: ' + err.message, 'error');
      }
    });

    // 单个添加 / 批量导入切换
    document.getElementById('openBatchImportBtn').addEventListener('click', () => {
      document.getElementById('batchImportCard').style.display = 'block';
      document.getElementById('singleAddCard').style.display = 'none';
    });
    document.getElementById('cancelBatchImportBtn').addEventListener('click', () => {
      document.getElementById('batchImportCard').style.display = 'none';
      document.getElementById('singleAddCard').style.display = 'block';
      document.getElementById('batchImportForm').reset();
      document.getElementById('batchKeyWeight').value = '1';
      document.getElementById('batchKeyEnabled').checked = true;
    });

    document.getElementById('addKeyForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const keyStr = document.getElementById('newKeyValue').value.trim();
      const keyName = document.getElementById('newKeyName').value.trim();
      const weight = parseInt(document.getElementById('newKeyWeight').value, 10) || 1;
      const enabled = document.getElementById('newKeyEnabled').checked;

      if (!KEY_PATTERN.test(keyStr)) {
        alert('无效的 API Key 格式！\\n\\nKey 需至少 20 位，且仅包含字母、数字、连字符 (-) 和下划线 (_)。');
        return;
      }

      const nextKeys = stripForUpdate(poolData.geminiKeys);
      nextKeys.push({
        key: keyStr,
        name: keyName || undefined,
        weight,
        enabled,
      });

      try {
        const { res, data } = await saveKeysToPool(nextKeys, 'pool');
        if (res.ok && data.success) {
          showToast('✓ API Key 添加成功', 'success');
          document.getElementById('addKeyForm').reset();
          document.getElementById('newKeyWeight').value = '1';
          document.getElementById('newKeyEnabled').checked = true;
          loadPoolDetail();
        } else {
          showToast('✗ 添加失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 添加失败: ' + err.message, 'error');
      }
    });

    document.getElementById('batchImportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const keysText = document.getElementById('batchKeysInput').value.trim();
      const defaultWeight = parseInt(document.getElementById('batchKeyWeight').value, 10) || 1;
      const defaultEnabled = document.getElementById('batchKeyEnabled').checked;

      const keyLines = keysText.split('\\n').map((l) => l.trim()).filter(Boolean);
      if (keyLines.length === 0) {
        alert('请至少输入一个 API Key！');
        return;
      }

      const invalidKeys = keyLines.filter((k) => !KEY_PATTERN.test(k));
      if (invalidKeys.length > 0) {
        alert('发现 ' + invalidKeys.length + ' 个格式无效的 Key！\\n\\nKey 需至少 20 位，且仅包含字母、数字、连字符 (-) 和下划线 (_)。\\n\\n第一个无效 Key: ' + invalidKeys[0]);
        return;
      }

      if (!confirm('即将批量导入 ' + keyLines.length + ' 个 API Key。\\n\\n确定继续？')) return;

      const nextKeys = stripForUpdate(poolData.geminiKeys).concat(
        keyLines.map((k) => ({ key: k, weight: defaultWeight, enabled: defaultEnabled }))
      );

      try {
        const { res, data } = await saveKeysToPool(nextKeys, 'pool');
        if (res.ok && data.success) {
          showToast('✓ 成功导入 ' + keyLines.length + ' 个 Key', 'success');
          document.getElementById('cancelBatchImportBtn').click();
          loadPoolDetail();
        } else {
          showToast('✗ 批量导入失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 批量导入失败: ' + err.message, 'error');
      }
    });

    // 全选与批量操作
    document.getElementById('selectAll').addEventListener('change', (e) => {
      const checked = e.target.checked;
      document.querySelectorAll('.key-checkbox').forEach((cb) => { cb.checked = checked; });
      updateSelection();
    });

    document.getElementById('batchCopyBtn').addEventListener('click', () => {
      const selected = Array.from(document.querySelectorAll('.key-checkbox:checked'));
      if (selected.length === 0) {
        showToast('请先选择要复制的 Keys', 'error');
        return;
      }
      const text = selected.map((cb) => poolData.geminiKeys[Number(cb.getAttribute('data-index'))].key).join('\\n');
      copyText(text, selected.length + ' 个 API Keys');
    });

    document.getElementById('batchToggleBtn').addEventListener('click', async () => {
      const selected = Array.from(document.querySelectorAll('.key-checkbox:checked'));
      if (selected.length === 0) {
        showToast('请先选择要操作的 Keys', 'error');
        return;
      }
      const idxSet = new Set(selected.map((cb) => Number(cb.getAttribute('data-index'))));
      const enabledCount = [...idxSet].filter((i) => poolData.geminiKeys[i]?.enabled).length;
      const toDisable = enabledCount >= idxSet.size / 2;

      if (!confirm('确定要批量' + (toDisable ? '禁用' : '启用') + ' ' + idxSet.size + ' 个 API Keys 吗？')) return;

      const updated = stripForUpdate(poolData.geminiKeys).map((k, i) =>
        idxSet.has(i) ? { ...k, enabled: !toDisable } : k
      );
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('✓ 已批量' + (toDisable ? '禁用' : '启用') + ' ' + idxSet.size + ' 个 Key', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 批量操作失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 批量操作失败: ' + err.message, 'error');
      }
    });

    document.getElementById('batchDeleteBtn').addEventListener('click', async () => {
      const selected = Array.from(document.querySelectorAll('.key-checkbox:checked'));
      if (selected.length === 0) {
        showToast('请先选择要删除的 Keys', 'error');
        return;
      }
      const idxSet = new Set(selected.map((cb) => Number(cb.getAttribute('data-index'))));
      if (idxSet.size >= poolData.geminiKeys.length) {
        alert('无法删除所有 API Keys！池至少需要保留一个 Key。');
        return;
      }
      if (!confirm('确定要批量删除 ' + idxSet.size + ' 个 API Keys 吗？\\n\\n此操作不可撤销！')) return;

      const updated = stripForUpdate(poolData.geminiKeys.filter((_, i) => !idxSet.has(i)));
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('✓ 已删除 ' + idxSet.size + ' 个 Key', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 批量删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 批量删除失败: ' + err.message, 'error');
      }
    });

    document.getElementById('deleteDisabledBtn').addEventListener('click', async () => {
      const disabledKeys = poolData.geminiKeys.filter((k) => !k.enabled);
      if (disabledKeys.length === 0) {
        showToast('没有已禁用的 Key', 'success');
        return;
      }
      const enabledKeys = poolData.geminiKeys.filter((k) => k.enabled);
      if (enabledKeys.length === 0) {
        alert('无法删除所有 API Keys！池至少需要保留一个 Key。');
        return;
      }
      if (!confirm('确定要删除所有 ' + disabledKeys.length + ' 个已禁用的 Key 吗？\\n\\n此操作不可撤销！')) return;

      try {
        const { res, data } = await saveKeysToPool(stripForUpdate(enabledKeys), 'keys');
        if (res.ok && data.success) {
          showToast('✓ 已删除 ' + disabledKeys.length + ' 个已禁用的 Key', 'success');
          loadPoolDetail();
        } else {
          showToast('✗ 删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('✗ 删除失败: ' + err.message, 'error');
      }
    });

    loadPoolDetail();
  </script>
</body>
</html>`;
}
