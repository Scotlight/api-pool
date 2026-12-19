// ==================== 管理后台 UI：登录页与控制面板 ====================
// Precision Console 设计风格，无紫色渐变/无装饰表情/真实指标与冷却分布条

import {
  obfuscateKey,
  escapeHtml,
  formatNumber,
  getNextPacificMidnightMs,
  formatResetTimes,
} from './utils.js';
import {
  BRAND_MARK_SVG,
  ICONS,
  THEME_INIT_SCRIPT,
  FAVICON_LINKS_HTML,
  BASE_CSS,
  THEME_TOGGLE_JS,
} from './ui-theme.js';

const KEY_STATUS_META = {
  healthy: { label: '正常', dotClass: 'dot-healthy', textClass: 'txt-ok' },
  short_cooldown: { label: '短冷却', dotClass: 'dot-short', textClass: 'txt-warn' },
  daily_exhausted: { label: '今日耗尽', dotClass: 'dot-daily', textClass: 'txt-danger' },
  auth_error: { label: '鉴权错误', dotClass: 'dot-auth', textClass: 'txt-auth' },
  disabled: { label: '已禁用', dotClass: 'dot-disabled', textClass: 'txt-off' },
};

function getKeyStatusCounts(pool) {
  const cs = pool.cooldownSummary || {};
  const keys = Array.isArray(pool.geminiKeys) ? pool.geminiKeys : [];
  const counted = {
    healthy: 0,
    short_cooldown: 0,
    daily_exhausted: 0,
    auth_error: 0,
    disabled: 0,
  };
  for (const k of keys) {
    const st = k.status || (k.enabled ? 'healthy' : 'disabled');
    if (Object.prototype.hasOwnProperty.call(counted, st)) counted[st] += 1;
    else counted.healthy += 1;
  }
  return {
    total: cs.total ?? keys.length,
    healthy: cs.healthy ?? counted.healthy,
    short_cooldown: cs.shortCooldown ?? cs.short_cooldown ?? counted.short_cooldown,
    daily_exhausted: cs.dailyExhausted ?? cs.daily_exhausted ?? counted.daily_exhausted,
    auth_error: cs.authError ?? cs.auth_error ?? counted.auth_error,
    disabled: cs.disabled ?? counted.disabled,
  };
}

function renderHealthBar(counts) {
  const total = Math.max(1, counts.total || 0);
  const parts = [
    ['healthy', 'seg-healthy', counts.healthy],
    ['short_cooldown', 'seg-short', counts.short_cooldown],
    ['daily_exhausted', 'seg-daily', counts.daily_exhausted],
    ['auth_error', 'seg-auth', counts.auth_error],
    ['disabled', 'seg-disabled', counts.disabled],
  ].filter(([, , n]) => n > 0);
  if (parts.length === 0) return '<div class="health-bar"></div>';
  return `<div class="health-bar" role="img" aria-label="Key 状态分布">${parts
    .map(([key, cls, n]) => {
      const pct = ((n / total) * 100).toFixed(2);
      return `<div class="health-seg ${cls}" style="width:${pct}%" title="${KEY_STATUS_META[key].label}: ${n}"></div>`;
    })
    .join('')}</div>`;
}

// ==================== 登录页 ====================
const loginHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>登录 · Gemini Pool</title>
  ${FAVICON_LINKS_HTML}
  ${THEME_INIT_SCRIPT}
  <style>
    ${BASE_CSS}
    body {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .login-shell {
      width: 100%;
      max-width: 382px;
      padding: 36px 32px;
      border-radius: 22px;
    }
    .login-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 24px;
    }
    .login-brand-name {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    h1 {
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.025em;
      margin-bottom: 6px;
    }
    .login-desc {
      color: var(--ink-secondary);
      font-size: 14px;
      margin-bottom: 22px;
    }
    .field-label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--ink-secondary);
      margin-bottom: 6px;
    }
    .pw-wrap {
      position: relative;
      margin-bottom: 16px;
    }
    .pw-wrap .input { padding-right: 40px; height: 40px; }
    .pw-toggle {
      position: absolute;
      top: 50%;
      right: 6px;
      transform: translateY(-50%);
      width: 28px;
      height: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: none;
      border-radius: 6px;
      color: var(--ink-muted);
      cursor: pointer;
    }
    .pw-toggle:hover { color: var(--ink); background: var(--surface-subtle); }
    .login-submit { width: 100%; height: 40px; font-size: 14px; font-weight: 600; }
    .error-box {
      display: none;
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: var(--radius-sm);
      padding: 9px 12px;
      font-size: 13px;
      margin-bottom: 14px;
    }
    .login-footer {
      margin-top: 20px;
      padding-top: 14px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      color: var(--ink-muted);
    }
  </style>
</head>
<body>
  <main class="panel login-shell">
    <div class="login-brand">
      <span class="brand-icon">${BRAND_MARK_SVG}</span>
      <span class="login-brand-name">Gemini Pool</span>
    </div>
    <h1>登录控制台</h1>
    <p class="login-desc">输入管理员密码以访问多池与配额监控。</p>
    <div class="error-box" id="error" role="alert"></div>
    <form id="loginForm">
      <label class="field-label" for="password">管理密码</label>
      <div class="pw-wrap">
        <input class="input" type="password" id="password" placeholder="请输入 ADMIN_PASSWORD" autocomplete="current-password" autofocus required>
        <button type="button" class="pw-toggle" id="pwToggle" aria-label="显示密码">${ICONS.eye}</button>
      </div>
      <button type="submit" class="btn btn-primary login-submit">进入控制台</button>
    </form>
    <div class="login-footer">
      <span>Cloudflare Workers · D1</span>
      <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
    </div>
  </main>

  <script>
    ${THEME_TOGGLE_JS}
    const pwInput = document.getElementById('password');
    const pwToggle = document.getElementById('pwToggle');
    const eyeSvg = ${JSON.stringify(ICONS.eye)};
    const eyeOffSvg = ${JSON.stringify(ICONS.eyeOff)};
    pwToggle.addEventListener('click', () => {
      const showing = pwInput.type === 'text';
      pwInput.type = showing ? 'password' : 'text';
      pwToggle.innerHTML = showing ? eyeSvg : eyeOffSvg;
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = pwInput.value;
      const btn = e.target.querySelector('button[type="submit"]');
      const errorEl = document.getElementById('error');
      errorEl.style.display = 'none';
      btn.textContent = '验证中...';
      btn.disabled = true;

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success !== false) {
          window.location.href = '/admin';
        } else {
          errorEl.textContent = data.message || '密码错误';
          errorEl.style.display = 'block';
          pwInput.focus();
        }
      } catch (err) {
        errorEl.textContent = '网络错误: ' + err.message;
        errorEl.style.display = 'block';
      } finally {
        btn.textContent = '进入控制台';
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;

export function generateLoginHTML() {
  return loginHtml;
}

// ==================== 控制面板 ====================
export function generateDashboardHTML(pools = [], summaryMetrics = null) {
  const safePools = Array.isArray(pools) ? pools : [];
  const totalPools = safePools.length;
  const enabledPools = safePools.filter((p) => p.enabled).length;
  const totalKeys = safePools.reduce((sum, p) => sum + (p.geminiKeys?.length || 0), 0);
  const enabledKeys = safePools.reduce(
    (sum, p) => sum + (p.geminiKeys?.filter((k) => k.enabled).length || 0),
    0
  );

  const sm = summaryMetrics || {};
  const rpm = Number(sm.rpm ?? 0);
  const rpd = Number(sm.rpd ?? 0);
  const tpm = Number(sm.tpm ?? 0);
  const tpd = Number(sm.tpd ?? 0);
  const totalRequests = Number(sm.totalRequests ?? 0);
  const successRequests = Number(sm.successRequests ?? 0);
  const totalTokens = Number(sm.totalTokens ?? 0);
  const promptTokens = Number(sm.promptTokens ?? 0);
  const completionTokens = Number(sm.completionTokens ?? 0);
  const avgLatencyMs = Number(sm.avgLatencyMs ?? 0);
  const modelStats = Array.isArray(sm.modelStats) ? sm.modelStats : [];
  const successRate = totalRequests > 0 ? ((successRequests / totalRequests) * 100).toFixed(1) : '100.0';
  const hourlyData = Array.isArray(sm.hourly) ? sm.hourly : [];
  const nextReset = sm.nextPacificReset || formatResetTimes(getNextPacificMidnightMs());

  let globalHealthy = 0;
  let globalShort = 0;
  let globalDaily = 0;
  let globalAuth = 0;
  let globalDisabled = 0;

  const poolsHtml = safePools
    .map((pool) => {
      const counts = getKeyStatusCounts(pool);
      globalHealthy += counts.healthy;
      globalShort += counts.short_cooldown;
      globalDaily += counts.daily_exhausted;
      globalAuth += counts.auth_error;
      globalDisabled += counts.disabled;

      const coolingCount = counts.short_cooldown + counts.daily_exhausted + counts.auth_error;
      const pm = pool.metrics || {};
      const poolRpm = Number(pm.rpm ?? 0);
      const poolRpd = Number(pm.rpd ?? 0);
      const poolTokens = Number(pm.totalTokens ?? 0);
      const keys = Array.isArray(pool.geminiKeys) ? pool.geminiKeys : [];

      const poolIdSafe = escapeHtml(pool.id);
      const poolNameSafe = escapeHtml(pool.name || '未命名池');
      const poolDescSafe = escapeHtml(pool.description || '');
      const poolAuthMasked = escapeHtml(obfuscateKey(pool.authKey));
      const poolAuthAttr = escapeHtml(pool.authKey || '');

      const legendParts = [
        `<span class="lg-item"><i class="dot dot-healthy"></i>正常 <strong class="tnum">${counts.healthy}</strong></span>`,
      ];
      if (counts.short_cooldown > 0) {
        legendParts.push(`<span class="lg-item"><i class="dot dot-short"></i>短冷却 <strong class="tnum">${counts.short_cooldown}</strong></span>`);
      }
      if (counts.daily_exhausted > 0) {
        legendParts.push(`<span class="lg-item"><i class="dot dot-daily"></i>耗尽 <strong class="tnum">${counts.daily_exhausted}</strong></span>`);
      }
      if (counts.auth_error > 0) {
        legendParts.push(`<span class="lg-item"><i class="dot dot-auth"></i>鉴权异常 <strong class="tnum">${counts.auth_error}</strong></span>`);
      }
      if (counts.disabled > 0) {
        legendParts.push(`<span class="lg-item"><i class="dot dot-disabled"></i>禁用 <strong class="tnum">${counts.disabled}</strong></span>`);
      }

      const keysPreviewHtml = keys.length > 0
        ? `<div class="preview-table">
            ${keys
              .map((k, i) => {
                const st = k.status || (k.enabled ? 'healthy' : 'disabled');
                const meta = KEY_STATUS_META[st] || KEY_STATUS_META.healthy;
                return `<div class="preview-row">
                  <span class="preview-name">${escapeHtml(k.name || `Key ${i + 1}`)}</span>
                  <code class="mono preview-key">${escapeHtml(obfuscateKey(k.key))}</code>
                  <span class="status-cell ${meta.textClass}"><i class="dot ${meta.dotClass}"></i>${meta.label}</span>
                </div>`;
              })
              .join('')}
          </div>`
        : '<div class="preview-empty">暂无 API Key</div>';

      return `
        <article class="panel pool-row-card">
          <div class="pool-main">
            <div class="pool-top">
              <div class="pool-identity">
                <a class="pool-title" href="/admin/pools/${encodeURIComponent(pool.id)}">${poolNameSafe}</a>
                <span class="tier-badge ${pool.tier === 'free' ? 'free' : ''}">${pool.tier === 'free' ? '免费层级' : '付费层级'}</span>
                <span class="pool-state ${pool.enabled ? 'txt-ok' : 'txt-off'}">
                  <i class="dot ${pool.enabled ? 'dot-healthy' : 'dot-disabled'}"></i>${pool.enabled ? '运行中' : '已停用'}
                </span>
                <span class="mono pool-id">${poolIdSafe}</span>
              </div>
              <div class="pool-actions">
                ${coolingCount > 0 ? `<button type="button" class="btn btn-warn btn-sm js-clear-cooldown" data-pool-id="${poolIdSafe}" data-pool-name="${poolNameSafe}">${ICONS.refresh}解除冷却 (${coolingCount})</button>` : ''}
                <a href="/admin/pools/${encodeURIComponent(pool.id)}" class="btn btn-secondary btn-sm">管理</a>
                <button type="button" class="btn btn-ghost btn-icon js-delete-pool" data-pool-id="${poolIdSafe}" data-pool-name="${poolNameSafe}" title="删除池" aria-label="删除池">${ICONS.trash}</button>
              </div>
            </div>

            ${pool.description ? `<p class="pool-desc">${poolDescSafe}</p>` : ''}

            <div class="pool-meta-grid">
              <div class="pool-health-col">
                ${renderHealthBar(counts)}
                <div class="health-legend">${legendParts.join('')}</div>
              </div>

              <div class="pool-inline-stats">
                <div class="inline-stat">
                  <span class="inline-stat-label">Auth Key</span>
                  <span class="inline-key-wrap">
                    <code class="mono">${poolAuthMasked}</code>
                    <button type="button" class="copy-inline js-copy" data-copy="${poolAuthAttr}" data-copy-label="Auth Key" title="复制 Auth Key" aria-label="复制 Auth Key">${ICONS.copy}</button>
                  </span>
                </div>
                <div class="inline-stat">
                  <span class="inline-stat-label">RPM / RPD</span>
                  <span class="inline-stat-val tnum">${formatNumber(poolRpm)} / ${formatNumber(poolRpd)}</span>
                </div>
                <div class="inline-stat">
                  <span class="inline-stat-label">Tokens</span>
                  <span class="inline-stat-val tnum">${formatNumber(poolTokens)}</span>
                </div>
                <div class="inline-stat">
                  <span class="inline-stat-label">Keys</span>
                  <span class="inline-stat-val tnum">${counts.total}${Array.isArray(pool.allowedModels) && pool.allowedModels.length > 0 ? ` · 限 ${pool.allowedModels.length} 模型` : ''}</span>
                </div>
              </div>
            </div>

            <details class="pool-details">
              <summary>展开 Key 预览（${counts.total}，已脱敏）</summary>
              ${keysPreviewHtml}
            </details>
          </div>
        </article>`;
    })
    .join('');

  const globalCounts = {
    total: totalKeys,
    healthy: globalHealthy,
    short_cooldown: globalShort,
    daily_exhausted: globalDaily,
    auth_error: globalAuth,
    disabled: globalDisabled,
  };

  const safePayload = JSON.stringify({
    hourly: hourlyData,
    statusCounts: globalCounts,
    nextResetEpochMs: nextReset.epochMs || 0,
  }).replace(/</g, '\\u003c');

  const maxModelTokens = Math.max(1, ...modelStats.map((m) => Number(m.total_tokens || 0)));
  const maxModelReqs = Math.max(1, ...modelStats.map((m) => Number(m.total_requests || 0)));
  const modelStatsHtml = modelStats.length > 0
    ? modelStats.map((ms) => {
        const reqs = Number(ms.total_requests || 0);
        const ok = Number(ms.success_requests || 0);
        const rate = reqs > 0 ? ((ok / reqs) * 100).toFixed(1) : '100.0';
        const pt = Number(ms.prompt_tokens || 0);
        const ct = Number(ms.completion_tokens || 0);
        const tt = Number(ms.total_tokens || 0);
        const avgMs = reqs > 0 ? Math.round(Number(ms.total_latency_ms || 0) / reqs) : 0;
        const pct = maxModelTokens > 1 ? Math.max(3, Math.round((tt / maxModelTokens) * 100)) : Math.max(3, Math.round((reqs / maxModelReqs) * 100));
        return `<div class="ms-row">
          <div class="ms-main">
            <span class="mono ms-model">${escapeHtml(ms.model)}</span>
            <div class="ms-bar-track"><div class="ms-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="ms-nums tnum">
            <span><strong>${formatNumber(tt)}</strong> tok <small class="muted">(${formatNumber(pt)}/${formatNumber(ct)})</small></span>
            <span>${formatNumber(reqs)} 次</span>
            <span>${rate}%</span>
            <span>${formatNumber(avgMs)} ms</span>
          </div>
        </div>`;
      }).join('')
    : '<div class="preview-empty">暂无按模型统计记录（发起请求后自动累计）</div>';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>控制面板 · Gemini Pool</title>
  ${FAVICON_LINKS_HTML}
  ${THEME_INIT_SCRIPT}
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    ${BASE_CSS}

    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
      margin-bottom: 4px;
    }
    .reset-meta {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--ink-secondary);
      font-size: 13px;
      flex-wrap: wrap;
    }
    .reset-meta svg { color: var(--ink-muted); }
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
    }

    /* 单一连续指标条 */
    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      margin-bottom: 20px;
      overflow: hidden;
    }
    .metric-cell {
      padding: 16px 18px;
      border-right: 1px solid var(--border);
      min-width: 0;
    }
    .metric-cell:last-child { border-right: none; }
    .metric-name {
      font-size: 13px;
      color: var(--ink-muted);
      margin-bottom: 6px;
      white-space: nowrap;
    }
    .metric-num {
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink);
      line-height: 1.15;
    }
    .metric-hint {
      font-size: 13px;
      color: var(--ink-muted);
      margin-top: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* 图表与全局健康度 */
    .analytics-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
      gap: 16px;
      margin-bottom: 28px;
    }
    .analytics-card {
      padding: 18px 20px;
    }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 14px;
      gap: 12px;
    }
    .card-head h2 {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .card-sub {
      font-size: 13px;
      color: var(--ink-muted);
    }
    .chart-box {
      position: relative;
      height: 180px;
    }
    .chart-empty {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      color: var(--ink-muted);
      pointer-events: none;
    }
    .global-health-list {
      display: grid;
      gap: 10px;
      margin-top: 16px;
    }
    .gh-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
    }
    .gh-label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--ink-secondary);
    }
    .gh-val {
      font-weight: 600;
      color: var(--ink);
    }

    /* 池列表 */
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      gap: 12px;
    }
    .section-head h2 {
      font-size: 16px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .section-count {
      color: var(--ink-muted);
      font-weight: 500;
      margin-left: 6px;
    }
    .pools-stack {
      display: grid;
      gap: 12px;
    }
    .pool-row-card {
      padding: 18px 20px;
      transition: border-color 0.15s var(--ease);
    }
    .pool-row-card:hover {
      border-color: var(--glass-border);
      box-shadow: var(--glass-shadow-hover);
      transform: translateY(-1.5px);
    }
    .pool-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }
    .pool-identity {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      min-width: 0;
    }
    .pool-title {
      font-size: 16px;
      font-weight: 600;
      color: var(--ink);
      text-decoration: none;
      letter-spacing: -0.01em;
    }
    .pool-title:hover { color: var(--accent); }
    .pool-state {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
    }
    .tier-badge {
      font-size: 12px;
      font-weight: 600;
      padding: 1px 7px;
      border-radius: 6px;
      background: var(--surface-subtle);
      color: var(--ink-secondary);
      border: 1px solid var(--border);
    }
    .tier-badge.free {
      background: var(--ok-soft);
      color: var(--ok);
      border-color: transparent;
    }
    .pool-id {
      font-size: 13px;
      color: var(--ink-muted);
    }
    .pool-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .pool-desc {
      font-size: 14px;
      color: var(--ink-secondary);
      margin-bottom: 12px;
    }
    .pool-meta-grid {
      display: grid;
      grid-template-columns: minmax(180px, 240px) minmax(0, 1fr);
      gap: 20px;
      align-items: center;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
    .health-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 8px;
      font-size: 13px;
      color: var(--ink-secondary);
    }
    .lg-item {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .lg-item strong { color: var(--ink); font-weight: 600; }
    .pool-inline-stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
    .inline-stat {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .inline-stat-label {
      font-size: 13px;
      color: var(--ink-muted);
    }
    .inline-stat-val {
      font-size: 14px;
      font-weight: 600;
      color: var(--ink);
    }
    .inline-key-wrap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      color: var(--ink);
      min-width: 0;
    }
    .inline-key-wrap code {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .copy-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: var(--ink-muted);
      border-radius: 5px;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
    }
    .copy-inline:hover { background: var(--surface-subtle); color: var(--ink); }
    .copy-inline.copied { color: var(--ok); }

    /* Key 预览折叠表 */
    .pool-details {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed var(--border);
    }
    .pool-details summary {
      font-size: 13px;
      color: var(--ink-secondary);
      cursor: pointer;
      user-select: none;
      font-weight: 500;
      width: fit-content;
    }
    .pool-details summary:hover { color: var(--ink); }
    .preview-table {
      margin-top: 10px;
      border-top: 1px solid var(--border);
      max-height: 260px;
      overflow-y: auto;
    }
    .preview-row {
      display: grid;
      grid-template-columns: minmax(100px, 160px) minmax(0, 1fr) 96px;
      align-items: center;
      gap: 12px;
      padding: 8px 4px;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
    }
    .preview-row:last-child { border-bottom: none; }
    .preview-name { font-weight: 500; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .preview-key { color: var(--ink-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status-cell { display: inline-flex; align-items: center; justify-content: flex-end; gap: 6px; font-weight: 500; white-space: nowrap; }
    .preview-empty { padding: 12px 0; font-size: 13px; color: var(--ink-muted); }

    .txt-ok { color: var(--ok); }
    .txt-warn { color: var(--warn); }
    .txt-danger { color: var(--danger); }
    .txt-auth { color: var(--auth-err); }
    .txt-off { color: var(--off); }

    .empty-state {
      padding: 56px 24px;
      text-align: center;
    }
    .empty-state h3 { font-size: 16px; font-weight: 600; margin-bottom: 6px; }
    .empty-state p { color: var(--ink-secondary); margin-bottom: 18px; }

    .footer-links {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      color: var(--ink-muted);
    }
    .footer-links-group {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .footer-links a {
      color: var(--ink-secondary);
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .footer-links a:hover { color: var(--ink); }

    /* 模型排行与图表切换 */
    .segmented {
      display: inline-flex;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: 9px;
      padding: 2px;
      gap: 2px;
    }
    .seg-btn {
      height: 24px;
      padding: 0 9px;
      border: none;
      background: transparent;
      color: var(--ink-secondary);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
    }
    .seg-btn.active {
      background: var(--surface-strong);
      color: var(--ink);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
    }
    .model-rank-panel {
      padding: 18px 20px;
      margin-bottom: 24px;
    }
    .ms-list { display: grid; gap: 10px; }
    .ms-row {
      display: grid;
      grid-template-columns: minmax(180px, 1.2fr) minmax(240px, 1.4fr);
      gap: 16px;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid var(--border);
    }
    .ms-row:last-child { border-bottom: none; padding-bottom: 0; }
    .ms-main { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
    .ms-model { font-size: 13px; font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ms-bar-track { height: 5px; background: var(--surface-subtle); border-radius: 999px; overflow: hidden; }
    .ms-bar-fill { height: 100%; background: linear-gradient(90deg, var(--accent), #38bdf8); border-radius: 999px; }
    .ms-nums {
      display: grid;
      grid-template-columns: minmax(130px, 1.5fr) 70px 60px 76px;
      gap: 8px;
      font-size: 13px;
      color: var(--ink-secondary);
      text-align: right;
    }
    .ms-nums strong { color: var(--ink); font-weight: 600; }
    .muted { color: var(--ink-muted); }

    @media (max-width: 960px) {
      .ms-row { grid-template-columns: 1fr; gap: 6px; }
      .ms-nums { text-align: left; grid-template-columns: repeat(2, auto); }
      .metrics-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .metric-cell:nth-child(3) { border-right: none; }
      .metric-cell:nth-child(-n+3) { border-bottom: 1px solid var(--border); }
      .analytics-grid { grid-template-columns: 1fr; }
      .pool-meta-grid { grid-template-columns: 1fr; gap: 14px; }
      .pool-inline-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 560px) {
      .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric-cell { border-right: none !important; border-bottom: 1px solid var(--border); }
      .metric-cell:nth-child(odd) { border-right: 1px solid var(--border) !important; }
      .metric-cell:nth-last-child(-n+2) { border-bottom: none; }
      .topbar-inner { padding: 0 14px; }
      .container { padding: 20px 14px 40px; }
      .hide-xs { display: none; }
      .preview-row { grid-template-columns: 1fr auto; }
      .preview-key { display: none; }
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
      </div>
      <nav class="topbar-nav" aria-label="主导航">
        <a href="/admin/logs" class="nav-link hide-xs">请求日志</a>
        <a href="/admin/models" class="nav-link hide-xs">模型列表</a>
        <a href="/health" class="nav-link hide-xs" target="_blank">健康检查</a>
        <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
        <button type="button" class="nav-link" id="logoutBtn">${ICONS.logout}<span class="hide-xs">退出</span></button>
      </nav>
    </div>
  </header>

  <main class="container">
    <div class="page-head">
      <div>
        <h1 class="page-title">API 池概览</h1>
        <div class="reset-meta">
          ${ICONS.clock}
          <span>下次每日配额重置：${escapeHtml(nextReset.beijing)}（${escapeHtml(nextReset.pacific)}）</span>
          <span class="reset-timer" id="resetCountdown">--:--:--</span>
        </div>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" id="refreshBtn">${ICONS.refresh}刷新</button>
        <a href="/admin/create-pool" class="btn btn-primary">${ICONS.plus}创建新池</a>
      </div>
    </div>

    <!-- 单一连续指标条 -->
    <section class="panel metrics-strip" aria-label="全局核心指标">
      <div class="metric-cell">
        <div class="metric-name">RPM</div>
        <div class="metric-num tnum">${formatNumber(rpm)}</div>
        <div class="metric-hint">当前分钟请求</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">RPD</div>
        <div class="metric-num tnum">${formatNumber(rpd)}</div>
        <div class="metric-hint">累计 ${formatNumber(totalRequests)}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">TPM</div>
        <div class="metric-num tnum">${formatNumber(tpm)}</div>
        <div class="metric-hint">当前分钟令牌</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">TPD</div>
        <div class="metric-num tnum">${formatNumber(tpd)}</div>
        <div class="metric-hint">近 24 小时</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">成功率</div>
        <div class="metric-num tnum">${escapeHtml(successRate)}%</div>
        <div class="metric-hint">均耗 ${formatNumber(avgLatencyMs)} ms</div>
      </div>
      <div class="metric-cell">
        <div class="metric-name">总令牌</div>
        <div class="metric-num tnum">${formatNumber(totalTokens)}</div>
        <div class="metric-hint">入 ${formatNumber(promptTokens)} · 出 ${formatNumber(completionTokens)}</div>
      </div>
    </section>

    <!-- 趋势图与全局健康分布 -->
    <section class="analytics-grid">
      <div class="panel analytics-card">
        <div class="card-head">
          <h2>近 24 小时趋势</h2>
          <div class="segmented" role="tablist" aria-label="切换趋势指标">
            <button type="button" class="seg-btn active" data-chart-mode="requests">请求数</button>
            <button type="button" class="seg-btn" data-chart-mode="tokens">总 Token</button>
            <button type="button" class="seg-btn" data-chart-mode="split">输入/输出</button>
          </div>
        </div>
        <div class="chart-box">
          <canvas id="hourlyChart"></canvas>
          ${hourlyData.length === 0 ? '<div class="chart-empty">暂无小时级调用数据</div>' : ''}
        </div>
      </div>

      <div class="panel analytics-card">
        <div class="card-head">
          <h2>Key 健康分布</h2>
          <span class="card-sub tnum">${enabledKeys}/${totalKeys} 已启用</span>
        </div>
        ${renderHealthBar(globalCounts)}
        <div class="global-health-list">
          <div class="gh-row"><span class="gh-label"><i class="dot dot-healthy"></i>正常可用</span><span class="gh-val tnum">${globalHealthy}</span></div>
          <div class="gh-row"><span class="gh-label"><i class="dot dot-short"></i>短冷却（RPM / 5xx）</span><span class="gh-val tnum">${globalShort}</span></div>
          <div class="gh-row"><span class="gh-label"><i class="dot dot-daily"></i>今日耗尽（PT 零点恢复）</span><span class="gh-val tnum">${globalDaily}</span></div>
          <div class="gh-row"><span class="gh-label"><i class="dot dot-auth"></i>鉴权异常</span><span class="gh-val tnum">${globalAuth}</span></div>
          <div class="gh-row"><span class="gh-label"><i class="dot dot-disabled"></i>手动禁用</span><span class="gh-val tnum">${globalDisabled}</span></div>
        </div>
      </div>
    </section>

    <!-- 模型消耗排行 -->
    <section class="panel model-rank-panel">
      <div class="card-head">
        <h2>模型消耗排行</h2>
        <a href="/admin/logs" class="card-sub" style="text-decoration:none;color:var(--accent);">查看请求流水 →</a>
      </div>
      <div class="ms-list">${modelStatsHtml}</div>
    </section>

    <!-- 池列表 -->
    <section>
      <div class="section-head">
        <h2>API 池<span class="section-count tnum">${totalPools}</span></h2>
      </div>
      ${safePools.length > 0 ? `<div class="pools-stack">${poolsHtml}</div>` : `
        <div class="panel empty-state">
          <h3>还没有创建任何 API 池</h3>
          <p>批量导入你的 Gemini API Keys，立刻获得 OpenAI 兼容与原生透传端点。</p>
          <a href="/admin/create-pool" class="btn btn-primary">${ICONS.plus}创建第一个池</a>
        </div>
      `}
    </section>

    <footer class="footer-links">
      <span>Gemini Pool v4.0 · Cloudflare Workers + D1</span>
      <div class="footer-links-group">
        <a href="/admin/logs">请求日志</a>
        <a href="/admin/models">模型列表</a>
        <a href="/api/pools" target="_blank">Pools JSON ${ICONS.external}</a>
        <a href="/v1/models" target="_blank">Models JSON ${ICONS.external}</a>
        <a href="/health" target="_blank">Health ${ICONS.external}</a>
      </div>
    </footer>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    const PAYLOAD = ${safePayload};
    const COPY_ICON = ${JSON.stringify(ICONS.copy)};
    const CHECK_ICON = ${JSON.stringify(ICONS.check)};
    let chartInstance = null;

    ${THEME_TOGGLE_JS}

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2400);
    }

    function copyText(text, label, btnEl) {
      const onDone = () => {
        showToast('已复制 ' + (label || '内容'), 'success');
        if (btnEl) {
          btnEl.innerHTML = CHECK_ICON;
          btnEl.classList.add('copied');
          setTimeout(() => { btnEl.innerHTML = COPY_ICON; btnEl.classList.remove('copied'); }, 1500);
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onDone).catch(() => fallbackCopy(text, onDone));
      } else {
        fallbackCopy(text, onDone);
      }
    }

    function fallbackCopy(text, onDone) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onDone();
      } catch (e) {
        showToast('复制失败，请手动复制', 'error');
      }
      document.body.removeChild(ta);
    }

    function formatCountdown(ms) {
      if (!ms || ms <= 0) return '已重置';
      const total = Math.floor(ms / 1000);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const p = (n) => String(n).padStart(2, '0');
      return p(h) + ':' + p(m) + ':' + p(s);
    }

    function tickReset() {
      const el = document.getElementById('resetCountdown');
      if (!el) return;
      el.textContent = formatCountdown((PAYLOAD.nextResetEpochMs || 0) - Date.now());
    }
    tickReset();
    setInterval(tickReset, 1000);

    document.querySelectorAll('.js-copy').forEach((btn) => {
      btn.addEventListener('click', () => {
        copyText(btn.getAttribute('data-copy') || '', btn.getAttribute('data-copy-label') || '内容', btn);
      });
    });

    document.querySelectorAll('.js-delete-pool').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const poolId = btn.getAttribute('data-pool-id');
        const poolName = btn.getAttribute('data-pool-name') || poolId;
        if (!confirm('确定删除池 "' + poolName + '"？其 Auth Key 将立即失效，且无法撤销。')) return;
        try {
          const res = await fetch('/api/pools/' + encodeURIComponent(poolId), { method: 'DELETE' });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            showToast('池已删除', 'success');
            setTimeout(() => location.reload(), 400);
          } else {
            showToast('删除失败: ' + (data.message || res.status), 'error');
          }
        } catch (err) {
          showToast('删除失败: ' + err.message, 'error');
        }
      });
    });

    document.querySelectorAll('.js-clear-cooldown').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const poolId = btn.getAttribute('data-pool-id');
        const poolName = btn.getAttribute('data-pool-name') || poolId;
        if (!confirm('解除池 "' + poolName + '" 的全部冷却记录？')) return;
        btn.disabled = true;
        try {
          const res = await fetch('/api/pools/' + encodeURIComponent(poolId) + '/cooldowns/clear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            showToast(data.message || '冷却已解除', 'success');
            setTimeout(() => location.reload(), 400);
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

    document.getElementById('refreshBtn').addEventListener('click', () => location.reload());
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      try { await fetch('/api/logout', { method: 'POST' }); } catch (e) {}
      window.location.href = '/login';
    });

    let chartMode = 'requests';
    function renderHourlyChart() {
      if (typeof Chart === 'undefined') return;
      const isDark = document.documentElement.classList.contains('dark');
      const lineColor = isDark ? '#4589ff' : '#0f62fe';
      const fillColor = isDark ? 'rgba(69, 137, 255, 0.14)' : 'rgba(15, 98, 254, 0.08)';
      const outColor = isDark ? '#34d399' : '#0a7a4f';
      const outFill = isDark ? 'rgba(52, 211, 153, 0.12)' : 'rgba(16, 185, 129, 0.08)';
      const gridColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(16, 24, 40, 0.06)';
      const tickColor = isDark ? '#7c8594' : '#667085';

      const hourly = Array.isArray(PAYLOAD.hourly) ? PAYLOAD.hourly : [];
      const labels = hourly.length > 0
        ? hourly.map((item) => {
            const d = new Date(Number(item.hour_bucket) * 3600 * 1000);
            return String(d.getHours()).padStart(2, '0') + ':00';
          })
        : ['', ''];

      let datasets;
      if (chartMode === 'tokens') {
        datasets = [{
          label: '总 Token',
          data: hourly.length > 0 ? hourly.map((item) => Number(item.tokens || 0)) : [0, 0],
          borderColor: lineColor,
          backgroundColor: fillColor,
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: hourly.length > 0 ? 2.5 : 0,
          pointHoverRadius: 4,
        }];
      } else if (chartMode === 'split') {
        datasets = [
          {
            label: '输入 Token',
            data: hourly.length > 0 ? hourly.map((item) => Number(item.prompt_tokens || 0)) : [0, 0],
            borderColor: lineColor,
            backgroundColor: fillColor,
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: hourly.length > 0 ? 2 : 0,
          },
          {
            label: '输出 Token',
            data: hourly.length > 0 ? hourly.map((item) => Number(item.completion_tokens || 0)) : [0, 0],
            borderColor: outColor,
            backgroundColor: outFill,
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: hourly.length > 0 ? 2 : 0,
          },
        ];
      } else {
        datasets = [{
          label: '请求数',
          data: hourly.length > 0 ? hourly.map((item) => Number(item.requests || 0)) : [0, 0],
          borderColor: lineColor,
          backgroundColor: fillColor,
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: hourly.length > 0 ? 2.5 : 0,
          pointHoverRadius: 4,
        }];
      }

      if (chartInstance) chartInstance.destroy();
      chartInstance = new Chart(document.getElementById('hourlyChart'), {
        type: 'line',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: chartMode === 'split', labels: { color: tickColor, boxWidth: 10, font: { size: 12 } } },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tickColor, maxRotation: 0 } },
            y: { beginAtZero: true, grid: { color: gridColor }, border: { display: false }, ticks: { color: tickColor, precision: 0 } },
          },
        },
      });
    }
    document.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chartMode = btn.getAttribute('data-chart-mode') || 'requests';
        document.querySelectorAll('[data-chart-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        renderHourlyChart();
      });
    });
    window.__onThemeChange = renderHourlyChart;
    renderHourlyChart();
  </script>
</body>
</html>`;
}
