// ==================== 模型列表浏览页 UI ====================
// Frosted Glass 风格：搜索、分类筛选、Token 上下限、支持方法、一键复制模型 ID、强制刷新缓存

import {
  BRAND_MARK_SVG,
  ICONS,
  THEME_INIT_SCRIPT,
  FAVICON_LINKS_HTML,
  BASE_CSS,
  THEME_TOGGLE_JS,
} from './ui-theme.js';

export function generateModelsHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>模型列表 · Gemini Pool</title>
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
    .page-sub {
      font-size: 13px;
      color: var(--ink-secondary);
    }
    .head-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* 连续指标条 */
    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      margin-bottom: 18px;
      overflow: hidden;
    }
    .metric-cell {
      padding: 15px 18px;
      border-right: 1px solid var(--border);
      min-width: 0;
    }
    .metric-cell:last-child { border-right: none; }
    .metric-name {
      font-size: 13px;
      color: var(--ink-muted);
      margin-bottom: 4px;
    }
    .metric-num {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink);
      line-height: 1.2;
    }

    /* 工具栏 */
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .search-wrap {
      position: relative;
      flex: 1;
      min-width: 220px;
      max-width: 360px;
    }
    .search-wrap .input {
      height: 36px;
      padding-left: 12px;
      font-size: 13px;
    }
    .segmented {
      display: inline-flex;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-radius: 10px;
      padding: 3px;
      gap: 2px;
      flex-wrap: wrap;
    }
    .seg-btn {
      height: 28px;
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

    /* 模型卡片网格 */
    .models-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 14px;
    }
    .model-card {
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .model-card:hover {
      border-color: var(--glass-border);
      box-shadow: var(--glass-shadow-hover);
      transform: translateY(-1.5px);
    }
    .model-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .model-id {
      font-family: var(--font-mono);
      font-size: 14px;
      font-weight: 600;
      color: var(--ink);
      word-break: break-all;
      line-height: 1.35;
    }
    .model-display {
      font-size: 13px;
      color: var(--ink-secondary);
      margin-top: 2px;
    }
    .copy-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink-muted);
      border-radius: 7px;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 0.15s var(--ease), color 0.15s var(--ease), border-color 0.15s var(--ease);
    }
    .copy-inline:hover {
      background: var(--surface-subtle);
      border-color: var(--border);
      color: var(--ink);
    }
    .copy-inline.copied { color: var(--ok); }
    .tier-pill {
      font-size: 12px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .tier-pill.free { background: var(--ok-soft); color: var(--ok); }
    .tier-pill.paid { background: var(--surface-subtle); color: var(--ink-muted); border: 1px solid var(--border); }
    .model-desc {
      font-size: 13px;
      color: var(--ink-secondary);
      line-height: 1.48;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .model-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding-top: 10px;
      margin-top: auto;
      border-top: 1px solid var(--border);
      font-size: 13px;
      color: var(--ink-muted);
    }
    .limit-pair {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-variant-numeric: tabular-nums;
    }
    .limit-pair strong {
      color: var(--ink);
      font-weight: 600;
    }
    .methods-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .method-pill {
      font-family: var(--font-mono);
      font-size: 12px;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
    }
    .method-pill.gen {
      color: var(--accent);
      background: var(--accent-soft);
      border-color: transparent;
    }
    .method-pill.emb {
      color: var(--ok);
      background: var(--ok-soft);
      border-color: transparent;
    }

    .loading-state, .empty-state {
      padding: 56px 20px;
      text-align: center;
      color: var(--ink-secondary);
      font-size: 14px;
    }
    .error-box {
      display: none;
      padding: 14px 16px;
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: var(--radius);
      margin-bottom: 16px;
      font-size: 13px;
    }

    @media (max-width: 720px) {
      .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric-cell:nth-child(2) { border-right: none; }
      .metric-cell:nth-child(-n+2) { border-bottom: 1px solid var(--border); }
      .models-grid { grid-template-columns: 1fr; }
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
        <span class="crumb-current">模型列表</span>
      </div>
      <nav class="topbar-nav" aria-label="主导航">
        <a href="/admin" class="nav-link">${ICONS.arrowLeft}<span class="hide-xs">概览</span></a>
        <a href="/v1/models" class="nav-link hide-xs" target="_blank">JSON ${ICONS.external}</a>
        <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
      </nav>
    </div>
  </header>

  <main class="container">
    <div class="page-head">
      <div>
        <h1 class="page-title">可用模型</h1>
        <p class="page-sub" id="cacheSubtitle">动态拉取自 Google Gemini API，缓存 1 小时。</p>
      </div>
      <div class="head-actions">
        <a href="/v1/models" class="btn btn-secondary" target="_blank">${ICONS.external}OpenAI JSON</a>
        <button type="button" class="btn btn-secondary" id="syncFreeBtn">${ICONS.refresh}同步免费清单</button>
        <button type="button" class="btn btn-primary" id="forceRefreshBtn">${ICONS.refresh}刷新模型</button>
      </div>
    </div>

    <div class="error-box" id="errorBox" role="alert"></div>

    <section class="panel metrics-strip" aria-label="模型统计">
      <div class="metric-cell">
        <div class="metric-name">模型总数</div>
        <div class="metric-num tnum" id="statTotal">-</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">Gemini 系列</div>
        <div class="metric-num tnum" id="statGemini">-</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">Gemma 系列</div>
        <div class="metric-num tnum" id="statGemma">-</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">TTS / 嵌入 / 其他</div>
        <div class="metric-num tnum" id="statOther">-</div>
      </div>
    </section>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="按模型类型筛选">
        <button type="button" class="seg-btn active" data-cat="all">全部</button>
        <button type="button" class="seg-btn" data-cat="free">仅免费</button>
        <button type="button" class="seg-btn" data-cat="gemini">Gemini</button>
        <button type="button" class="seg-btn" data-cat="gemma">Gemma</button>
        <button type="button" class="seg-btn" data-cat="tts">TTS 语音</button>
        <button type="button" class="seg-btn" data-cat="embed">嵌入</button>
        <button type="button" class="seg-btn" data-cat="other">其他</button>
      </div>
      <div class="search-wrap">
        <input type="text" class="input" id="searchInput" placeholder="搜索模型 ID 或名称...">
      </div>
    </div>

    <div id="loading" class="panel loading-state">正在从上游加载模型列表...</div>
    <div id="modelsGrid" class="models-grid" style="display: none;"></div>
    <div id="emptyState" class="panel empty-state" style="display: none;">没有匹配的模型</div>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    const COPY_ICON = ${JSON.stringify(ICONS.copy)};
    const CHECK_ICON = ${JSON.stringify(ICONS.check)};
    let allModels = [];
    let activeCat = 'all';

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

    function fmtTokens(n) {
      const num = Number(n || 0);
      if (!num) return '-';
      if (num >= 1000000) return (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1) + 'M';
      if (num >= 1000) return (num / 1000).toFixed(num % 1000 === 0 ? 0 : 1) + 'K';
      return String(num);
    }

    function classifyModel(m) {
      const id = String(m.id || '').toLowerCase();
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      if (id.includes('tts')) return 'tts';
      if (id.includes('embed') || (methods.includes('embedContent') && !methods.includes('generateContent'))) return 'embed';
      if (id.startsWith('gemma')) return 'gemma';
      if (id.startsWith('gemini')) return 'gemini';
      return 'other';
    }

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2200);
    }

    function copyText(text, label, btn) {
      const done = () => {
        showToast('已复制 ' + label, 'success');
        if (btn) {
          btn.innerHTML = CHECK_ICON;
          btn.classList.add('copied');
          setTimeout(() => { btn.innerHTML = COPY_ICON; btn.classList.remove('copied'); }, 1400);
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { showToast('复制失败', 'error'); }
          document.body.removeChild(ta);
        });
      }
    }

    function updateStats() {
      let gemini = 0, gemma = 0, other = 0;
      for (const m of allModels) {
        const cat = classifyModel(m);
        if (cat === 'gemini') gemini++;
        else if (cat === 'gemma') gemma++;
        else other++;
      }
      document.getElementById('statTotal').textContent = allModels.length;
      document.getElementById('statGemini').textContent = gemini;
      document.getElementById('statGemma').textContent = gemma;
      document.getElementById('statOther').textContent = other;
    }

    function renderModels() {
      const q = document.getElementById('searchInput').value.trim().toLowerCase();
      const filtered = allModels.filter((m) => {
        const cat = classifyModel(m);
        if (activeCat === 'free' && !m.isFree) return false;
        if (activeCat !== 'all' && activeCat !== 'free' && cat !== activeCat) return false;
        if (!q) return true;
        return (
          String(m.id || '').toLowerCase().includes(q) ||
          String(m.displayName || '').toLowerCase().includes(q) ||
          String(m.description || '').toLowerCase().includes(q)
        );
      });

      const grid = document.getElementById('modelsGrid');
      const empty = document.getElementById('emptyState');
      document.getElementById('loading').style.display = 'none';

      if (filtered.length === 0) {
        grid.style.display = 'none';
        empty.style.display = 'block';
        return;
      }

      empty.style.display = 'none';
      grid.style.display = 'grid';

      grid.innerHTML = filtered.map((m) => {
        const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
        const idSafe = escapeHtml(m.id);
        const nameSafe = escapeHtml(m.displayName || m.id);
        const descSafe = escapeHtml(m.description || '');
        const hasLimits = Number(m.inputTokenLimit) > 0 || Number(m.outputTokenLimit) > 0;

        const methodsHtml = methods.slice(0, 4).map((mt) => {
          const cls = mt === 'generateContent' ? 'gen' : (mt === 'embedContent' ? 'emb' : '');
          return '<span class="method-pill ' + cls + '">' + escapeHtml(mt) + '</span>';
        }).join('');

        return (
          '<article class="panel model-card">' +
            '<div class="model-top">' +
              '<div style="min-width:0;">' +
                '<div class="model-id">' + idSafe + '</div>' +
                (m.displayName && m.displayName !== m.id ? '<div class="model-display">' + nameSafe + '</div>' : '') +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                '<span class="tier-pill ' + (m.isFree ? 'free' : 'paid') + '">' + (m.isFree ? '免费' : '付费') + '</span>' +
                '<button type="button" class="copy-inline js-copy-model" data-id="' + idSafe + '" title="复制模型 ID" aria-label="复制模型 ID">' + COPY_ICON + '</button>' +
              '</div>' +
            '</div>' +
            (descSafe ? '<p class="model-desc" title="' + descSafe + '">' + descSafe + '</p>' : '') +
            '<div class="model-meta">' +
              '<div class="methods-row">' + methodsHtml + '</div>' +
              (hasLimits
                ? '<div class="limit-pair"><span>输入 <strong>' + fmtTokens(m.inputTokenLimit) + '</strong></span><span>输出 <strong>' + fmtTokens(m.outputTokenLimit) + '</strong></span></div>'
                : '') +
            '</div>' +
          '</article>'
        );
      }).join('');

      grid.querySelectorAll('.js-copy-model').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id') || '';
          copyText(id, id, btn);
        });
      });
    }

    async function loadModels(forceRefresh = false) {
      const errBox = document.getElementById('errorBox');
      const refreshBtn = document.getElementById('forceRefreshBtn');
      errBox.style.display = 'none';
      refreshBtn.disabled = true;

      try {
        const url = forceRefresh ? '/api/models/details?refresh=1' : '/api/models/details';
        const res = await fetch(url);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.message || ('HTTP ' + res.status));
        }
        allModels = Array.isArray(data.models) ? data.models : [];
        allModels.sort((a, b) => String(a.id).localeCompare(String(b.id)));
        updateStats();
        renderModels();

        const cs = data.cache || {};
        const fm = data.freeTierMeta || {};
        const syncDesc = fm.isAutoSynced
          ? '官方 pricing.md 已自动同步（' + fm.officialFreeCount + ' 免费 / ' + fm.officialPaidCount + ' 付费' + (fm.learnedPaidCount > 0 ? ' · 运行时识别 ' + fm.learnedPaidCount : '') + '）'
          : '当前使用内置基线清单（点击右侧同步最新官方文档）';
        const ageSec = cs.cacheAge !== null && cs.cacheAge !== undefined ? Math.floor(cs.cacheAge / 1000) : null;
        document.getElementById('cacheSubtitle').textContent =
          '共 ' + allModels.length + ' 个模型（' + (data.freeTierCount ?? '-') + ' 个免费）· ' + syncDesc +
          (forceRefresh ? ' · 已刷新' : (ageSec !== null ? ' · 缓存 ' + (ageSec < 60 ? ageSec + 's' : Math.floor(ageSec / 60) + 'm') : ''));
        if (forceRefresh) showToast('已刷新 ' + allModels.length + ' 个模型', 'success');
      } catch (err) {
        document.getElementById('loading').style.display = 'none';
        errBox.textContent = '加载模型列表失败: ' + err.message;
        errBox.style.display = 'block';
      } finally {
        refreshBtn.disabled = false;
      }
    }

    document.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.getAttribute('data-cat') || 'all';
        document.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('active', b === btn));
        renderModels();
      });
    });

    document.getElementById('searchInput').addEventListener('input', renderModels);
    document.getElementById('forceRefreshBtn').addEventListener('click', () => loadModels(true));
    document.getElementById('syncFreeBtn').addEventListener('click', async () => {
      const btn = document.getElementById('syncFreeBtn');
      btn.disabled = true;
      try {
        const res = await fetch('/api/models/sync-free', { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(data.message || '免费清单已同步', 'success');
          await loadModels(false);
        } else {
          showToast('同步失败: ' + (data.message || res.status), 'error');
        }
      } catch (err) {
        showToast('同步失败: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    loadModels(false);
  </script>
</body>
</html>`;
}
