// ==================== 请求日志页 UI ====================
// Frosted Glass 风格：仅展示请求元数据（时间/池/Key/协议/模型/状态码/重试/输入输出Token/耗时/错误摘要）

import {
  BRAND_MARK_SVG,
  ICONS,
  THEME_INIT_SCRIPT,
  FAVICON_LINKS_HTML,
  BASE_CSS,
  THEME_TOGGLE_JS,
} from './ui-theme.js';

export function generateLogsHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>请求日志 · Gemini Pool</title>
  ${FAVICON_LINKS_HTML}
  ${THEME_INIT_SCRIPT}
  <style>
    ${BASE_CSS}

    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
      margin-bottom: 4px;
    }
    .page-sub { font-size: 13px; color: var(--ink-secondary); }
    .head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .filter-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .select-input {
      height: 34px;
      padding: 0 10px;
      background: var(--surface-strong);
      color: var(--ink);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .search-input {
      height: 34px;
      width: 210px;
      padding: 0 11px;
      font-size: 13px;
    }

    .logs-panel { overflow-x: auto; }
    table {
      width: 100%;
      border-collapse: collapse;
      min-width: 860px;
      font-size: 13px;
    }
    th {
      text-align: left;
      padding: 11px 14px;
      background: var(--surface-subtle);
      color: var(--ink-muted);
      font-weight: 500;
      border-bottom: 1px solid var(--border);
      white-space: nowrap;
    }
    td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      vertical-align: middle;
      color: var(--ink);
    }
    tr:last-child td { border-bottom: none; }
    tbody tr { transition: background-color 0.12s var(--ease); }
    tbody tr:hover { background: var(--surface-hover); }

    .code-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-family: var(--font-mono);
      font-weight: 600;
      font-size: 12px;
      padding: 2px 7px;
      border-radius: 6px;
    }
    .cb-ok { background: var(--ok-soft); color: var(--ok); }
    .cb-429 { background: var(--warn-soft); color: var(--warn); }
    .cb-err { background: var(--danger-soft); color: var(--danger); }

    .proto-pill {
      font-size: 12px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
      white-space: nowrap;
    }
    .err-cell {
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--danger);
    }
    .muted { color: var(--ink-muted); }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .empty-row {
      text-align: center;
      padding: 48px 20px;
      color: var(--ink-muted);
    }

    .auto-toggle {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--ink-secondary);
      cursor: pointer;
      user-select: none;
    }
    .auto-toggle input { accent-color: var(--accent); cursor: pointer; }
    @media (max-width: 600px) {
      .hide-xs { display: none; }
      .search-input { width: 100%; }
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
        <span class="crumb-current">请求日志</span>
      </div>
      <nav class="topbar-nav" aria-label="主导航">
        <a href="/admin" class="nav-link">${ICONS.arrowLeft}<span class="hide-xs">概览</span></a>
        <a href="/admin/models" class="nav-link hide-xs">模型列表</a>
        <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
      </nav>
    </div>
  </header>

  <main class="container">
    <div class="page-head">
      <div>
        <h1 class="page-title">请求流水</h1>
        <p class="page-sub" id="logsSubtitle">仅记录元数据（不存对话正文），默认保留最近 500 条。</p>
      </div>
      <div class="head-actions">
        <label class="auto-toggle">
          <input type="checkbox" id="autoRefreshCb">
          <span>每 10s 自动刷新</span>
        </label>
        <button type="button" class="btn btn-secondary" id="refreshBtn">${ICONS.refresh}刷新</button>
        <button type="button" class="btn btn-danger" id="clearLogsBtn">${ICONS.trash}清空日志</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="filter-group">
        <select class="select-input" id="poolFilter" aria-label="筛选池">
          <option value="">全部池</option>
        </select>
        <select class="select-input" id="statusFilter" aria-label="筛选状态">
          <option value="all">全部状态</option>
          <option value="ok">成功 (2xx)</option>
          <option value="429">限流 (429)</option>
          <option value="5xx">上游故障 (5xx)</option>
          <option value="error">全部错误</option>
        </select>
        <select class="select-input" id="protocolFilter" aria-label="筛选协议">
          <option value="all">全部协议</option>
          <option value="openai">OpenAI 兼容</option>
          <option value="gemini">原生 Gemini</option>
        </select>
      </div>
      <input type="text" class="input search-input" id="modelFilter" placeholder="搜索模型名称...">
    </div>

    <section class="panel logs-panel">
      <table>
        <thead>
          <tr>
            <th>时间</th>
            <th>池 / Key</th>
            <th>协议</th>
            <th>模型</th>
            <th>状态</th>
            <th>重试</th>
            <th>输入 / 输出 / 总 Token</th>
            <th>耗时</th>
            <th>错误摘要</th>
          </tr>
        </thead>
        <tbody id="logsBody">
          <tr><td colspan="9" class="empty-row">正在加载请求日志...</td></tr>
        </tbody>
      </table>
    </section>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    let poolNames = {};
    let autoTimer = null;
    let searchDebounce = null;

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

    function fmtTime(ts) {
      if (!ts) return '-';
      const d = new Date(Number(ts));
      const p = (n) => String(n).padStart(2, '0');
      return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    }

    function fmtNum(n) { return Number(n || 0).toLocaleString(); }

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2400);
    }

    async function loadPools() {
      try {
        const res = await fetch('/api/pools');
        const data = await res.json();
        if (!res.ok || !data.success) return;
        const sel = document.getElementById('poolFilter');
        const params = new URLSearchParams(window.location.search);
        const presetPool = params.get('poolId') || '';
        for (const p of (data.pools || [])) {
          poolNames[p.id] = p.name || p.id;
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = p.name || p.id;
          if (presetPool === p.id) opt.selected = true;
          sel.appendChild(opt);
        }
      } catch {}
    }

    async function loadLogs() {
      const qs = new URLSearchParams();
      const poolId = document.getElementById('poolFilter').value;
      const status = document.getElementById('statusFilter').value;
      const protocol = document.getElementById('protocolFilter').value;
      const model = document.getElementById('modelFilter').value.trim();
      if (poolId) qs.set('poolId', poolId);
      if (status && status !== 'all') qs.set('status', status);
      if (protocol && protocol !== 'all') qs.set('protocol', protocol);
      if (model) qs.set('model', model);
      qs.set('limit', '120');

      try {
        const res = await fetch('/api/logs?' + qs.toString());
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || ('HTTP ' + res.status));
        const logs = Array.isArray(data.logs) ? data.logs : [];
        document.getElementById('logsSubtitle').textContent =
          '当前显示 ' + logs.length + ' 条记录（仅元数据，不含对话正文）。';
        renderLogs(logs);
      } catch (err) {
        document.getElementById('logsBody').innerHTML =
          '<tr><td colspan="9" class="empty-row" style="color:var(--danger);">加载失败: ' + escapeHtml(err.message) + '</td></tr>';
      }
    }

    function renderLogs(logs) {
      const tbody = document.getElementById('logsBody');
      if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-row">暂无匹配的请求记录</td></tr>';
        return;
      }
      tbody.innerHTML = logs.map((r) => {
        const code = Number(r.status_code || 0);
        const cbClass = code >= 200 && code < 300 ? 'cb-ok' : (code === 429 ? 'cb-429' : 'cb-err');
        const pName = escapeHtml(poolNames[r.pool_id] || r.pool_id);
        const protoLabel = r.protocol === 'gemini' ? 'Gemini' : 'OpenAI';
        const streamLabel = r.is_stream ? ' · 流式' : '';
        const tokenText = fmtNum(r.prompt_tokens) + ' / ' + fmtNum(r.completion_tokens) + ' / <strong>' + fmtNum(r.total_tokens) + '</strong>';
        const err = r.error_summary ? escapeHtml(r.error_summary) : '<span class="muted">-</span>';
        return (
          '<tr>' +
            '<td class="num muted">' + fmtTime(r.timestamp) + '</td>' +
            '<td><div style="font-weight:500;">' + pName + '</div><div class="mono muted" style="font-size:12px;">' + escapeHtml(r.key_id) + '</div></td>' +
            '<td><span class="proto-pill">' + protoLabel + streamLabel + '</span></td>' +
            '<td class="mono" style="font-size:12.5px;">' + escapeHtml(r.model) + '</td>' +
            '<td><span class="code-badge ' + cbClass + '">' + (code || 'ERR') + '</span></td>' +
            '<td class="num">' + Number(r.attempts || 1) + '</td>' +
            '<td class="num">' + tokenText + '</td>' +
            '<td class="num">' + fmtNum(r.latency_ms) + ' ms</td>' +
            '<td class="err-cell" title="' + escapeHtml(r.error_summary || '') + '">' + err + '</td>' +
          '</tr>'
        );
      }).join('');
    }

    document.getElementById('poolFilter').addEventListener('change', loadLogs);
    document.getElementById('statusFilter').addEventListener('change', loadLogs);
    document.getElementById('protocolFilter').addEventListener('change', loadLogs);
    document.getElementById('modelFilter').addEventListener('input', () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(loadLogs, 220);
    });
    document.getElementById('refreshBtn').addEventListener('click', loadLogs);

    document.getElementById('autoRefreshCb').addEventListener('change', (e) => {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
      if (e.target.checked) autoTimer = setInterval(loadLogs, 10000);
    });

    document.getElementById('clearLogsBtn').addEventListener('click', async () => {
      const poolId = document.getElementById('poolFilter').value;
      const msg = poolId ? '确定清空该池的请求流水日志？' : '确定清空全部请求流水日志？';
      if (!confirm(msg)) return;
      try {
        const url = poolId ? '/api/logs?poolId=' + encodeURIComponent(poolId) : '/api/logs';
        const res = await fetch(url, { method: 'DELETE' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast('已清空 ' + (data.cleared || 0) + ' 条日志', 'success');
          loadLogs();
        } else {
          showToast('清空失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('清空失败: ' + err.message, 'error');
      }
    });

    (async () => {
      await loadPools();
      await loadLogs();
    })();
  </script>
</body>
</html>`;
}
