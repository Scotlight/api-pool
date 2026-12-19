// ==================== 创建池页面 UI ====================
// Precision Console 风格：批量导入、实时 Key 计数、创建后直接展示双协议调用地址

import {
  BRAND_MARK_SVG,
  ICONS,
  THEME_INIT_SCRIPT,
  BASE_CSS,
  THEME_TOGGLE_JS,
} from './ui-theme.js';
import { FREE_TIER_MODELS } from './constants.js';

export function generateCreatePoolHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>创建新池 · Gemini Pool</title>
  ${THEME_INIT_SCRIPT}
  <style>
    ${BASE_CSS}

    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 20px;
    }
    .page-title {
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.025em;
    }
    .page-sub {
      font-size: 14px;
      color: var(--ink-secondary);
      margin-top: 4px;
    }
    .form-panel {
      padding: 28px;
    }
    .form-section {
      padding-bottom: 22px;
      margin-bottom: 22px;
      border-bottom: 1px solid var(--border);
    }
    .form-section:last-of-type {
      padding-bottom: 0;
      margin-bottom: 24px;
      border-bottom: none;
    }
    .field { margin-bottom: 16px; }
    .field:last-child { margin-bottom: 0; }
    .field-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 6px;
      gap: 12px;
    }
    .field-label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: var(--ink);
    }
    .field-counter {
      font-size: 13px;
      color: var(--ink-muted);
      font-variant-numeric: tabular-nums;
    }
    .field-help {
      font-size: 13px;
      color: var(--ink-muted);
      margin-top: 6px;
    }
    .switch-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      cursor: pointer;
    }
    .switch-text strong { display: block; font-size: 14px; font-weight: 500; }
    .switch-text span { font-size: 13px; color: var(--ink-muted); }
    .switch-row input[type="checkbox"] {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      cursor: pointer;
    }
    .form-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .error-box {
      display: none;
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid rgba(239, 68, 68, 0.25);
      border-radius: var(--radius-sm);
      padding: 12px 14px;
      font-size: 13px;
      white-space: pre-line;
      margin-bottom: 18px;
    }
    .loading-state {
      display: none;
      text-align: center;
      padding: 40px 20px;
      color: var(--ink-secondary);
      font-size: 14px;
    }

    /* 创建成功视图 */
    .result-box { display: none; }
    .result-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 16px;
    }
    .result-check {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--ok-soft);
      color: var(--ok);
    }
    .result-head h2 { font-size: 18px; font-weight: 600; }
    .kv-list {
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      overflow: hidden;
      margin-bottom: 18px;
    }
    .kv-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      background: var(--surface);
    }
    .kv-item:last-child { border-bottom: none; }
    .kv-meta { min-width: 0; flex: 1; }
    .kv-label {
      font-size: 13px;
      color: var(--ink-muted);
      margin-bottom: 2px;
    }
    .kv-val {
      font-size: 13px;
      color: var(--ink);
      word-break: break-all;
    }
    .note-line {
      font-size: 13px;
      color: var(--warn);
      background: var(--warn-soft);
      border-radius: var(--radius-sm);
      padding: 10px 12px;
      margin-bottom: 20px;
    }
    .sub-heading {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 10px;
    }
    .tier-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 8px;
    }
    .tier-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 14px 16px;
      border-radius: 12px;
      background: var(--surface-subtle);
      border: 1.5px solid var(--border);
      cursor: pointer;
      transition: background-color 0.16s var(--ease), border-color 0.16s var(--ease), box-shadow 0.16s var(--ease);
    }
    .tier-card:hover { border-color: var(--border-strong); }
    .tier-card input { position: absolute; opacity: 0; pointer-events: none; }
    .tier-card.selected {
      background: var(--accent-soft);
      border-color: var(--accent);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
    }
    .tier-card-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--ink);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tier-card-desc {
      font-size: 13px;
      color: var(--ink-secondary);
      line-height: 1.4;
    }
    .tier-tag {
      font-size: 12px;
      font-weight: 600;
      padding: 1px 7px;
      border-radius: 6px;
      background: var(--ok-soft);
      color: var(--ok);
    }
    .tier-tag.paid {
      background: var(--surface-strong);
      color: var(--ink-secondary);
    }
    @media (max-width: 560px) {
      .form-panel { padding: 20px 16px; }
      .tier-grid { grid-template-columns: 1fr; }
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
        <span class="crumb-current">创建新池</span>
      </div>
      <nav class="topbar-nav">
        <a href="/admin" class="nav-link">${ICONS.arrowLeft}返回概览</a>
        <button type="button" class="nav-link nav-icon-btn" id="themeToggle" aria-label="切换主题">${ICONS.moon}</button>
      </nav>
    </div>
  </header>

  <main class="container container-narrow">
    <div class="page-head">
      <div>
        <h1 class="page-title">创建 API 池</h1>
        <p class="page-sub">每个池拥有独立的 Auth Key、模型白名单与冷却隔离状态。</p>
      </div>
    </div>

    <div class="panel form-panel">
      <div class="error-box" id="errorMessage" role="alert"></div>
      <div class="loading-state" id="loading">正在创建池并写入 D1...</div>

      <form id="createPoolForm">
        <div class="form-section">
          <div class="field">
            <label class="field-label" for="poolName">池名称 *</label>
            <input class="input" type="text" id="poolName" required placeholder="例如：主力免费池">
          </div>
          <div class="field">
            <label class="field-label" for="poolDescription">描述（可选）</label>
            <textarea class="textarea" id="poolDescription" rows="2" placeholder="记录这批 Key 的来源或用途"></textarea>
          </div>
        </div>

        <div class="form-section">
          <div class="field">
            <div class="field-head">
              <label class="field-label" for="geminiKeys">Gemini API Keys *（每行一个）</label>
              <span class="field-counter" id="keyCounter">0 个 Key</span>
            </div>
            <textarea class="textarea mono" id="geminiKeys" required placeholder="AIzaSy...&#10;AIzaSy...&#10;AIzaSy..." style="min-height: 170px;"></textarea>
            <p class="field-help">自动忽略空行与首尾空格；允许长度不少于 20 位且仅包含字母、数字、连字符 (-) 和下划线 (_)。</p>
          </div>
        </div>

        <div class="form-section">
          <div class="field">
            <label class="field-label">池层级</label>
            <div class="tier-grid" role="radiogroup" aria-label="选择池层级">
              <label class="tier-card selected" id="tierFreeCard">
                <input type="radio" name="poolTier" value="free" checked>
                <span class="tier-card-title">
                  <span>全为免费层级</span>
                  <span class="tier-tag">推荐</span>
                </span>
                <span class="tier-card-desc">自动仅放行每日可免费调用的模型（如 helium、hydrogen、3.8-flash、gemma-4 等），拦截 Pro / Carbon / Neon / 生图等付费模型。</span>
              </label>
              <label class="tier-card" id="tierPaidCard">
                <input type="radio" name="poolTier" value="paid">
                <span class="tier-card-title">
                  <span>付费层级</span>
                  <span class="tier-tag paid">全模型</span>
                </span>
                <span class="tier-card-desc">放行全部模型（包含 Carbon、Neon、Pro、生图、Lyria 等），仍可通过下方白名单手动限定。</span>
              </label>
            </div>
            <p class="field-help" id="tierHint">已内置 ${FREE_TIER_MODELS.length} 个官方免费层级模型（依据 Google 官方 pricing 文档核对），无需手动挑选。</p>
          </div>
        </div>

        <div class="form-section">
          <div class="field">
            <label class="field-label" for="allowedModels">额外限定模型（可选）</label>
            <textarea class="textarea mono" id="allowedModels" rows="3" placeholder="留空即可：免费层级自动仅允许免费模型，付费层级允许全部模型"></textarea>
            <p class="field-help">填写后将在当前层级规则之上继续收紧白名单。</p>
          </div>

          <label class="switch-row" for="poolEnabled">
            <span class="switch-text">
              <strong>创建后立即启用</strong>
              <span>取消勾选将先保持停用状态，稍后可在详情页开启。</span>
            </span>
            <input type="checkbox" id="poolEnabled" checked>
          </label>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">创建池</button>
          <a href="/admin" class="btn btn-secondary">取消</a>
        </div>
      </form>

      <div class="result-box" id="resultBox">
        <div class="result-head">
          <span class="result-check">${ICONS.check}</span>
          <h2>池已创建</h2>
        </div>

        <div class="kv-list">
          <div class="kv-item">
            <div class="kv-meta">
              <div class="kv-label">Pool ID</div>
              <div class="kv-val mono" id="resultPoolId"></div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="copyPoolIdBtn">${ICONS.copy}复制</button>
          </div>
          <div class="kv-item">
            <div class="kv-meta">
              <div class="kv-label">Auth Key（调用凭证）</div>
              <div class="kv-val mono" id="resultAuthKey"></div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="copyAuthKeyBtn">${ICONS.copy}复制</button>
          </div>
        </div>

        <div class="note-line">请妥善保存上方 Auth Key，OpenAI 兼容接口与原生 Gemini 透传均使用该凭证鉴权。</div>

        <div class="sub-heading">接入端点</div>
        <div class="kv-list">
          <div class="kv-item">
            <div class="kv-meta">
              <div class="kv-label">OpenAI 兼容（Authorization: Bearer &lt;Auth Key&gt;）</div>
              <div class="kv-val mono" id="resultOpenAIEndpoint"></div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="copyOpenAIBtn">${ICONS.copy}复制</button>
          </div>
          <div class="kv-item">
            <div class="kv-meta">
              <div class="kv-label">原生 Gemini 透传（x-goog-api-key 或 ?key=）</div>
              <div class="kv-val mono" id="resultGeminiEndpoint"></div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="copyGeminiBtn">${ICONS.copy}复制</button>
          </div>
        </div>

        <div class="form-actions">
          <a id="managePoolLink" href="/admin" class="btn btn-primary">进入池详情</a>
          <a href="/admin" class="btn btn-secondary">返回概览</a>
        </div>
      </div>
    </div>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script>
    const KEY_PATTERN = /^[a-zA-Z0-9\\-_]{20,}$/;
    ${THEME_TOGGLE_JS}

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2400);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast('已复制 ' + label, 'success'))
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
        showToast('已复制 ' + label, 'success');
      } catch (e) {
        showToast('复制失败，请手动复制', 'error');
      }
      document.body.removeChild(ta);
    }

    function showError(message) {
      const el = document.getElementById('errorMessage');
      el.textContent = message;
      el.style.display = 'block';
    }

    function hideError() {
      document.getElementById('errorMessage').style.display = 'none';
    }

    const keysInput = document.getElementById('geminiKeys');
    const keyCounter = document.getElementById('keyCounter');
    keysInput.addEventListener('input', () => {
      const lines = keysInput.value.split('\\n').map((l) => l.trim()).filter(Boolean);
      const unique = new Set(lines).size;
      keyCounter.textContent = unique === lines.length
        ? lines.length + ' 个 Key'
        : lines.length + ' 行（去重后 ' + unique + ' 个）';
    });

    // 层级选择交互
    const tierFreeCard = document.getElementById('tierFreeCard');
    const tierPaidCard = document.getElementById('tierPaidCard');
    const tierHint = document.getElementById('tierHint');
    function syncTierUI() {
      const val = document.querySelector('input[name="poolTier"]:checked')?.value || 'free';
      tierFreeCard.classList.toggle('selected', val === 'free');
      tierPaidCard.classList.toggle('selected', val === 'paid');
      tierHint.textContent = val === 'free'
        ? '已内置 ${FREE_TIER_MODELS.length} 个官方免费层级模型（依据 Google 官方 pricing 文档核对），/v1/models 也会自动只返回免费模型。'
        : '付费层级默认放行上游全部模型，可在下方白名单中按需限制。';
    }
    document.querySelectorAll('input[name="poolTier"]').forEach((r) => r.addEventListener('change', syncTierUI));

    document.getElementById('createPoolForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const poolName = document.getElementById('poolName').value.trim();
      const poolDescription = document.getElementById('poolDescription').value.trim();
      const poolEnabled = document.getElementById('poolEnabled').checked;
      const poolTier = document.querySelector('input[name="poolTier"]:checked')?.value || 'free';
      const keyLines = keysInput.value.trim().split('\\n').map((l) => l.trim()).filter(Boolean);

      if (!poolName) { showError('请输入池名称'); return; }
      if (keyLines.length === 0) { showError('请至少输入一个 Gemini API Key'); return; }

      const invalidKeys = keyLines.filter((k) => !KEY_PATTERN.test(k));
      if (invalidKeys.length > 0) {
        showError('发现 ' + invalidKeys.length + ' 个格式无效的 Key（需至少 20 位字母/数字/-/_）：\\n' + invalidKeys[0]);
        return;
      }

      const allowedModelsText = document.getElementById('allowedModels').value.trim();
      const allowedModels = allowedModelsText
        ? allowedModelsText.split('\\n').map((m) => m.trim()).filter(Boolean)
        : [];

      const poolData = {
        name: poolName,
        description: poolDescription,
        tier: poolTier,
        geminiKeys: keyLines.map((key) => ({ key, enabled: true, weight: 1 })),
        allowedModels,
        enabled: poolEnabled,
      };

      document.getElementById('loading').style.display = 'block';
      document.getElementById('createPoolForm').style.display = 'none';

      try {
        const response = await fetch('/api/pools', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(poolData),
        });
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.success && result.pool) {
          const origin = window.location.origin;
          const poolId = String(result.pool.id || result.pool.poolId || '');
          const authKey = String(result.pool.authKey || '');
          const openAiUrl = origin + '/v1/chat/completions';
          const geminiUrl = origin + '/v1beta/models/gemini-2.5-flash:generateContent';

          document.getElementById('resultPoolId').textContent = poolId;
          document.getElementById('resultAuthKey').textContent = authKey;
          document.getElementById('resultOpenAIEndpoint').textContent = openAiUrl;
          document.getElementById('resultGeminiEndpoint').textContent = geminiUrl;
          document.getElementById('managePoolLink').setAttribute('href', '/admin/pools/' + encodeURIComponent(poolId));

          document.getElementById('copyPoolIdBtn').onclick = () => copyText(poolId, 'Pool ID');
          document.getElementById('copyAuthKeyBtn').onclick = () => copyText(authKey, 'Auth Key');
          document.getElementById('copyOpenAIBtn').onclick = () => copyText(openAiUrl, 'OpenAI 接口');
          document.getElementById('copyGeminiBtn').onclick = () => copyText(geminiUrl, 'Gemini 透传接口');

          document.getElementById('loading').style.display = 'none';
          document.getElementById('resultBox').style.display = 'block';
        } else {
          const detail = Array.isArray(result.errors) ? result.errors.join('；') : '';
          throw new Error(detail || result.message || result.error || '创建失败');
        }
      } catch (error) {
        document.getElementById('loading').style.display = 'none';
        document.getElementById('createPoolForm').style.display = 'block';
        showError('创建失败: ' + error.message);
      }
    });
  </script>
</body>
</html>`;
}
