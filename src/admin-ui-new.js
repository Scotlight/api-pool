// ==================== 新管理界面模块 ====================
// 适配多池隔离系统的登录页与控制面板（含冷却状态、PT 零点重置倒计时、XSS 防护）

import {
  obfuscateKey,
  escapeHtml,
  formatNumber,
  getNextPacificMidnightMs,
  formatResetTimes,
} from './utils.js';

const KEY_STATUS_META = {
  healthy: { label: '健康', className: 'ks-healthy', icon: '✓' },
  short_cooldown: { label: '短冷却', className: 'ks-short', icon: '⏳' },
  daily_exhausted: { label: '今日耗尽', className: 'ks-daily', icon: '🌙' },
  auth_error: { label: '鉴权错误', className: 'ks-auth', icon: '⛔' },
  disabled: { label: '手动禁用', className: 'ks-disabled', icon: '✗' },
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
    if (Object.prototype.hasOwnProperty.call(counted, st)) {
      counted[st] += 1;
    } else {
      counted.healthy += 1;
    }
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

// 登录页面 HTML
const loginHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>多池管理系统 - 登录</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      padding: 20px;
    }
    .login-container {
      background: #ffffff;
      padding: 40px 36px;
      border-radius: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
      width: 100%;
      max-width: 400px;
    }
    .system-icon {
      text-align: center;
      font-size: 3rem;
      margin-bottom: 12px;
    }
    h1 {
      text-align: center;
      color: #1f2937;
      font-size: 1.65rem;
      margin-bottom: 6px;
    }
    .subtitle {
      text-align: center;
      color: #6b7280;
      font-size: 0.9rem;
      margin-bottom: 28px;
    }
    input {
      width: 100%;
      padding: 13px 14px;
      margin-bottom: 18px;
      border: 1.5px solid #d1d5db;
      border-radius: 10px;
      font-size: 15px;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    input:focus {
      outline: none;
      border-color: #667eea;
      box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.18);
    }
    button {
      width: 100%;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      padding: 13px;
      border-radius: 10px;
      cursor: pointer;
      font-size: 16px;
      font-weight: 600;
      transition: transform 0.15s, opacity 0.2s;
    }
    button:hover {
      opacity: 0.95;
      transform: translateY(-1px);
    }
    button:disabled {
      opacity: 0.65;
      cursor: not-allowed;
      transform: none;
    }
    .error {
      color: #dc2626;
      background: #fee2e2;
      border-radius: 8px;
      text-align: center;
      margin-bottom: 16px;
      padding: 10px 12px;
      font-size: 0.9rem;
      display: none;
    }
  </style>
</head>
<body>
  <div class="login-container">
    <div class="system-icon">🔐</div>
    <h1>多池管理系统</h1>
    <p class="subtitle">Gemini API 多池隔离与智能故障转移</p>
    <div class="error" id="error"></div>
    <form id="loginForm">
      <input type="password" id="password" placeholder="请输入管理密码" autocomplete="current-password" required>
      <button type="submit">登录</button>
    </form>
  </div>
  <script>
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = document.getElementById('password').value;
      const btn = e.target.querySelector('button');
      const errorEl = document.getElementById('error');

      errorEl.style.display = 'none';
      btn.textContent = '登录中...';
      btn.disabled = true;

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.success !== false) {
          window.location.href = '/admin';
        } else {
          errorEl.textContent = data.message || '密码错误';
          errorEl.style.display = 'block';
        }
      } catch (err) {
        errorEl.textContent = '登录失败: ' + err.message;
        errorEl.style.display = 'block';
      } finally {
        btn.textContent = '登录';
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;

export function generateLoginHTML() {
  return loginHtml;
}

export function generateDashboardHTML(pools = [], summaryMetrics = null) {
  const safePools = Array.isArray(pools) ? pools : [];
  const totalPools = safePools.length;
  const enabledPools = safePools.filter(p => p.enabled).length;
  const totalKeys = safePools.reduce((sum, p) => sum + (p.geminiKeys?.length || 0), 0);
  const enabledKeys = safePools.reduce(
    (sum, p) => sum + (p.geminiKeys?.filter(k => k.enabled).length || 0),
    0
  );

  // 真实全局统计指标（优先使用 summaryMetrics，绝不伪造趋势倍数）
  const sm = summaryMetrics || {};
  const rpm = Number(sm.rpm ?? 0);
  const rpd = Number(sm.rpd ?? 0);
  const tpm = Number(sm.tpm ?? 0);
  const tpd = Number(sm.tpd ?? 0);
  const totalRequests = Number(sm.totalRequests ?? 0);
  const successRequests = Number(sm.successRequests ?? 0);
  const totalTokens = Number(sm.totalTokens ?? 0);
  const successRate = totalRequests > 0
    ? ((successRequests / totalRequests) * 100).toFixed(1)
    : '100.0';

  const hourlyData = Array.isArray(sm.hourly) ? sm.hourly : [];
  const nextReset = sm.nextPacificReset || formatResetTimes(getNextPacificMidnightMs());

  // 汇总所有池的冷却状态计数
  let globalHealthy = 0;
  let globalShortCooldown = 0;
  let globalDailyExhausted = 0;
  let globalAuthError = 0;
  let globalDisabled = 0;

  const poolsHtml = safePools.map((pool) => {
    const counts = getKeyStatusCounts(pool);
    globalHealthy += counts.healthy;
    globalShortCooldown += counts.short_cooldown;
    globalDailyExhausted += counts.daily_exhausted;
    globalAuthError += counts.auth_error;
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

    const keysPreviewHtml = keys.length > 0
      ? keys.map((k, i) => {
          const st = k.status || (k.enabled ? 'healthy' : 'disabled');
          const meta = KEY_STATUS_META[st] || KEY_STATUS_META.healthy;
          const keyNameSafe = escapeHtml(k.name || `Key ${i + 1}`);
          const maskedKey = escapeHtml(obfuscateKey(k.key));
          return `
            <div class="key-item ${escapeHtml(meta.className)}">
              <div class="key-item-left">
                <span class="key-item-name">${keyNameSafe}</span>
                <code>${maskedKey}</code>
              </div>
              <span class="key-pill ${escapeHtml(meta.className)}">${meta.icon} ${meta.label}</span>
            </div>
          `;
        }).join('')
      : '<div class="empty-inline">暂无 Gemini Keys</div>';

    return `
      <div class="pool-card">
        <div class="pool-header">
          <div class="pool-title-block">
            <h3>${poolNameSafe}</h3>
            <div class="pool-id">${poolIdSafe}</div>
          </div>
          <span class="pool-status ${pool.enabled ? 'status-enabled' : 'status-disabled'}">
            ${pool.enabled ? '✓ 已启用' : '✗ 已禁用'}
          </span>
        </div>

        ${pool.description ? `<div class="pool-description">${poolDescSafe}</div>` : ''}

        <div class="auth-key">
          <div class="auth-key-left">
            <span class="auth-key-tag">Auth Key</span>
            <code>${poolAuthMasked}</code>
          </div>
          <button type="button" class="copy-btn" data-copy="${poolAuthAttr}" data-copy-label="Auth Key">📋 复制</button>
        </div>

        <div class="cooldown-badges">
          <span class="cd-badge cd-healthy">✓ 正常 ${counts.healthy}</span>
          <span class="cd-badge cd-short">⏳ 短冷却 ${counts.short_cooldown}</span>
          <span class="cd-badge cd-daily">🌙 今日耗尽 ${counts.daily_exhausted}</span>
          <span class="cd-badge cd-auth">⛔ 鉴权错误 ${counts.auth_error}</span>
          <span class="cd-badge cd-disabled">✗ 禁用 ${counts.disabled}</span>
        </div>

        <div class="pool-stats">
          <div class="stat-item">
            <span class="stat-value">${formatNumber(poolRpm)}</span>
            <span class="stat-label">RPM</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${formatNumber(poolRpd)}</span>
            <span class="stat-label">RPD</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${formatNumber(poolTokens)}</span>
            <span class="stat-label">Tokens</span>
          </div>
          <div class="stat-item">
            <span class="stat-value">${counts.total}</span>
            <span class="stat-label">Keys</span>
          </div>
          ${Array.isArray(pool.allowedModels) && pool.allowedModels.length > 0 ? `
          <div class="stat-item">
            <span class="stat-value">${pool.allowedModels.length}</span>
            <span class="stat-label">限定模型</span>
          </div>` : ''}
        </div>

        <details class="keys-details">
          <summary>查看 Gemini Keys 预览（${counts.total}，已脱敏）</summary>
          <div class="keys-list">
            ${keysPreviewHtml}
          </div>
        </details>

        <div class="pool-actions">
          <a href="/admin/pools/${encodeURIComponent(pool.id)}" class="btn btn-primary">📝 管理</a>
          ${coolingCount > 0 ? `
          <button type="button" class="btn btn-warning js-clear-cooldown" data-pool-id="${poolIdSafe}" data-pool-name="${poolNameSafe}">
            🔄 一键解除冷却 (${coolingCount})
          </button>` : ''}
          <button type="button" class="btn btn-danger js-delete-pool" data-pool-id="${poolIdSafe}" data-pool-name="${poolNameSafe}">
            🗑️ 删除
          </button>
        </div>
      </div>
    `;
  }).join('');

  // 将真实数据安全序列化进 script（防止 </script> 注入）
  const safeChartPayload = JSON.stringify({
    hourly: hourlyData,
    statusCounts: {
      healthy: globalHealthy,
      short_cooldown: globalShortCooldown,
      daily_exhausted: globalDailyExhausted,
      auth_error: globalAuthError,
      disabled: globalDisabled,
    },
    poolTotals: {
      pools: totalPools,
      enabledPools,
      keys: totalKeys,
      enabledKeys,
    },
    nextResetEpochMs: nextReset.epochMs || 0,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>多池管理系统 - 控制面板</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg-color: #f4f6fb;
      --text-color: #1f2937;
      --text-muted: #6b7280;
      --card-bg: #ffffff;
      --sub-bg: #f9fafb;
      --border-color: #e5e7eb;
      --shadow: rgba(17, 24, 39, 0.08);
      --primary: #667eea;
      --primary-dark: #5568d3;
    }

    body.dark-mode {
      --bg-color: #0f172a;
      --text-color: #e2e8f0;
      --text-muted: #94a3b8;
      --card-bg: #1e293b;
      --sub-bg: #0f172a;
      --border-color: #334155;
      --shadow: rgba(0, 0, 0, 0.35);
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg-color);
      color: var(--text-color);
      padding: 20px;
      transition: background 0.25s ease, color 0.25s ease;
    }

    .page-wrap {
      max-width: 1280px;
      margin: 0 auto;
    }

    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 32px 30px;
      border-radius: 16px;
      margin-bottom: 22px;
      box-shadow: 0 10px 24px rgba(102, 126, 234, 0.32);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      flex-wrap: wrap;
    }

    .header h1 {
      font-size: 2rem;
      margin-bottom: 8px;
    }

    .header p {
      opacity: 0.92;
      font-size: 1rem;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .header-btn {
      background: rgba(255, 255, 255, 0.18);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.3);
      padding: 9px 15px;
      border-radius: 10px;
      cursor: pointer;
      font-size: 0.9rem;
      font-weight: 600;
      text-decoration: none;
      backdrop-filter: blur(8px);
      transition: all 0.2s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .header-btn:hover {
      background: rgba(255, 255, 255, 0.28);
      transform: translateY(-1px);
    }

    .theme-toggle {
      width: 40px;
      height: 40px;
      padding: 0;
      justify-content: center;
      font-size: 1.15rem;
    }

    /* PT 零点重置横幅 */
    .reset-banner {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      border-left: 5px solid #667eea;
      border-radius: 12px;
      padding: 16px 22px;
      margin-bottom: 24px;
      box-shadow: 0 2px 8px var(--shadow);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }

    .reset-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .reset-title {
      font-weight: 700;
      font-size: 0.98rem;
      color: var(--text-color);
    }

    .reset-times {
      font-size: 0.88rem;
      color: var(--text-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    .reset-countdown {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #fff;
      padding: 8px 16px;
      border-radius: 10px;
      font-weight: 700;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 1rem;
      letter-spacing: 0.5px;
      white-space: nowrap;
    }

    /* 监控指标卡片 */
    .section-heading {
      color: var(--text-color);
      margin-bottom: 16px;
      font-size: 1.35rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .metric-card {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      padding: 20px;
      border-radius: 12px;
      box-shadow: 0 2px 8px var(--shadow);
      border-top: 3px solid #667eea;
      transition: transform 0.2s, box-shadow 0.2s;
    }

    .metric-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 16px var(--shadow);
    }

    .metric-label {
      color: var(--text-muted);
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .metric-value {
      font-size: 2rem;
      font-weight: 800;
      color: var(--primary);
      font-feature-settings: "tnum";
      line-height: 1.15;
    }

    .metric-value.green { color: #10b981; }
    .metric-value.purple { color: #764ba2; }

    .metric-unit {
      color: var(--text-muted);
      font-size: 0.82rem;
      font-weight: 600;
      margin-left: 4px;
    }

    .metric-sub {
      font-size: 0.78rem;
      color: var(--text-muted);
      margin-top: 6px;
    }

    /* 图表区域 */
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 18px;
      margin-bottom: 28px;
    }

    .chart-card {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      padding: 22px;
      border-radius: 12px;
      box-shadow: 0 2px 8px var(--shadow);
    }

    .chart-card h3 {
      color: var(--text-color);
      margin-bottom: 14px;
      font-size: 1.05rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .chart-note {
      font-size: 0.78rem;
      color: var(--text-muted);
      font-weight: 500;
    }

    .chart-container {
      position: relative;
      height: 240px;
    }

    .chart-empty {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted);
      font-size: 0.9rem;
      pointer-events: none;
    }

    /* 池列表 */
    .pool-card {
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      padding: 22px;
      border-radius: 14px;
      margin-bottom: 18px;
      box-shadow: 0 2px 8px var(--shadow);
      transition: box-shadow 0.2s;
    }

    .pool-card:hover {
      box-shadow: 0 6px 18px var(--shadow);
    }

    .pool-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border-color);
    }

    .pool-title-block h3 {
      color: var(--text-color);
      font-size: 1.3rem;
      margin-bottom: 4px;
    }

    .pool-id {
      color: var(--text-muted);
      font-size: 0.82rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    .pool-status {
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.82rem;
      font-weight: 700;
      white-space: nowrap;
    }

    .status-enabled { background: #d1fae5; color: #065f46; }
    .status-disabled { background: #fee2e2; color: #991b1b; }

    .pool-description {
      color: var(--text-muted);
      font-size: 0.92rem;
      margin-bottom: 12px;
      padding: 10px 12px;
      background: var(--sub-bg);
      border-radius: 8px;
    }

    .auth-key {
      background: var(--sub-bg);
      padding: 10px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      border: 1px solid var(--border-color);
      flex-wrap: wrap;
    }

    .auth-key-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .auth-key-tag {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
    }

    .auth-key code {
      color: var(--primary);
      font-size: 0.9rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    .copy-btn {
      background: var(--primary);
      color: white;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.82rem;
      font-weight: 600;
      transition: background 0.2s;
    }

    .copy-btn:hover { background: var(--primary-dark); }

    /* 冷却状态徽章 */
    .cooldown-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }

    .cd-badge {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 700;
    }
    .cd-healthy { background: #d1fae5; color: #065f46; }
    .cd-short { background: #fef3c7; color: #92400e; }
    .cd-daily { background: #fee2e2; color: #b91c1c; }
    .cd-auth { background: #fecaca; color: #7f1d1d; }
    .cd-disabled { background: #e5e7eb; color: #374151; }

    body.dark-mode .cd-healthy { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
    body.dark-mode .cd-short { background: rgba(245, 158, 11, 0.22); color: #fcd34d; }
    body.dark-mode .cd-daily { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
    body.dark-mode .cd-auth { background: rgba(185, 28, 28, 0.35); color: #fecaca; }
    body.dark-mode .cd-disabled { background: rgba(148, 163, 184, 0.2); color: #cbd5e1; }

    .pool-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(95px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .stat-item {
      text-align: center;
      padding: 12px 8px;
      background: var(--sub-bg);
      border: 1px solid var(--border-color);
      border-radius: 8px;
    }

    .stat-item .stat-value {
      display: block;
      font-size: 1.35rem;
      font-weight: 800;
      color: var(--primary);
      font-feature-settings: "tnum";
    }

    .stat-item .stat-label {
      display: block;
      color: var(--text-muted);
      font-size: 0.78rem;
      margin-top: 2px;
    }

    .keys-details {
      margin: 12px 0;
    }

    .keys-details summary {
      cursor: pointer;
      padding: 10px 14px;
      background: var(--sub-bg);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.9rem;
      color: var(--primary);
      user-select: none;
    }

    .keys-list {
      margin-top: 8px;
      display: grid;
      gap: 6px;
      max-height: 280px;
      overflow-y: auto;
    }

    .key-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      background: var(--sub-bg);
      border: 1px solid var(--border-color);
      border-left: 3px solid #cbd5e1;
      border-radius: 6px;
      font-size: 0.85rem;
    }

    .key-item-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .key-item-name {
      font-weight: 600;
      color: var(--text-color);
    }

    .key-item code {
      color: var(--text-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.82rem;
    }

    .key-item.ks-healthy { border-left-color: #10b981; }
    .key-item.ks-short { border-left-color: #f59e0b; }
    .key-item.ks-daily { border-left-color: #ef4444; }
    .key-item.ks-auth { border-left-color: #991b1b; }
    .key-item.ks-disabled { border-left-color: #9ca3af; opacity: 0.75; }

    .key-pill {
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .key-pill.ks-healthy { background: #d1fae5; color: #065f46; }
    .key-pill.ks-short { background: #fef3c7; color: #92400e; }
    .key-pill.ks-daily { background: #fee2e2; color: #b91c1c; }
    .key-pill.ks-auth { background: #fecaca; color: #7f1d1d; }
    .key-pill.ks-disabled { background: #e5e7eb; color: #374151; }

    .empty-inline {
      color: var(--text-muted);
      font-size: 0.85rem;
      padding: 8px;
      text-align: center;
    }

    .pool-actions {
      display: flex;
      gap: 10px;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--border-color);
      flex-wrap: wrap;
    }

    .btn {
      padding: 9px 18px;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.9rem;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.15s;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .btn-primary { background: var(--primary); color: white; }
    .btn-primary:hover { background: var(--primary-dark); }
    .btn-warning { background: #f59e0b; color: white; }
    .btn-warning:hover { background: #d97706; }
    .btn-danger { background: #ef4444; color: white; }
    .btn-danger:hover { background: #dc2626; }
    .btn-secondary {
      background: var(--card-bg);
      color: var(--primary);
      border: 1.5px solid var(--primary);
    }
    .btn-secondary:hover { opacity: 0.88; }

    .pool-actions .btn-primary { flex: 1; min-width: 110px; }

    .actions {
      margin: 28px 0 12px;
      display: flex;
      gap: 12px;
      justify-content: center;
      flex-wrap: wrap;
    }

    .empty-state {
      text-align: center;
      padding: 60px 20px;
      background: var(--card-bg);
      border: 1px solid var(--border-color);
      border-radius: 14px;
      box-shadow: 0 2px 8px var(--shadow);
    }

    .empty-state h2 { margin-bottom: 10px; }
    .empty-state p { color: var(--text-muted); margin-bottom: 20px; }

    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: #1f2937;
      color: #fff;
      padding: 12px 18px;
      border-radius: 10px;
      font-size: 0.9rem;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
      opacity: 0;
      transform: translateY(10px);
      transition: all 0.25s;
      pointer-events: none;
      z-index: 9999;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    .toast.error { background: #dc2626; }
    .toast.success { background: #059669; }
  </style>
</head>
<body>
  <div class="page-wrap">
    <div class="header">
      <div>
        <h1>🎯 多池隔离管理系统</h1>
        <p>独立池认证 · 智能故障转移 · OpenAI 兼容与原生 Gemini 透传</p>
      </div>
      <div class="header-actions">
        <a href="/admin/create-pool" class="header-btn">➕ 创建新池</a>
        <a href="/health" class="header-btn" target="_blank">💓 健康检查</a>
        <button type="button" class="header-btn theme-toggle" id="themeToggle" title="切换日夜模式">
          <span id="themeIcon">🌙</span>
        </button>
        <button type="button" class="header-btn" id="logoutBtn">🚪 退出登录</button>
      </div>
    </div>

    <!-- 下次每日配额重置横幅（美国太平洋时间 00:00） -->
    <div class="reset-banner">
      <div class="reset-info">
        <div class="reset-title">🌙 下次每日配额（RPD）重置时间 · America/Los_Angeles 00:00</div>
        <div class="reset-times">
          北京时间: ${escapeHtml(nextReset.beijing)} &nbsp;|&nbsp; 太平洋时间: ${escapeHtml(nextReset.pacific)}
        </div>
      </div>
      <div class="reset-countdown" id="resetCountdown">计算中...</div>
    </div>

    <!-- 实时监控指标 -->
    <h2 class="section-heading">
      <span>📊 全局监控指标</span>
      <span style="font-size: 0.85rem; font-weight: 500; color: var(--text-muted);">
        启用池 ${enabledPools}/${totalPools} · 启用 Keys ${enabledKeys}/${totalKeys}
      </span>
    </h2>

    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-label">每分钟请求数</div>
        <div class="metric-value">${formatNumber(rpm)}<span class="metric-unit">RPM</span></div>
        <div class="metric-sub">当前分钟窗口</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">近 24h 请求数</div>
        <div class="metric-value">${formatNumber(rpd)}<span class="metric-unit">RPD</span></div>
        <div class="metric-sub">累计请求 ${formatNumber(totalRequests)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">每分钟令牌数</div>
        <div class="metric-value purple">${formatNumber(tpm)}<span class="metric-unit">TPM</span></div>
        <div class="metric-sub">当前分钟窗口</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">近 24h 令牌数</div>
        <div class="metric-value purple">${formatNumber(tpd)}<span class="metric-unit">TPD</span></div>
        <div class="metric-sub">真实桶聚合统计</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">成功率</div>
        <div class="metric-value green">${escapeHtml(successRate)}<span class="metric-unit">%</span></div>
        <div class="metric-sub">成功 ${formatNumber(successRequests)} / 总计 ${formatNumber(totalRequests)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">总令牌数</div>
        <div class="metric-value">${formatNumber(totalTokens)}<span class="metric-unit">Tokens</span></div>
        <div class="metric-sub">历史累计消耗</div>
      </div>
    </div>

    <!-- 真实数据图表 -->
    <div class="charts-grid">
      <div class="chart-card">
        <h3>
          <span>📈 近 24 小时请求趋势</span>
          <span class="chart-note">${hourlyData.length > 0 ? `${hourlyData.length} 个活跃时段` : '暂无数据'}</span>
        </h3>
        <div class="chart-container">
          <canvas id="hourlyChart"></canvas>
          ${hourlyData.length === 0 ? '<div class="chart-empty">暂无小时级请求记录</div>' : ''}
        </div>
      </div>
      <div class="chart-card">
        <h3>
          <span>🩺 全局 Key 状态分布</span>
          <span class="chart-note">共 ${totalKeys} 个 Key</span>
        </h3>
        <div class="chart-container">
          <canvas id="statusChart"></canvas>
          ${totalKeys === 0 ? '<div class="chart-empty">暂无 Key 数据</div>' : ''}
        </div>
      </div>
    </div>

    <!-- 池列表 -->
    <h2 class="section-heading">
      <span>🏊 API 池列表 (${totalPools})</span>
    </h2>

    ${safePools.length > 0 ? poolsHtml : `
      <div class="empty-state">
        <h2>🌟 还没有创建任何池</h2>
        <p>点击下方按钮创建您的第一个 Gemini API 池</p>
        <a href="/admin/create-pool" class="btn btn-primary">➕ 创建新池</a>
      </div>
    `}

    <div class="actions">
      <a href="/admin/create-pool" class="btn btn-primary">➕ 创建新池</a>
      <a href="/api/pools" class="btn btn-secondary" target="_blank">📋 查看池 API</a>
      <a href="/v1/models" class="btn btn-secondary" target="_blank">🤖 查看模型列表</a>
      <a href="/health" class="btn btn-secondary" target="_blank">💓 健康检查</a>
      <button type="button" class="btn btn-secondary" id="refreshBtn">🔄 刷新页面</button>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const CHART_PAYLOAD = ${safeChartPayload};

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => {
        el.className = 'toast';
      }, 2800);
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

    // PT 零点倒计时
    function formatCountdown(ms) {
      if (!ms || ms <= 0) return '即将重置';
      const totalSec = Math.floor(ms / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => String(n).padStart(2, '0');
      return pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    function updateResetCountdown() {
      const el = document.getElementById('resetCountdown');
      if (!el) return;
      const diff = (CHART_PAYLOAD.nextResetEpochMs || 0) - Date.now();
      el.textContent = diff > 0 ? ('倒计时 ' + formatCountdown(diff)) : '已到重置点，刷新查看';
    }
    updateResetCountdown();
    setInterval(updateResetCountdown, 1000);

    // 绑定复制按钮
    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        copyText(btn.getAttribute('data-copy') || '', btn.getAttribute('data-copy-label') || '内容');
      });
    });

    // 绑定删除池按钮
    document.querySelectorAll('.js-delete-pool').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const poolId = btn.getAttribute('data-pool-id');
        const poolName = btn.getAttribute('data-pool-name') || poolId;
        if (!confirm('确定要删除池 "' + poolName + '" 吗？\\n\\n此操作将：\\n1. 删除池配置\\n2. 使该池的 Auth Key 失效\\n3. 此操作无法撤销！')) {
          return;
        }
        try {
          const res = await fetch('/api/pools/' + encodeURIComponent(poolId), { method: 'DELETE' });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            showToast('✓ 池已删除', 'success');
            setTimeout(() => location.reload(), 500);
          } else {
            showToast('✗ 删除失败: ' + (data.message || res.status), 'error');
          }
        } catch (err) {
          showToast('✗ 删除失败: ' + err.message, 'error');
        }
      });
    });

    // 绑定一键解除冷却按钮
    document.querySelectorAll('.js-clear-cooldown').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const poolId = btn.getAttribute('data-pool-id');
        const poolName = btn.getAttribute('data-pool-name') || poolId;
        if (!confirm('确定要解除池 "' + poolName + '" 的所有冷却记录吗？')) {
          return;
        }
        btn.disabled = true;
        try {
          const res = await fetch('/api/pools/' + encodeURIComponent(poolId) + '/cooldowns/clear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            showToast('✓ ' + (data.message || '冷却已解除'), 'success');
            setTimeout(() => location.reload(), 500);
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

    // 刷新按钮
    document.getElementById('refreshBtn').addEventListener('click', () => location.reload());

    // 退出登录
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      try {
        await fetch('/api/logout', { method: 'POST' });
      } catch (e) {}
      window.location.href = '/login';
    });

    // 日夜模式切换
    function applyThemeIcon() {
      const isDark = document.body.classList.contains('dark-mode');
      document.getElementById('themeIcon').textContent = isDark ? '☀️' : '🌙';
    }

    document.getElementById('themeToggle').addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark-mode');
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
      applyThemeIcon();
    });

    if (localStorage.getItem('theme') === 'dark') {
      document.body.classList.add('dark-mode');
    }
    applyThemeIcon();

    // 渲染真实图表（若 CDN 加载成功）
    if (typeof Chart !== 'undefined') {
      const hourly = Array.isArray(CHART_PAYLOAD.hourly) ? CHART_PAYLOAD.hourly : [];
      const labels = hourly.length > 0
        ? hourly.map((item) => {
            const d = new Date(Number(item.hour_bucket) * 3600 * 1000);
            const pad = (n) => String(n).padStart(2, '0');
            return pad(d.getHours()) + ':00';
          })
        : ['暂无'];
      const reqData = hourly.length > 0
        ? hourly.map((item) => Number(item.requests || 0))
        : [0];

      new Chart(document.getElementById('hourlyChart'), {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: '请求数',
            data: reqData,
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.14)',
            fill: true,
            tension: 0.35,
            pointRadius: hourly.length > 0 ? 3 : 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } }
          }
        }
      });

      const sc = CHART_PAYLOAD.statusCounts;
      new Chart(document.getElementById('statusChart'), {
        type: 'bar',
        data: {
          labels: ['正常', '短冷却', '今日耗尽', '鉴权错误', '禁用'],
          datasets: [{
            label: 'Key 数量',
            data: [sc.healthy, sc.short_cooldown, sc.daily_exhausted, sc.auth_error, sc.disabled],
            backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#991b1b', '#9ca3af'],
            borderWidth: 0,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } }
          }
        }
      });
    }
  </script>
</body>
</html>`;
}
