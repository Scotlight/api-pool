// ==================== 池创建页面 ====================
// 批量导入 Gemini Keys，创建后展示 Auth Key 与双协议接入地址

export function generateCreatePoolHTML() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>创建新池 - 多池管理系统</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f4f6fb;
      color: #1f2937;
      padding: 20px;
      min-height: 100vh;
    }
    .page-wrap {
      max-width: 840px;
      margin: 0 auto;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 28px 30px;
      border-radius: 16px;
      margin-bottom: 24px;
      box-shadow: 0 10px 24px rgba(102, 126, 234, 0.3);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .header h1 { font-size: 1.85rem; margin-bottom: 6px; }
    .header p { opacity: 0.92; font-size: 0.95rem; }
    .nav-link {
      background: rgba(255, 255, 255, 0.2);
      color: white;
      text-decoration: none;
      padding: 9px 16px;
      border-radius: 10px;
      font-weight: 600;
      font-size: 0.9rem;
      border: 1px solid rgba(255, 255, 255, 0.3);
      backdrop-filter: blur(8px);
      transition: background 0.2s;
    }
    .nav-link:hover { background: rgba(255, 255, 255, 0.3); }
    .container {
      background: white;
      padding: 30px;
      border-radius: 16px;
      box-shadow: 0 4px 16px rgba(17, 24, 39, 0.08);
      border: 1px solid #e5e7eb;
    }
    .form-group { margin-bottom: 20px; }
    label {
      display: block;
      margin-bottom: 8px;
      font-weight: 700;
      color: #374151;
      font-size: 0.95rem;
    }
    .help-text {
      font-size: 0.82rem;
      color: #6b7280;
      margin-top: 6px;
      line-height: 1.45;
    }
    input[type="text"], textarea {
      width: 100%;
      padding: 11px 13px;
      border: 1.5px solid #d1d5db;
      border-radius: 10px;
      font-size: 14px;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    input[type="text"]:focus, textarea:focus {
      outline: none;
      border-color: #667eea;
      box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.16);
    }
    textarea {
      resize: vertical;
      min-height: 76px;
      line-height: 1.5;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .checkbox-group {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
    }
    .checkbox-group input[type="checkbox"] {
      width: 18px;
      height: 18px;
      accent-color: #667eea;
      cursor: pointer;
    }
    .checkbox-group label {
      margin: 0;
      cursor: pointer;
    }
    .form-actions {
      display: flex;
      gap: 12px;
      margin-top: 26px;
      flex-wrap: wrap;
    }
    .btn {
      padding: 11px 22px;
      border: none;
      border-radius: 10px;
      cursor: pointer;
      font-size: 0.95rem;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.2s;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .btn-primary {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    .btn-primary:hover { opacity: 0.94; transform: translateY(-1px); }
    .btn-secondary {
      background: #e5e7eb;
      color: #374151;
    }
    .btn-secondary:hover { background: #d1d5db; }
    .btn-copy {
      background: #667eea;
      color: white;
      padding: 6px 12px;
      font-size: 0.8rem;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .btn-copy:hover { background: #5568d3; }
    .error-message {
      background: #fee2e2;
      border: 1px solid #fecaca;
      color: #991b1b;
      padding: 13px 16px;
      border-radius: 10px;
      margin-bottom: 20px;
      display: none;
      white-space: pre-line;
      font-size: 0.9rem;
    }
    .loading {
      text-align: center;
      padding: 36px 20px;
      color: #667eea;
      font-weight: 600;
      font-size: 1.05rem;
      display: none;
    }
    .result-box {
      background: #f0f4ff;
      border: 1.5px solid #c7d2fe;
      padding: 24px;
      border-radius: 14px;
      display: none;
    }
    .result-box h3 {
      color: #4338ca;
      margin-bottom: 16px;
      font-size: 1.25rem;
    }
    .kv-row {
      background: #ffffff;
      border: 1px solid #e0e7ff;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .kv-main {
      min-width: 0;
      flex: 1;
    }
    .kv-label {
      font-size: 0.78rem;
      font-weight: 700;
      color: #6b7280;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .kv-value {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9rem;
      color: #1f2937;
      word-break: break-all;
    }
    .endpoint-section {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid #c7d2fe;
    }
    .endpoint-section h4 {
      color: #374151;
      font-size: 0.95rem;
      margin-bottom: 10px;
    }
    .warn-note {
      background: #fef3c7;
      border: 1px solid #fde68a;
      color: #92400e;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 0.86rem;
      margin: 14px 0 18px;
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
  <div class="page-wrap">
    <div class="header">
      <div>
        <h1>🎯 创建新池</h1>
        <p>批量导入 Gemini API Keys，创建独立认证的隔离池</p>
      </div>
      <a href="/admin" class="nav-link">← 返回管理后台</a>
    </div>

    <div class="container">
      <div class="error-message" id="errorMessage"></div>
      <div class="loading" id="loading">⏳ 正在创建池...</div>

      <form id="createPoolForm">
        <div class="form-group">
          <label for="poolName">池名称 *</label>
          <input type="text" id="poolName" required placeholder="例如：生产环境池">
          <div class="help-text">为这个池起一个容易识别的名字</div>
        </div>

        <div class="form-group">
          <label for="poolDescription">池描述</label>
          <textarea id="poolDescription" placeholder="例如：用于生产环境的 OpenAI 兼容与 Gemini 原生透传调用"></textarea>
          <div class="help-text">可选：描述这个池的用途</div>
        </div>

        <div class="form-group">
          <label for="geminiKeys">Gemini API Keys *（每行一个，支持批量导入）</label>
          <textarea id="geminiKeys" class="mono" required placeholder="AIzaSyABC123...&#10;AIzaSyDEF456...&#10;AIzaSyGHI789..." style="min-height: 160px;"></textarea>
          <div class="help-text">
            每行输入一个 API Key（常见格式如 <code>AIzaSy...</code>），自动去除首尾空格与空行。允许长度 ≥ 20 且仅包含字母、数字、连字符 (-) 和下划线 (_)。
          </div>
        </div>

        <div class="form-group">
          <label for="allowedModels">允许的模型（可选）</label>
          <textarea id="allowedModels" class="mono" placeholder="留空表示允许所有模型，或每行输入一个模型名：&#10;gemini-2.5-pro&#10;gemini-2.5-flash"></textarea>
          <div class="help-text">留空表示允许所有模型；填写后仅允许列表中的模型调用。</div>
        </div>

        <div class="form-group">
          <div class="checkbox-group">
            <input type="checkbox" id="poolEnabled" checked>
            <label for="poolEnabled">启用此池</label>
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn btn-primary">✓ 创建池</button>
          <a href="/admin" class="btn btn-secondary">取消</a>
        </div>
      </form>

      <div class="result-box" id="resultBox">
        <h3>✓ 池创建成功！</h3>

        <div class="kv-row">
          <div class="kv-main">
            <div class="kv-label">Pool ID</div>
            <div class="kv-value" id="resultPoolId"></div>
          </div>
          <button type="button" class="btn-copy" id="copyPoolIdBtn">📋 复制</button>
        </div>

        <div class="kv-row">
          <div class="kv-main">
            <div class="kv-label">Auth Key（调用凭证）</div>
            <div class="kv-value" id="resultAuthKey"></div>
          </div>
          <button type="button" class="btn-copy" id="copyAuthKeyBtn">📋 复制</button>
        </div>

        <div class="warn-note">
          ⚠️ 请妥善保存 Auth Key，后续调用 OpenAI 兼容接口与原生 Gemini 透传接口均使用此密钥。
        </div>

        <div class="endpoint-section">
          <h4>🔌 接入端点速查</h4>

          <div class="kv-row">
            <div class="kv-main">
              <div class="kv-label">OpenAI 兼容接口（Authorization: Bearer &lt;Auth Key&gt;）</div>
              <div class="kv-value" id="resultOpenAIEndpoint"></div>
            </div>
            <button type="button" class="btn-copy" id="copyOpenAIBtn">📋 复制</button>
          </div>

          <div class="kv-row">
            <div class="kv-main">
              <div class="kv-label">原生 Gemini 透传接口（x-goog-api-key: &lt;Auth Key&gt; 或 ?key=...）</div>
              <div class="kv-value" id="resultGeminiEndpoint"></div>
            </div>
            <button type="button" class="btn-copy" id="copyGeminiBtn">📋 复制</button>
          </div>
        </div>

        <div class="form-actions">
          <a id="managePoolLink" href="/admin" class="btn btn-primary">📝 进入池详情管理</a>
          <a href="/admin" class="btn btn-secondary">返回管理后台</a>
        </div>
      </div>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const KEY_PATTERN = /^[a-zA-Z0-9\\-_]{20,}$/;

    function showToast(msg, type = 'success') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + type;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.className = 'toast'; }, 2600);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast('✓ 已复制 ' + label, 'success');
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
        showToast('✓ 已复制 ' + label, 'success');
      } catch (e) {
        showToast('✗ 复制失败，请手动复制', 'error');
      }
      document.body.removeChild(ta);
    }

    function showError(message) {
      const errorEl = document.getElementById('errorMessage');
      errorEl.textContent = message;
      errorEl.style.display = 'block';
    }

    function hideError() {
      const errorEl = document.getElementById('errorMessage');
      errorEl.style.display = 'none';
    }

    document.getElementById('createPoolForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const poolName = document.getElementById('poolName').value.trim();
      const poolDescription = document.getElementById('poolDescription').value.trim();
      const poolEnabled = document.getElementById('poolEnabled').checked;

      const keysText = document.getElementById('geminiKeys').value.trim();
      const keyLines = keysText.split('\\n').map(line => line.trim()).filter(Boolean);

      if (!poolName) {
        showError('请输入池名称');
        return;
      }

      if (keyLines.length === 0) {
        showError('请至少输入一个 Gemini API Key');
        return;
      }

      const invalidKeys = keyLines.filter(key => !KEY_PATTERN.test(key));
      if (invalidKeys.length > 0) {
        showError(
          '发现 ' + invalidKeys.length + ' 个格式无效的 Key！\\n\\n' +
          'Key 需至少 20 位，且仅包含字母 (A-Z, a-z)、数字 (0-9)、连字符 (-) 和下划线 (_)。\\n\\n' +
          '第一个无效 Key: ' + invalidKeys[0]
        );
        return;
      }

      const geminiKeys = keyLines.map(key => ({
        key,
        enabled: true,
        weight: 1
      }));

      const allowedModelsText = document.getElementById('allowedModels').value.trim();
      const allowedModels = allowedModelsText
        ? allowedModelsText.split('\\n').map(m => m.trim()).filter(Boolean)
        : [];

      const poolData = {
        name: poolName,
        description: poolDescription,
        geminiKeys,
        allowedModels,
        enabled: poolEnabled
      };

      document.getElementById('loading').style.display = 'block';
      document.getElementById('createPoolForm').style.display = 'none';

      try {
        const response = await fetch('/api/pools', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(poolData)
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
          document.getElementById('copyOpenAIBtn').onclick = () => copyText(openAiUrl, 'OpenAI 兼容接口');
          document.getElementById('copyGeminiBtn').onclick = () => copyText(geminiUrl, '原生 Gemini 透传接口');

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
