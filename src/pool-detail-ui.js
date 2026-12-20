// ==================== 单个池详情 UI ====================
// Precision Console 风格：高密度 Key 状态表、状态筛选标签、实时倒计时、双协议接入示例

import { escapeJsString } from './utils.js';
import {
  BRAND_MARK_SVG,
  ICONS,
  THEME_INIT_SCRIPT,
  FAVICON_LINKS_HTML,
  BASE_CSS,
  THEME_TOGGLE_JS,
} from './ui-theme.js';

export function generatePoolDetailHTML(poolId) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>池详情 · Gemini Pool</title>
  ${FAVICON_LINKS_HTML}
  ${THEME_INIT_SCRIPT}
  <style>
    ${BASE_CSS}

    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .title-line {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
    }
    .pool-state {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
    }
    .pool-sub-meta {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 6px;
      font-size: 13px;
      color: var(--ink-muted);
    }
    .reset-inline {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .reset-timer {
      color: var(--ink);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      background: var(--surface-strong);
      border: 1px solid var(--glass-border);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5), 0 0 0 1px var(--glass-border-outer);
      padding: 2px 9px;
      border-radius: 7px;
    }
    .head-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* 指标条 */
    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      margin-bottom: 16px;
      overflow: hidden;
    }
    .metric-cell {
      padding: 14px 14px;
      border-right: 1px solid var(--border);
      min-width: 0;
    }
    .metric-cell:last-child { border-right: none; }
    .metric-name {
      font-size: 13px;
      color: var(--ink-muted);
      margin-bottom: 4px;
      white-space: nowrap;
    }
    .metric-num {
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink);
      line-height: 1.2;
    }
    .metric-num.warn { color: var(--warn); }
    .metric-num.danger { color: var(--danger); }

    /* 健康比例条行 */
    .health-strip {
      padding: 14px 18px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    .health-bar-wrap { flex: 1; min-width: 200px; }
    .health-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 13px;
      color: var(--ink-secondary);
    }
    .lg-item { display: inline-flex; align-items: center; gap: 6px; }
    .lg-item strong { color: var(--ink); font-weight: 600; }

    /* 双栏设置 + 接入示例 */
    .overview-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
      gap: 16px;
      margin-bottom: 24px;
    }
    .card-pad { padding: 18px 20px; }
    .card-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    .card-title {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .auth-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      margin-bottom: 12px;
    }
    .auth-row code {
      font-size: 13px;
      color: var(--ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pool-desc {
      font-size: 13px;
      color: var(--ink-secondary);
      margin-bottom: 12px;
    }
    .sub-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }

    /* 模型白名单 */
    .models-section { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
    .models-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .model-item {
      font-family: var(--font-mono);
      font-size: 13px;
      padding: 2px 8px;
      border-radius: 5px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
    }
    .model-editor { margin-top: 10px; display: none; }
    .model-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      gap: 6px;
      max-height: 220px;
      overflow-y: auto;
      padding: 8px;
      margin: 8px 0 10px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
    }
    .model-opt {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 8px;
      border-radius: 5px;
      font-size: 13px;
      cursor: pointer;
      color: var(--ink);
    }
    .model-opt:hover { background: var(--surface); }
    .model-opt input { accent-color: var(--accent); cursor: pointer; }
    .model-opt span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* Segmented toggle（接入示例与筛选） */
    .segmented {
      display: inline-flex;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-radius: 10px;
      padding: 3px;
      gap: 2px;
    }
    .seg-btn {
      height: 26px;
      padding: 0 11px;
      border: none;
      background: transparent;
      color: var(--ink-secondary);
      font-family: inherit;
      font-size: 13px;
      font-weight: 500;
      border-radius: 7px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.16s var(--ease), color 0.16s var(--ease), box-shadow 0.16s var(--ease);
    }
    .seg-btn.active {
      background: var(--surface-strong);
      color: var(--ink);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6), 0 1px 4px rgba(15, 23, 42, 0.10);
    }
    html.dark .seg-btn.active {
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 2px 6px rgba(0, 0, 0, 0.35);
    }

    /* 终端风格代码块 */
    .snippet-panel { display: none; }
    .snippet-panel.active { display: block; }
    .code-shell {
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.10);
      box-shadow: 0 10px 26px -10px rgba(0, 0, 0, 0.35);
      margin-bottom: 10px;
    }
    .code-shell:last-child { margin-bottom: 0; }
    .code-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 12px;
      background: var(--code-bar);
      color: #9ca3af;
      font-size: 13px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .code-copy {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: transparent;
      color: #d1d5db;
      border: none;
      font-family: inherit;
      font-size: 13px;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .code-copy:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
    .code-body {
      background: var(--code-bg);
      color: var(--code-ink);
      padding: 12px 14px;
      font-family: var(--font-mono);
      font-size: 13px;
      line-height: 1.55;
      overflow-x: auto;
      white-space: pre;
    }

    /* Keys 区域与高密度列表 */
    .keys-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .keys-toolbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .drawer-panel {
      display: none;
      padding: 18px 20px;
      margin-bottom: 12px;
    }
    .drawer-panel.open { display: block; }
    .form-grid {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 90px auto;
      gap: 10px;
      align-items: end;
    }
    .field-label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--ink-secondary);
      margin-bottom: 5px;
    }

    /* 上下文批量操作栏 */
    .batch-bar {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: var(--accent-soft);
      border: 1px solid var(--accent);
      border-radius: var(--radius-sm);
      margin-bottom: 10px;
      flex-wrap: wrap;
    }
    .batch-bar.open { display: flex; }
    .batch-left, .batch-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* 表格 */
    .keys-table-panel { overflow: hidden; }
    .keys-head {
      display: grid;
      grid-template-columns: 32px minmax(200px, 1.8fr) 64px minmax(140px, 1fr) minmax(190px, 1.2fr) 150px;
      align-items: center;
      gap: 12px;
      padding: 10px 16px;
      background: var(--surface-subtle);
      border-bottom: 1px solid var(--border);
      font-size: 13px;
      font-weight: 500;
      color: var(--ink-muted);
    }
    .key-row {
      border-bottom: 1px solid var(--border);
      transition: background-color 0.12s var(--ease);
    }
    .key-row:last-child { border-bottom: none; }
    .key-row:hover { background: var(--surface-hover); }
    .key-row.selected { background: var(--accent-soft); }
    .key-row.st-disabled { opacity: 0.65; }
    .key-row-grid {
      display: grid;
      grid-template-columns: 32px minmax(200px, 1.8fr) 64px minmax(140px, 1fr) minmax(190px, 1.2fr) 150px;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
    }
    .key-checkbox {
      width: 16px;
      height: 16px;
      accent-color: var(--accent);
      cursor: pointer;
    }
    .key-cell-main { min-width: 0; }
    .key-name-line {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 2px;
    }
    .key-name {
      font-weight: 600;
      font-size: 14px;
      color: var(--ink);
    }
    .key-val-line {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .key-val-line code {
      font-size: 13px;
      color: var(--ink-secondary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .copy-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border: none;
      background: transparent;
      color: var(--ink-muted);
      border-radius: 4px;
      cursor: pointer;
      flex-shrink: 0;
    }
    .copy-inline:hover { background: var(--surface-subtle); color: var(--ink); }
    .key-weight { font-size: 13px; color: var(--ink-secondary); }
    .status-cell {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 13px;
    }
    .status-top {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 500;
      white-space: nowrap;
    }
    .status-timer {
      font-size: 13px;
      color: var(--ink-muted);
      padding-left: 13px;
    }
    .stats-cell {
      display: grid;
      grid-template-columns: repeat(2, auto);
      gap: 2px 14px;
      font-size: 13px;
      color: var(--ink-secondary);
    }
    .stats-cell strong { color: var(--ink); font-weight: 600; }
    .row-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
    }

    /* 冷却详情折叠条（仅存在冷却或错误时渲染） */
    .cd-subrow {
      padding: 0 16px 12px 60px;
      display: grid;
      gap: 4px;
    }
    .cd-line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      padding: 6px 10px;
      background: var(--surface-subtle);
      border-radius: 6px;
      color: var(--ink-secondary);
    }
    .cd-model { font-family: var(--font-mono); color: var(--ink); font-weight: 500; }
    .cd-err {
      color: var(--danger);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 420px;
    }

    .txt-ok { color: var(--ok); }
    .txt-warn { color: var(--warn); }
    .txt-danger { color: var(--danger); }
    .txt-auth { color: var(--auth-err); }
    .txt-off { color: var(--off); }

    .loading-state {
      padding: 80px 20px;
      text-align: center;
      color: var(--ink-secondary);
    }
    .error-state {
      display: none;
      padding: 16px 18px;
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: var(--radius);
      margin-top: 16px;
    }
    .empty-keys {
      padding: 36px 20px;
      text-align: center;
      color: var(--ink-muted);
      font-size: 14px;
    }

    @media (max-width: 1040px) {
      .metrics-strip { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .metric-cell:nth-child(4) { border-right: none; }
      .metric-cell:nth-child(-n+4) { border-bottom: 1px solid var(--border); }
      .overview-grid { grid-template-columns: 1fr; }
      .keys-head { display: none; }
      .key-row-grid { grid-template-columns: 28px minmax(0, 1fr) auto; gap: 10px; }
      .key-weight, .stats-cell { grid-column: 2 / -1; }
      .stats-cell { grid-template-columns: repeat(3, auto); }
      .status-cell { grid-column: 3; grid-row: 1; align-items: flex-end; }
      .status-timer { padding-left: 0; }
      .row-actions { grid-column: 2 / -1; justify-content: flex-start; }
      .cd-subrow { padding-left: 16px; }
      .form-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 560px) {
      .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric-cell { border-right: none !important; border-bottom: 1px solid var(--border); }
      .metric-cell:nth-child(odd) { border-right: 1px solid var(--border) !important; }
      .metric-cell:nth-last-child(-n+2) { border-bottom: none; }
      .topbar-inner { padding: 0 14px; }
      .container { padding: 20px 14px 48px; }
      .hide-xs { display: none; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand-group">
        <a href="/admin" class="brand">
          <span class="brand-icon">${BRAND_MARK_SVG}</span>
          <span>Gemini Pool</span>
        </a>
        <span class="crumb-sep">${ICONS.chevronRight}</span>
        <span class="crumb-current" id="crumbName">池详情</span>
      </div>
      <nav class="topbar-nav">
        <a href="/admin" class="nav-link">${ICONS.arrowLeft}<span class="hide-xs">概览</span></a>
        <a href="/admin/logs?poolId=${encodeURIComponent(poolId)}" class="nav-link hide-xs">日志</a>
        <button type="button" class="nav-link" id="refreshStatusBtn">${ICONS.refresh}<span class="hide-xs">刷新</span></button>
        <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
      </nav>
    </div>
  </header>

  <main class="container">
    <div id="loading" class="loading-state">正在加载池数据...</div>
    <div id="error" class="error-state" role="alert"></div>

    <div id="pool-content" style="display: none;">
      <div class="page-head">
        <div>
          <div class="title-line">
            <h1 class="page-title" id="poolName"></h1>
            <span class="pool-state" id="poolStatus"></span>
          </div>
          <div class="pool-sub-meta">
            <span class="mono" id="poolId"></span>
            <span class="reset-inline">
              ${ICONS.clock}
              <span id="resetTimesText">下次重置计算中</span>
              <span class="reset-timer" id="resetCountdown">--:--:--</span>
            </span>
          </div>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-warn" id="clearPoolCooldownBtn">${ICONS.refresh}一键解除冷却</button>
          <button type="button" class="btn btn-primary" id="openSingleAddBtn">${ICONS.plus}添加 Key</button>
        </div>
      </div>

      <!-- 指标条 -->
      <section class="panel metrics-strip" aria-label="池指标">
        <div class="metric-cell"><div class="metric-name">RPM</div><div class="metric-num tnum" id="rpm">0</div></div>
        <div class="metric-cell"><div class="metric-name">RPD</div><div class="metric-num tnum" id="rpd">0</div></div>
        <div class="metric-cell"><div class="metric-name">TPM</div><div class="metric-num tnum" id="tpm">0</div></div>
        <div class="metric-cell"><div class="metric-name">TPD</div><div class="metric-num tnum" id="tpd">0</div></div>
        <div class="metric-cell"><div class="metric-name">总令牌</div><div class="metric-num tnum" id="totalTokens">0</div><div style="font-size:12px;color:var(--ink-muted);margin-top:2px;" class="tnum" id="tokenSplit">入 0 · 出 0</div></div>
        <div class="metric-cell"><div class="metric-name">成功率</div><div class="metric-num tnum" id="successRate">100.0%</div><div style="font-size:12px;color:var(--ink-muted);margin-top:2px;" class="tnum" id="avgLatency">均耗 0 ms</div></div>
        <div class="metric-cell"><div class="metric-name">429</div><div class="metric-num tnum warn" id="error429Count">0</div></div>
        <div class="metric-cell"><div class="metric-name">5xx</div><div class="metric-num tnum danger" id="error5xxCount">0</div></div>
      </section>

      <!-- 健康分布条 -->
      <section class="panel health-strip" aria-label="Key 健康分布">
        <div class="health-bar-wrap" id="healthBarWrap"></div>
        <div class="health-legend">
          <span class="lg-item"><i class="dot dot-healthy"></i>正常 <strong class="tnum" id="sbHealthy">0</strong></span>
          <span class="lg-item"><i class="dot dot-short"></i>短冷却 <strong class="tnum" id="sbShort">0</strong></span>
          <span class="lg-item"><i class="dot dot-daily"></i>今日耗尽 <strong class="tnum" id="sbDaily">0</strong></span>
          <span class="lg-item"><i class="dot dot-auth"></i>鉴权异常 <strong class="tnum" id="sbAuth">0</strong></span>
          <span class="lg-item"><i class="dot dot-disabled"></i>已禁用 <strong class="tnum" id="sbDisabled">0</strong></span>
        </div>
      </section>

      <!-- 配置 + 接入示例 -->
      <section class="overview-grid">
        <div class="panel card-pad">
          <div class="card-title-row">
            <h2 class="card-title">凭证与访问限制</h2>
          </div>
          <p class="pool-desc" id="poolDescription" style="display: none;"></p>

          <div class="field-label">Pool Auth Key</div>
          <div class="auth-row">
            <code class="mono" id="authKey"></code>
            <button type="button" class="btn btn-secondary btn-sm" id="copyAuthKeyBtn">${ICONS.copy}复制</button>
          </div>

          <div class="models-section">
            <div class="card-title-row" style="margin-bottom: 6px;">
              <span class="field-label" style="margin: 0;">计费层级</span>
              <div class="segmented" role="radiogroup" aria-label="切换池计费层级">
                <button type="button" class="seg-btn" id="tierFreeBtn" data-tier="free">免费层级</button>
                <button type="button" class="seg-btn" id="tierPaidBtn" data-tier="paid">付费层级</button>
              </div>
            </div>
            <p id="tierDescText" style="font-size: 13px; color: var(--ink-muted);"></p>
          </div>

          <div class="models-section">
            <div class="card-title-row" style="margin-bottom: 4px;">
              <span class="field-label" style="margin: 0;">允许的模型</span>
              <button type="button" class="btn btn-ghost btn-sm" id="toggleModelEditorBtn">编辑</button>
            </div>
            <div id="currentModelsDisplay">
              <div class="models-list" id="modelsList"></div>
            </div>
            <div class="model-editor" id="modelEditor">
              <form id="updateModelsForm">
                <input type="text" class="input" id="modelSearchInput" placeholder="搜索模型名称..." style="height: 32px; font-size: 13px;">
                <div class="model-grid" id="modelCheckboxes"></div>
                <div style="display: flex; gap: 8px;">
                  <button type="submit" class="btn btn-primary btn-sm">保存</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="cancelModelEditBtn">取消</button>
                </div>
              </form>
            </div>
          </div>

          <div class="sub-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="regenAuthKeyBtn">${ICONS.key}重新生成 Auth Key</button>
            <button type="button" class="btn btn-danger btn-sm" id="deletePoolBtn">${ICONS.trash}删除此池</button>
          </div>
        </div>

        <div class="panel card-pad">
          <div class="card-title-row">
            <h2 class="card-title">快速接入</h2>
            <div class="segmented" role="tablist" aria-label="协议示例切换">
              <button type="button" class="seg-btn active" role="tab" data-tab="openai">OpenAI 兼容</button>
              <button type="button" class="seg-btn" role="tab" data-tab="gemini">原生 Gemini</button>
            </div>
          </div>

          <div class="snippet-panel active" id="panel-openai">
            <div class="code-shell">
              <div class="code-bar">
                <span>POST /v1/chat/completions</span>
                <button type="button" class="code-copy" data-copy-target="snippetOpenAI">${ICONS.copy}复制</button>
              </div>
              <pre class="code-body" id="snippetOpenAI"></pre>
            </div>
          </div>

          <div class="snippet-panel" id="panel-gemini">
            <div class="code-shell">
              <div class="code-bar">
                <span>POST /v1beta/models/gemini-2.5-flash:generateContent</span>
                <button type="button" class="code-copy" data-copy-target="snippetGemini">${ICONS.copy}复制</button>
              </div>
              <pre class="code-body" id="snippetGemini"></pre>
            </div>
            <div class="code-shell">
              <div class="code-bar">
                <span>SSE · streamGenerateContent?alt=sse</span>
                <button type="button" class="code-copy" data-copy-target="snippetGeminiStream">${ICONS.copy}复制</button>
              </div>
              <pre class="code-body" id="snippetGeminiStream"></pre>
            </div>
          </div>
        </div>
      </section>

      <!-- Keys 列表区 -->
      <section>
        <div class="keys-toolbar">
          <div class="segmented" role="tablist" aria-label="按状态筛选 Key">
            <button type="button" class="seg-btn active" data-filter="all">全部</button>
            <button type="button" class="seg-btn" data-filter="healthy">正常</button>
            <button type="button" class="seg-btn" data-filter="cooling">冷却中</button>
            <button type="button" class="seg-btn" data-filter="daily_exhausted">今日耗尽</button>
            <button type="button" class="seg-btn" data-filter="disabled">已禁用</button>
          </div>
          <div class="keys-toolbar-right">
            <button type="button" class="btn btn-secondary btn-sm" id="toggleMaskBtn">${ICONS.eye}显示完整 Key</button>
            <button type="button" class="btn btn-secondary btn-sm" id="openBatchImportBtn">批量导入</button>
            <button type="button" class="btn btn-secondary btn-sm" id="deleteDisabledBtn">清理禁用项</button>
          </div>
        </div>

        <!-- 单个添加抽屉 -->
        <div class="panel drawer-panel" id="singleAddDrawer">
          <div class="card-title-row">
            <h3 class="card-title">添加单个 Key</h3>
            <button type="button" class="btn btn-ghost btn-sm" id="closeSingleAddBtn">收起</button>
          </div>
          <form id="addKeyForm">
            <div class="form-grid">
              <div>
                <label class="field-label" for="newKeyValue">Gemini API Key</label>
                <input type="text" id="newKeyValue" class="input mono" placeholder="AIzaSy... 或 AQ...." required>
              </div>
              <div>
                <label class="field-label" for="newKeyName">备注名（可选）</label>
                <input type="text" id="newKeyName" class="input" placeholder="例如：主号 1">
              </div>
              <div>
                <label class="field-label" for="newKeyWeight">权重</label>
                <input type="number" id="newKeyWeight" class="input tnum" value="1" min="1" max="100">
              </div>
              <button type="submit" class="btn btn-primary" style="height: 38px;">添加</button>
            </div>
            <label style="display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; font-size: 13px; color: var(--ink-secondary); cursor: pointer;">
              <input type="checkbox" id="newKeyEnabled" checked style="accent-color: var(--accent);">添加后立即启用
            </label>
          </form>
        </div>

        <!-- 批量导入抽屉 -->
        <div class="panel drawer-panel" id="batchImportDrawer">
          <div class="card-title-row">
            <h3 class="card-title">批量导入 Keys</h3>
            <button type="button" class="btn btn-ghost btn-sm" id="cancelBatchImportBtn">收起</button>
          </div>
          <form id="batchImportForm">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
              <label class="field-label" for="batchKeysInput" style="margin: 0;">每行一个 API Key</label>
              <span style="font-size: 13px; color: var(--ink-muted);" id="batchKeyCount">0 个 Key</span>
            </div>
            <textarea id="batchKeysInput" class="textarea mono" placeholder="AIzaSy...&#10;AQ.Ab8RN6..." style="min-height: 130px;" required></textarea>
            <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-top: 12px;">
              <label style="display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--ink-secondary);">
                默认权重
                <input type="number" id="batchKeyWeight" class="input tnum" value="1" min="1" max="100" style="width: 72px; height: 32px; padding: 4px 8px;">
              </label>
              <label style="display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--ink-secondary); cursor: pointer;">
                <input type="checkbox" id="batchKeyEnabled" checked style="accent-color: var(--accent);">默认启用
              </label>
              <button type="submit" class="btn btn-primary btn-sm">确认导入</button>
            </div>
          </form>
        </div>

        <!-- 上下文批量栏（仅勾选时出现） -->
        <div class="batch-bar" id="batchBar">
          <div class="batch-left">
            <input type="checkbox" class="key-checkbox" id="batchSelectAll" aria-label="全选">
            <span style="font-size: 13px; font-weight: 600;" id="selectedCount">已选 0 项</span>
          </div>
          <div class="batch-right">
            <button type="button" class="btn btn-secondary btn-sm" id="batchCopyBtn">${ICONS.copy}复制</button>
            <button type="button" class="btn btn-secondary btn-sm" id="batchToggleBtn">批量禁用</button>
            <button type="button" class="btn btn-danger btn-sm" id="batchDeleteBtn">${ICONS.trash}删除</button>
          </div>
        </div>

        <div class="panel keys-table-panel">
          <div class="keys-head">
            <input type="checkbox" class="key-checkbox" id="selectAll" aria-label="全选当前列表">
            <span>密钥</span>
            <span>权重</span>
            <span>状态</span>
            <span>调用 / 错误 / Token</span>
            <span style="text-align: right;">操作</span>
          </div>
          <div id="keysContainer"></div>
        </div>
      </section>

      <!-- 模型消耗与最近流水 -->
      <section class="overview-grid" style="margin-top: 20px;">
        <div class="panel card-pad">
          <div class="card-title-row">
            <h2 class="card-title">本池模型消耗</h2>
          </div>
          <div id="poolModelsStats" style="font-size:13px;color:var(--ink-muted);">暂无数据</div>
        </div>
        <div class="panel card-pad">
          <div class="card-title-row">
            <h2 class="card-title">最近请求流水</h2>
            <a href="/admin/logs?poolId=${encodeURIComponent(poolId)}" style="font-size:13px;color:var(--accent);text-decoration:none;">查看全部 →</a>
          </div>
          <div id="poolRecentLogs" style="font-size:13px;color:var(--ink-muted);overflow-x:auto;">暂无数据</div>
        </div>
      </section>
    </div>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    const POOL_ID = '${escapeJsString(poolId)}';
    const KEY_PATTERN = /^[a-zA-Z0-9\\-_.]{20,}$/;
    const COPY_ICON = ${JSON.stringify(ICONS.copy)};
    const REFRESH_ICON = ${JSON.stringify(ICONS.refresh)};
    const TRASH_ICON = ${JSON.stringify(ICONS.trash)};
    const EYE_ICON = ${JSON.stringify(ICONS.eye)};
    const EYE_OFF_ICON = ${JSON.stringify(ICONS.eyeOff)};

    let poolData = null;
    let availableModels = [];
    let showFullKeys = false;
    let activeFilter = 'all';
    let countdownTimer = null;
    const selectedIndices = new Set();

    ${THEME_TOGGLE_JS}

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

    function formatNumber(n) { return Number(n || 0).toLocaleString(); }

    function formatRelativeTime(ts) {
      if (!ts) return '从未';
      const diff = Date.now() - Number(ts);
      if (diff < 60000) return Math.max(0, Math.floor(diff / 1000)) + '秒前';
      if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
      if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
      return Math.floor(diff / 86400000) + '天前';
    }

    function formatCountdown(ms) {
      if (!ms || ms <= 0) return '已到期';
      const total = Math.floor(ms / 1000);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const p = (n) => String(n).padStart(2, '0');
      return h > 0 ? p(h) + ':' + p(m) + ':' + p(s) : p(m) + ':' + p(s);
    }

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2400);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast('已复制 ' + (label || '内容'), 'success'))
          .catch(() => fallbackCopy(text, label));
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
        showToast('已复制 ' + (label || '内容'), 'success');
      } catch (e) {
        showToast('复制失败，请手动复制', 'error');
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
        case 'short_cooldown': return { text: '短冷却', dot: 'dot-short', cls: 'txt-warn' };
        case 'daily_exhausted': return { text: '今日耗尽', dot: 'dot-daily', cls: 'txt-danger' };
        case 'auth_error': return { text: '鉴权异常', dot: 'dot-auth', cls: 'txt-auth' };
        case 'disabled': return { text: '已禁用', dot: 'dot-disabled', cls: 'txt-off' };
        default: return { text: '正常', dot: 'dot-healthy', cls: 'txt-ok' };
      }
    }

    function getReasonLabel(reason) {
      switch (reason) {
        case 'daily_quota': return '每日配额';
        case 'rate_limit_rpm': return 'RPM 限流';
        case 'server_error': return '5xx 故障';
        case 'auth_error': return '鉴权异常';
        case 'network_error': return '网络错误';
        default: return reason || '冷却中';
      }
    }

    function computeStatusCounts() {
      const cs = poolData.cooldownSummary || {};
      const keys = poolData.geminiKeys || [];
      const c = { healthy: 0, short_cooldown: 0, daily_exhausted: 0, auth_error: 0, disabled: 0 };
      keys.forEach((k) => {
        const st = k.status || (k.enabled ? 'healthy' : 'disabled');
        if (Object.prototype.hasOwnProperty.call(c, st)) c[st]++;
        else c.healthy++;
      });
      return {
        total: cs.total ?? keys.length,
        healthy: cs.healthy ?? c.healthy,
        short_cooldown: cs.shortCooldown ?? cs.short_cooldown ?? c.short_cooldown,
        daily_exhausted: cs.dailyExhausted ?? cs.daily_exhausted ?? c.daily_exhausted,
        auth_error: cs.authError ?? cs.auth_error ?? c.auth_error,
        disabled: cs.disabled ?? c.disabled,
      };
    }

    function matchesFilter(keyObj) {
      const st = keyObj.status || (keyObj.enabled ? 'healthy' : 'disabled');
      if (activeFilter === 'all') return true;
      if (activeFilter === 'cooling') return st === 'short_cooldown' || st === 'daily_exhausted' || st === 'auth_error';
      return st === activeFilter;
    }

    async function loadAvailableModels() {
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/models');
        const data = await res.json();
        if (data.success && Array.isArray(data.models)) availableModels = data.models;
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
        selectedIndices.clear();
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
      const name = poolData.name || '未命名池';
      document.title = name + ' · Gemini Pool';
      document.getElementById('crumbName').textContent = name;
      document.getElementById('poolName').textContent = name;
      document.getElementById('poolId').textContent = poolData.id || poolData.poolId || POOL_ID;

      const statusEl = document.getElementById('poolStatus');
      statusEl.className = 'pool-state ' + (poolData.enabled ? 'txt-ok' : 'txt-off');
      statusEl.innerHTML = '<i class="dot ' + (poolData.enabled ? 'dot-healthy' : 'dot-disabled') + '"></i>' + (poolData.enabled ? '运行中' : '已停用');

      const descEl = document.getElementById('poolDescription');
      if (poolData.description) {
        descEl.textContent = poolData.description;
        descEl.style.display = 'block';
      } else {
        descEl.style.display = 'none';
      }

      document.getElementById('authKey').textContent = poolData.authKey || '';
      const isFree = poolData.tier === 'free';
      document.getElementById('tierFreeBtn').classList.toggle('active', isFree);
      document.getElementById('tierPaidBtn').classList.toggle('active', !isFree);
      document.getElementById('tierDescText').textContent = isFree
        ? '仅放行每日可免费调用的模型，自动拦截付费模型。'
        : '放行全部模型（可配合下方白名单手动限定）。';
      updateStatsDisplay();
      renderSnippets();
      renderKeys();
    }

    function updateStatsDisplay() {
      const m = poolData.metrics || {};
      const totalReq = Number(m.totalRequests || 0);
      const okReq = Number(m.successRequests || 0);
      const successRate = totalReq > 0 ? ((okReq / totalReq) * 100).toFixed(1) + '%' : '100.0%';

      document.getElementById('rpm').textContent = formatNumber(m.rpm || 0);
      document.getElementById('rpd').textContent = formatNumber(m.rpd || 0);
      document.getElementById('tpm').textContent = formatNumber(m.tpm || 0);
      document.getElementById('tpd').textContent = formatNumber(m.tpd || 0);
      document.getElementById('totalTokens').textContent = formatNumber(m.totalTokens || 0);
      document.getElementById('tokenSplit').textContent = '入 ' + formatNumber(m.promptTokens || 0) + ' · 出 ' + formatNumber(m.completionTokens || 0);
      document.getElementById('successRate').textContent = successRate;
      document.getElementById('avgLatency').textContent = '均耗 ' + formatNumber(m.avgLatencyMs || 0) + ' ms';
      document.getElementById('error429Count').textContent = formatNumber(m.error429Count || 0);
      document.getElementById('error5xxCount').textContent = formatNumber(m.error5xxCount || 0);

      // 渲染本池模型消耗
      const msList = Array.isArray(poolData.modelStats) ? poolData.modelStats : [];
      const msEl = document.getElementById('poolModelsStats');
      if (msList.length === 0) {
        msEl.innerHTML = '<div style="padding:10px 0;color:var(--ink-muted);">暂无模型调用记录</div>';
      } else {
        msEl.innerHTML = msList.slice(0, 10).map((r) => {
          const reqs = Number(r.total_requests || 0);
          const avgMs = reqs > 0 ? Math.round(Number(r.total_latency_ms || 0) / reqs) : 0;
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border);">' +
            '<span class="mono" style="color:var(--ink);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(r.model) + '</span>' +
            '<span class="tnum" style="color:var(--ink-secondary);white-space:nowrap;">' +
              '<strong>' + formatNumber(r.total_tokens || 0) + '</strong> tok · ' + formatNumber(reqs) + ' 次 · ' + formatNumber(avgMs) + 'ms' +
            '</span></div>';
        }).join('');
      }

      // 渲染本池最近流水
      const rlList = Array.isArray(poolData.recentLogs) ? poolData.recentLogs : [];
      const rlEl = document.getElementById('poolRecentLogs');
      if (rlList.length === 0) {
        rlEl.innerHTML = '<div style="padding:10px 0;color:var(--ink-muted);">暂无最近请求记录</div>';
      } else {
        rlEl.innerHTML = rlList.slice(0, 12).map((l) => {
          const code = Number(l.status_code || 0);
          const color = code >= 200 && code < 300 ? 'var(--ok)' : (code === 429 ? 'var(--warn)' : 'var(--danger)');
          const d = new Date(Number(l.timestamp || 0));
          const ts = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);">' +
            '<span class="tnum" style="color:var(--ink-muted);white-space:nowrap;">' + ts + '</span>' +
            '<span class="mono" style="color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">' + escapeHtml(l.model) + '</span>' +
            '<span class="mono" style="font-weight:600;color:' + color + ';">' + (code || 'ERR') + '</span>' +
            '<span class="tnum" style="color:var(--ink-secondary);white-space:nowrap;">' + formatNumber(l.total_tokens || 0) + ' tok · ' + formatNumber(l.latency_ms || 0) + 'ms</span>' +
          '</div>';
        }).join('');
      }

      const sc = computeStatusCounts();
      document.getElementById('sbHealthy').textContent = sc.healthy;
      document.getElementById('sbShort').textContent = sc.short_cooldown;
      document.getElementById('sbDaily').textContent = sc.daily_exhausted;
      document.getElementById('sbAuth').textContent = sc.auth_error;
      document.getElementById('sbDisabled').textContent = sc.disabled;

      const total = Math.max(1, sc.total || 1);
      const segs = [
        ['seg-healthy', sc.healthy, '正常'],
        ['seg-short', sc.short_cooldown, '短冷却'],
        ['seg-daily', sc.daily_exhausted, '今日耗尽'],
        ['seg-auth', sc.auth_error, '鉴权异常'],
        ['seg-disabled', sc.disabled, '已禁用'],
      ].filter(([, n]) => n > 0);
      document.getElementById('healthBarWrap').innerHTML =
        '<div class="health-bar">' + segs.map(([cls, n, label]) =>
          '<div class="health-seg ' + cls + '" style="width:' + ((n / total) * 100).toFixed(2) + '%" title="' + label + ': ' + n + '"></div>'
        ).join('') + '</div>';

      const reset = poolData.nextPacificReset || {};
      const parts = [];
      if (reset.beijing) parts.push(reset.beijing);
      if (reset.pacific) parts.push(reset.pacific);
      document.getElementById('resetTimesText').textContent = parts.length ? ('下次配额重置 ' + parts.join(' · ')) : '下次 PT 零点重置';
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
      const rows = keys.map((k, idx) => ({ k, idx })).filter(({ k }) => matchesFilter(k));

      if (rows.length === 0) {
        container.innerHTML = '<div class="empty-keys">' + (keys.length === 0 ? '还没有添加任何 API Key' : '当前筛选条件下没有匹配的 Key') + '</div>';
        syncBatchBar();
        return;
      }

      container.innerHTML = rows.map(({ k: keyObj, idx: index }) => {
        const status = keyObj.status || (keyObj.enabled ? 'healthy' : 'disabled');
        const meta = getStatusMeta(status);
        const displayKey = showFullKeys ? keyObj.key : maskKey(keyObj.key);
        const activeCooldowns = Array.isArray(keyObj.activeCooldowns) ? keyObj.activeCooldowns : [];
        const hasCooldown = activeCooldowns.length > 0;
        const st = keyObj.stats || {};
        const lastError = st.lastError || (activeCooldowns[0] && activeCooldowns[0].last_error) || '';
        const cooldownUntil = keyObj.cooldownUntil || 0;
        const isChecked = selectedIndices.has(index);

        const timerLine = hasCooldown && cooldownUntil > Date.now()
          ? '<span class="status-timer tnum js-cd-timer" data-until="' + Number(cooldownUntil) + '">' + formatCountdown(cooldownUntil - Date.now()) + '</span>'
          : '';

        const cdRowsHtml = hasCooldown || lastError
          ? '<div class="cd-subrow">' +
              activeCooldowns.map((cd) => {
                const until = Number(cd.cooldown_until || 0);
                return '<div class="cd-line">' +
                  '<span class="cd-model">' + escapeHtml(cd.model || '全部模型') + '</span>' +
                  '<span>' + escapeHtml(getReasonLabel(cd.reason)) + (cd.status_code ? ' · ' + escapeHtml(cd.status_code) : '') + '</span>' +
                  '<span class="tnum js-cd-timer" data-until="' + until + '">' + formatCountdown(until - Date.now()) + '</span>' +
                  (cd.consecutive_errors ? '<span>连续 ' + Number(cd.consecutive_errors) + ' 次</span>' : '') +
                  (cd.last_error ? '<span class="cd-err" title="' + escapeHtml(cd.last_error) + '">' + escapeHtml(String(cd.last_error).slice(0, 90)) + '</span>' : '') +
                '</div>';
              }).join('') +
              (!hasCooldown && lastError ? '<div class="cd-line"><span class="cd-err" title="' + escapeHtml(lastError) + '">最近错误: ' + escapeHtml(lastError) + '</span></div>' : '') +
            '</div>'
          : '';

        return (
          '<div class="key-row st-' + escapeHtml(status) + (isChecked ? ' selected' : '') + '" id="key-row-' + index + '">' +
            '<div class="key-row-grid">' +
              '<input type="checkbox" class="key-checkbox js-row-cb" data-index="' + index + '"' + (isChecked ? ' checked' : '') + ' aria-label="选择">' +
              '<div class="key-cell-main">' +
                '<div class="key-name-line">' +
                  '<span class="key-name">' + escapeHtml(keyObj.name || ('Key ' + (index + 1))) + '</span>' +
                '</div>' +
                '<div class="key-val-line">' +
                  '<code class="mono">' + escapeHtml(displayKey) + '</code>' +
                  '<button type="button" class="copy-inline js-copy-key" data-index="' + index + '" title="复制 Key" aria-label="复制 Key">' + COPY_ICON + '</button>' +
                '</div>' +
              '</div>' +
              '<div class="key-weight tnum">' + Number(keyObj.weight || 1) + '</div>' +
              '<div class="status-cell">' +
                '<span class="status-top ' + meta.cls + '"><i class="dot ' + meta.dot + '"></i>' + meta.text + '</span>' +
                timerLine +
              '</div>' +
              '<div class="stats-cell tnum">' +
                '<span>调用 <strong>' + formatNumber(st.totalRequests ?? 0) + '</strong></span>' +
                '<span>Tokens <strong>' + formatNumber(st.totalTokens ?? 0) + '</strong></span>' +
                '<span class="txt-ok">成功 ' + formatNumber(st.successRequests ?? 0) + '</span>' +
                '<span class="txt-warn">429 ' + formatNumber(st.error429Count ?? 0) + ' · 5xx ' + formatNumber(st.error5xxCount ?? 0) + '</span>' +
                '<span>末次 ' + escapeHtml(formatRelativeTime(st.lastUsedAt)) + '</span>' +
                '<span class="txt-danger">失败 ' + formatNumber(st.failedRequests ?? 0) + '</span>' +
              '</div>' +
              '<div class="row-actions">' +
                (hasCooldown ? '<button type="button" class="btn btn-warn btn-sm js-clear-key-cd" data-key-id="' + escapeHtml(keyObj.id || '') + '">解冻</button>' : '') +
                '<button type="button" class="btn btn-secondary btn-sm js-toggle-key" data-index="' + index + '">' + (keyObj.enabled ? '禁用' : '启用') + '</button>' +
                '<button type="button" class="btn btn-ghost btn-icon js-delete-key" data-index="' + index + '" title="删除" aria-label="删除">' + TRASH_ICON + '</button>' +
              '</div>' +
            '</div>' +
            cdRowsHtml +
          '</div>'
        );
      }).join('');

      bindKeyRowEvents();
      syncBatchBar();
    }

    function bindKeyRowEvents() {
      document.querySelectorAll('.js-row-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          const idx = Number(cb.getAttribute('data-index'));
          if (cb.checked) selectedIndices.add(idx);
          else selectedIndices.delete(idx);
          const row = document.getElementById('key-row-' + idx);
          if (row) row.classList.toggle('selected', cb.checked);
          syncBatchBar();
        });
      });

      document.querySelectorAll('.js-copy-key').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = poolData.geminiKeys[Number(btn.getAttribute('data-index'))];
          if (k) copyText(k.key, k.name || 'API Key');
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
              body: JSON.stringify({ keyId }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
              showToast(data.message || '冷却已解除', 'success');
              loadPoolDetail();
            } else {
              showToast('解除失败: ' + (data.message || res.status), 'error');
              btn.disabled = false;
            }
          } catch (err) {
            showToast('解除失败: ' + err.message, 'error');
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

    function syncBatchBar() {
      const count = selectedIndices.size;
      const bar = document.getElementById('batchBar');
      bar.classList.toggle('open', count > 0);
      document.getElementById('selectedCount').textContent = '已选 ' + count + ' 项';

      const visibleCbs = Array.from(document.querySelectorAll('.js-row-cb'));
      const allVisibleChecked = visibleCbs.length > 0 && visibleCbs.every((cb) => cb.checked);
      const someVisibleChecked = visibleCbs.some((cb) => cb.checked);
      const headCb = document.getElementById('selectAll');
      headCb.checked = allVisibleChecked;
      headCb.indeterminate = !allVisibleChecked && someVisibleChecked;

      const batchCb = document.getElementById('batchSelectAll');
      batchCb.checked = allVisibleChecked;
      batchCb.indeterminate = !allVisibleChecked && someVisibleChecked;

      if (count > 0) {
        const enabledCount = [...selectedIndices].filter((i) => poolData.geminiKeys[i]?.enabled).length;
        document.getElementById('batchToggleBtn').textContent = enabledCount >= count / 2 ? '批量禁用' : '批量启用';
      }
    }

    function updateAllCountdowns() {
      const now = Date.now();
      const resetEpoch = Number(poolData?.nextPacificReset?.epochMs || 0);
      const resetEl = document.getElementById('resetCountdown');
      if (resetEl && resetEpoch > 0) {
        const diff = resetEpoch - now;
        resetEl.textContent = diff > 0 ? formatCountdown(diff) : '已重置';
      }
      document.querySelectorAll('.js-cd-timer').forEach((el) => {
        const until = Number(el.getAttribute('data-until') || 0);
        if (until > 0) el.textContent = formatCountdown(until - now);
      });
    }

    function startCountdowns() {
      updateAllCountdowns();
      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = setInterval(updateAllCountdowns, 1000);
    }

    function renderModelsDisplay() {
      const el = document.getElementById('modelsList');
      const allowed = poolData.allowedModels || [];
      if (allowed.length === 0) {
        el.innerHTML = poolData.tier === 'free'
          ? '<span style="font-size: 13px; color: var(--ok); font-weight: 500;">自动仅放行免费层级模型</span>'
          : '<span style="font-size: 13px; color: var(--ok); font-weight: 500;">允许全部模型</span>';
      } else {
        el.innerHTML = allowed.map((m) => '<span class="model-item">' + escapeHtml(m) + '</span>').join('');
      }
    }

    function renderModelCheckboxes(query = '') {
      const container = document.getElementById('modelCheckboxes');
      const allowed = poolData.allowedModels || [];
      const q = query.trim().toLowerCase();
      const list = q ? availableModels.filter((m) => m.toLowerCase().includes(q)) : availableModels;
      if (list.length === 0) {
        container.innerHTML = '<div style="padding: 8px; font-size: 13px; color: var(--ink-muted);">无匹配模型</div>';
        return;
      }
      container.innerHTML = list.map((m) =>
        '<label class="model-opt" title="' + escapeHtml(m) + '">' +
          '<input type="checkbox" name="models" value="' + escapeHtml(m) + '"' + (allowed.includes(m) ? ' checked' : '') + '>' +
          '<span class="mono">' + escapeHtml(m) + '</span>' +
        '</label>'
      ).join('');
    }

    async function saveKeysToPool(updatedKeys, endpoint) {
      const url = endpoint === 'keys'
        ? '/api/pools/' + encodeURIComponent(POOL_ID) + '/keys'
        : '/api/pools/' + encodeURIComponent(POOL_ID);
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ geminiKeys: updatedKeys }),
      });
      return { res, data: await res.json().catch(() => ({})) };
    }

    async function toggleKeyStatus(index) {
      const updated = stripForUpdate(poolData.geminiKeys);
      updated[index].enabled = !updated[index].enabled;
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('Key 状态已更新', 'success');
          loadPoolDetail();
        } else {
          showToast('更新失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('更新失败: ' + err.message, 'error');
      }
    }

    async function deleteKey(index) {
      if (poolData.geminiKeys.length <= 1) {
        alert('池至少需要保留一个 API Key。');
        return;
      }
      const target = poolData.geminiKeys[index];
      if (!confirm('删除 "' + (target.name || ('Key ' + (index + 1))) + '" (' + maskKey(target.key) + ')？')) return;
      const updated = stripForUpdate(poolData.geminiKeys.filter((_, i) => i !== index));
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('Key 已删除', 'success');
          loadPoolDetail();
        } else {
          showToast('删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('删除失败: ' + err.message, 'error');
      }
    }

    function showError(message) {
      document.getElementById('loading').style.display = 'none';
      const el = document.getElementById('error');
      el.textContent = message;
      el.style.display = 'block';
    }

    // 静态事件绑定
    document.getElementById('refreshStatusBtn').addEventListener('click', () => loadPoolDetail());
    document.getElementById('copyAuthKeyBtn').addEventListener('click', () => {
      copyText(document.getElementById('authKey').textContent, 'Auth Key');
    });

    document.getElementById('clearPoolCooldownBtn').addEventListener('click', async () => {
      if (!confirm('解除本池所有 Key 的冷却记录？')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/cooldowns/clear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(data.message || '冷却已解除', 'success');
          loadPoolDetail();
        } else {
          showToast('解除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('解除失败: ' + err.message, 'error');
      }
    });

    document.getElementById('regenAuthKeyBtn').addEventListener('click', async () => {
      if (!confirm('重新生成 Auth Key 后，旧密钥会立即失效，确定继续？')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID) + '/regenerate-auth', { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast('Auth Key 已重新生成', 'success');
          loadPoolDetail();
        } else {
          showToast('操作失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('操作失败: ' + err.message, 'error');
      }
    });

    document.getElementById('deletePoolBtn').addEventListener('click', async () => {
      if (!confirm('确定删除池 "' + (poolData?.name || POOL_ID) + '"？此操作无法撤销。')) return;
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID), { method: 'DELETE' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast('池已删除', 'success');
          setTimeout(() => { window.location.href = '/admin'; }, 400);
        } else {
          showToast('删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('删除失败: ' + err.message, 'error');
      }
    });

    // 层级切换
    document.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextTier = btn.getAttribute('data-tier');
        if (!nextTier || nextTier === (poolData.tier === 'free' ? 'free' : 'paid')) return;
        const msg = nextTier === 'free'
          ? '切换为「免费层级」后，将自动拦截所有付费模型（Pro / Carbon / Neon / 生图 / Lyria 等）。确定切换？'
          : '切换为「付费层级」后，将允许调用全部模型（仍受下方白名单约束）。确定切换？';
        if (!confirm(msg)) return;
        try {
          const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tier: nextTier }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            poolData.tier = nextTier;
            renderPoolDetail();
            renderModelsDisplay();
            showToast('已切换为' + (nextTier === 'free' ? '免费层级' : '付费层级'), 'success');
          } else {
            showToast('切换失败: ' + (data.message || res.status), 'error');
          }
        } catch (err) {
          showToast('切换失败: ' + err.message, 'error');
        }
      });
    });

    // 接入示例 tabs
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.snippet-panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tab));
      });
    });

    document.querySelectorAll('.code-copy').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = document.getElementById(btn.getAttribute('data-copy-target'));
        if (el) copyText(el.textContent, '示例命令');
      });
    });

    // 状态筛选 tabs
    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter') || 'all';
        document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
        renderKeys();
      });
    });

    // 脱敏开关
    document.getElementById('toggleMaskBtn').addEventListener('click', () => {
      showFullKeys = !showFullKeys;
      const btn = document.getElementById('toggleMaskBtn');
      btn.innerHTML = (showFullKeys ? EYE_OFF_ICON : EYE_ICON) + (showFullKeys ? '隐藏完整 Key' : '显示完整 Key');
      renderKeys();
    });

    // 添加 / 批量导入抽屉
    const singleDrawer = document.getElementById('singleAddDrawer');
    const batchDrawer = document.getElementById('batchImportDrawer');
    document.getElementById('openSingleAddBtn').addEventListener('click', () => {
      batchDrawer.classList.remove('open');
      singleDrawer.classList.toggle('open');
    });
    document.getElementById('closeSingleAddBtn').addEventListener('click', () => singleDrawer.classList.remove('open'));
    document.getElementById('openBatchImportBtn').addEventListener('click', () => {
      singleDrawer.classList.remove('open');
      batchDrawer.classList.toggle('open');
    });
    document.getElementById('cancelBatchImportBtn').addEventListener('click', () => batchDrawer.classList.remove('open'));

    const batchInput = document.getElementById('batchKeysInput');
    batchInput.addEventListener('input', () => {
      const n = batchInput.value.split('\\n').map((l) => l.trim()).filter(Boolean).length;
      document.getElementById('batchKeyCount').textContent = n + ' 个 Key';
    });

    document.getElementById('addKeyForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const keyStr = document.getElementById('newKeyValue').value.trim();
      const keyName = document.getElementById('newKeyName').value.trim();
      const weight = parseInt(document.getElementById('newKeyWeight').value, 10) || 1;
      const enabled = document.getElementById('newKeyEnabled').checked;
      if (!KEY_PATTERN.test(keyStr)) {
        alert('Key 格式无效（需至少 20 位字母/数字/./-/_）。');
        return;
      }
      const nextKeys = stripForUpdate(poolData.geminiKeys);
      nextKeys.push({ key: keyStr, name: keyName || undefined, weight, enabled });
      try {
        const { res, data } = await saveKeysToPool(nextKeys, 'pool');
        if (res.ok && data.success) {
          showToast('Key 添加成功', 'success');
          document.getElementById('addKeyForm').reset();
          document.getElementById('newKeyWeight').value = '1';
          document.getElementById('newKeyEnabled').checked = true;
          singleDrawer.classList.remove('open');
          loadPoolDetail();
        } else {
          showToast('添加失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('添加失败: ' + err.message, 'error');
      }
    });

    document.getElementById('batchImportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const keyLines = batchInput.value.trim().split('\\n').map((l) => l.trim()).filter(Boolean);
      if (keyLines.length === 0) { alert('请至少输入一个 API Key。'); return; }
      const invalidKeys = keyLines.filter((k) => !KEY_PATTERN.test(k));
      if (invalidKeys.length > 0) {
        alert('发现 ' + invalidKeys.length + ' 个格式无效的 Key：' + invalidKeys[0]);
        return;
      }
      if (!confirm('确认导入 ' + keyLines.length + ' 个 API Key？')) return;
      const weight = parseInt(document.getElementById('batchKeyWeight').value, 10) || 1;
      const enabled = document.getElementById('batchKeyEnabled').checked;
      const nextKeys = stripForUpdate(poolData.geminiKeys).concat(keyLines.map((k) => ({ key: k, weight, enabled })));
      try {
        const { res, data } = await saveKeysToPool(nextKeys, 'pool');
        if (res.ok && data.success) {
          showToast('已导入 ' + keyLines.length + ' 个 Key', 'success');
          document.getElementById('batchImportForm').reset();
          document.getElementById('batchKeyWeight').value = '1';
          document.getElementById('batchKeyEnabled').checked = true;
          document.getElementById('batchKeyCount').textContent = '0 个 Key';
          batchDrawer.classList.remove('open');
          loadPoolDetail();
        } else {
          showToast('导入失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('导入失败: ' + err.message, 'error');
      }
    });

    // 模型白名单编辑
    const modelEditor = document.getElementById('modelEditor');
    const modelSearch = document.getElementById('modelSearchInput');
    document.getElementById('toggleModelEditorBtn').addEventListener('click', () => {
      const opening = modelEditor.style.display !== 'block';
      if (opening) {
        modelSearch.value = '';
        renderModelCheckboxes('');
        modelEditor.style.display = 'block';
        document.getElementById('currentModelsDisplay').style.display = 'none';
        document.getElementById('toggleModelEditorBtn').textContent = '取消';
      } else {
        modelEditor.style.display = 'none';
        document.getElementById('currentModelsDisplay').style.display = 'block';
        document.getElementById('toggleModelEditorBtn').textContent = '编辑';
      }
    });
    document.getElementById('cancelModelEditBtn').addEventListener('click', () => {
      modelEditor.style.display = 'none';
      document.getElementById('currentModelsDisplay').style.display = 'block';
      document.getElementById('toggleModelEditorBtn').textContent = '编辑';
    });
    modelSearch.addEventListener('input', () => renderModelCheckboxes(modelSearch.value));
    document.getElementById('updateModelsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const selectedModels = Array.from(document.querySelectorAll('input[name="models"]:checked')).map((cb) => cb.value);
      try {
        const res = await fetch('/api/pools/' + encodeURIComponent(POOL_ID), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ allowedModels: selectedModels }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          poolData.allowedModels = selectedModels;
          renderModelsDisplay();
          modelEditor.style.display = 'none';
          document.getElementById('currentModelsDisplay').style.display = 'block';
          document.getElementById('toggleModelEditorBtn').textContent = '编辑';
          showToast('模型列表已更新', 'success');
        } else {
          showToast('更新失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('更新失败: ' + err.message, 'error');
      }
    });

    // 批量选择与操作
    function toggleSelectVisible(checked) {
      document.querySelectorAll('.js-row-cb').forEach((cb) => {
        const idx = Number(cb.getAttribute('data-index'));
        cb.checked = checked;
        if (checked) selectedIndices.add(idx);
        else selectedIndices.delete(idx);
        const row = document.getElementById('key-row-' + idx);
        if (row) row.classList.toggle('selected', checked);
      });
      syncBatchBar();
    }
    document.getElementById('selectAll').addEventListener('change', (e) => toggleSelectVisible(e.target.checked));
    document.getElementById('batchSelectAll').addEventListener('change', (e) => toggleSelectVisible(e.target.checked));

    document.getElementById('batchCopyBtn').addEventListener('click', () => {
      const list = [...selectedIndices].map((i) => poolData.geminiKeys[i]?.key).filter(Boolean);
      if (list.length === 0) return;
      copyText(list.join('\\n'), list.length + ' 个 Key');
    });

    document.getElementById('batchToggleBtn').addEventListener('click', async () => {
      if (selectedIndices.size === 0) return;
      const enabledCount = [...selectedIndices].filter((i) => poolData.geminiKeys[i]?.enabled).length;
      const toDisable = enabledCount >= selectedIndices.size / 2;
      if (!confirm('确定批量' + (toDisable ? '禁用' : '启用') + ' ' + selectedIndices.size + ' 个 Key？')) return;
      const updated = stripForUpdate(poolData.geminiKeys).map((k, i) =>
        selectedIndices.has(i) ? { ...k, enabled: !toDisable } : k
      );
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('批量操作完成', 'success');
          loadPoolDetail();
        } else {
          showToast('操作失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('操作失败: ' + err.message, 'error');
      }
    });

    document.getElementById('batchDeleteBtn').addEventListener('click', async () => {
      if (selectedIndices.size === 0) return;
      if (selectedIndices.size >= poolData.geminiKeys.length) {
        alert('池至少需要保留一个 API Key。');
        return;
      }
      if (!confirm('确定删除选中的 ' + selectedIndices.size + ' 个 Key？此操作不可撤销。')) return;
      const updated = stripForUpdate(poolData.geminiKeys.filter((_, i) => !selectedIndices.has(i)));
      try {
        const { res, data } = await saveKeysToPool(updated, 'keys');
        if (res.ok && data.success) {
          showToast('已删除 ' + selectedIndices.size + ' 个 Key', 'success');
          loadPoolDetail();
        } else {
          showToast('删除失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('删除失败: ' + err.message, 'error');
      }
    });

    document.getElementById('deleteDisabledBtn').addEventListener('click', async () => {
      const disabledKeys = poolData.geminiKeys.filter((k) => !k.enabled);
      if (disabledKeys.length === 0) { showToast('没有已禁用的 Key', 'success'); return; }
      const enabledKeys = poolData.geminiKeys.filter((k) => k.enabled);
      if (enabledKeys.length === 0) { alert('池至少需要保留一个 API Key。'); return; }
      if (!confirm('确定删除全部 ' + disabledKeys.length + ' 个已禁用的 Key？')) return;
      try {
        const { res, data } = await saveKeysToPool(stripForUpdate(enabledKeys), 'keys');
        if (res.ok && data.success) {
          showToast('已清理 ' + disabledKeys.length + ' 个禁用 Key', 'success');
          loadPoolDetail();
        } else {
          showToast('清理失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('清理失败: ' + err.message, 'error');
      }
    });

    loadPoolDetail();
  </script>
</body>
</html>`;
}
