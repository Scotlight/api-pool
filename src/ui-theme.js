// ==================== 统一设计系统（Precision Console） ====================
// 供登录页、控制面板、创建池页与池详情页共享的样式 Token、SVG 图标与顶栏

export const BRAND_MARK_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="5" cy="12" r="2.2"/>
  <circle cx="19" cy="6" r="2.2"/>
  <circle cx="19" cy="12" r="2.2"/>
  <circle cx="19" cy="18" r="2.2"/>
  <path d="M7.2 12h9.6M7 11l9.8-4.5M7 13l9.8 4.5"/>
</svg>`;

export const ICONS = {
  sun: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  moon: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  plus: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  logout: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>`,
  copy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
  refresh: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>`,
  trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`,
  chevronRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
  arrowLeft: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>`,
  eye: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`,
  clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  key: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3"/></svg>`,
  external: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>`,
};

// 在 <head> 最前执行，避免暗黑模式刷新闪烁
export const THEME_INIT_SCRIPT = `<script>
(function(){try{if(localStorage.getItem('theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();
</script>`;

export const BASE_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #f6f7f8;
    --surface: #ffffff;
    --surface-subtle: #f1f3f5;
    --surface-hover: #f8f9fb;
    --border: #e4e7ec;
    --border-strong: #d0d5dd;
    --ink: #0e1116;
    --ink-secondary: #475467;
    --ink-muted: #667085;
    --accent: #0f62fe;
    --accent-hover: #0353e9;
    --accent-soft: #edf4ff;
    --ok: #0e7a4e;
    --ok-dot: #10b981;
    --ok-soft: #ecfdf5;
    --warn: #a15c07;
    --warn-dot: #f59e0b;
    --warn-soft: #fffbeb;
    --danger: #b42318;
    --danger-dot: #ef4444;
    --danger-soft: #fef2f2;
    --auth-err: #7a271a;
    --auth-dot: #991b1b;
    --auth-soft: #fef3f2;
    --off: #667085;
    --off-dot: #98a2b3;
    --code-bg: #0e1116;
    --code-ink: #e5e7eb;
    --code-bar: #161b22;
    --topbar-bg: rgba(255, 255, 255, 0.86);
    --shadow-sm: 0 1px 2px rgba(16, 24, 40, 0.04);
    --shadow-md: 0 4px 14px rgba(16, 24, 40, 0.08);
    --radius: 10px;
    --radius-sm: 7px;
    --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Roboto, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Monaco, Consolas, monospace;
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
  }

  html.dark {
    --bg: #0b0d10;
    --surface: #12161b;
    --surface-subtle: #181d24;
    --surface-hover: #1b212a;
    --border: #232a35;
    --border-strong: #323b49;
    --ink: #f3f4f6;
    --ink-secondary: #a1a9b8;
    --ink-muted: #7c8594;
    --accent: #4589ff;
    --accent-hover: #6ea4ff;
    --accent-soft: rgba(69, 137, 255, 0.14);
    --ok: #34d399;
    --ok-dot: #10b981;
    --ok-soft: rgba(16, 185, 129, 0.12);
    --warn: #fbbf24;
    --warn-dot: #f59e0b;
    --warn-soft: rgba(245, 158, 11, 0.12);
    --danger: #f87171;
    --danger-dot: #ef4444;
    --danger-soft: rgba(239, 68, 68, 0.12);
    --auth-err: #fca5a5;
    --auth-dot: #dc2626;
    --auth-soft: rgba(220, 38, 38, 0.14);
    --off: #9ca3af;
    --off-dot: #6b7280;
    --code-bg: #090b0e;
    --code-ink: #e5e7eb;
    --code-bar: #12161b;
    --topbar-bg: rgba(18, 22, 27, 0.86);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.25);
    --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.42);
  }

  body {
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    background: var(--bg);
    color: var(--ink);
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
    transition: background-color 0.2s var(--ease), color 0.2s var(--ease);
  }

  .tnum { font-variant-numeric: tabular-nums; }
  .mono { font-family: var(--font-mono); }

  /* 顶部单行导航栏 */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 50;
    height: 56px;
    background: var(--topbar-bg);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
  }
  .topbar-inner {
    max-width: 1200px;
    height: 100%;
    margin: 0 auto;
    padding: 0 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .brand-group {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ink);
    text-decoration: none;
    font-weight: 700;
    font-size: 15px;
    letter-spacing: -0.02em;
    white-space: nowrap;
  }
  .brand-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: var(--ink);
    color: var(--surface);
  }
  html.dark .brand-icon {
    background: var(--accent);
    color: #fff;
  }
  .crumb-sep {
    color: var(--border-strong);
    display: inline-flex;
    flex-shrink: 0;
  }
  .crumb-current {
    color: var(--ink-secondary);
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .topbar-nav {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .nav-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 10px;
    border-radius: var(--radius-sm);
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-secondary);
    text-decoration: none;
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s var(--ease), color 0.15s var(--ease), border-color 0.15s var(--ease);
  }
  .nav-link:hover {
    background: var(--surface-subtle);
    color: var(--ink);
  }
  .nav-icon-btn {
    width: 32px;
    padding: 0;
    justify-content: center;
  }

  /* 主容器 */
  .container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 28px 20px 56px;
  }
  .container-narrow {
    max-width: 760px;
  }

  /* 按钮 */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 34px;
    padding: 0 13px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease), color 0.15s var(--ease), opacity 0.15s var(--ease);
  }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-primary {
    background: var(--accent);
    color: #fff;
  }
  .btn-primary:hover:not(:disabled) { background: var(--accent-hover); }
  .btn-secondary {
    background: var(--surface);
    color: var(--ink);
    border-color: var(--border-strong);
  }
  .btn-secondary:hover:not(:disabled) { background: var(--surface-subtle); }
  .btn-ghost {
    background: transparent;
    color: var(--ink-secondary);
    border-color: transparent;
  }
  .btn-ghost:hover:not(:disabled) {
    background: var(--surface-subtle);
    color: var(--ink);
  }
  .btn-warn {
    background: var(--warn-soft);
    color: var(--warn);
    border-color: transparent;
  }
  .btn-warn:hover:not(:disabled) {
    border-color: var(--warn-dot);
  }
  .btn-danger {
    background: var(--danger-soft);
    color: var(--danger);
    border-color: transparent;
  }
  .btn-danger:hover:not(:disabled) {
    border-color: var(--danger-dot);
  }
  .btn-danger-solid {
    background: var(--danger);
    color: #fff;
  }
  .btn-danger-solid:hover:not(:disabled) { opacity: 0.9; }
  .btn-sm {
    height: 28px;
    padding: 0 10px;
    font-size: 13px;
  }
  .btn-icon {
    width: 28px;
    height: 28px;
    padding: 0;
  }

  /* 语义状态点 */
  .dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot-healthy { background: var(--ok-dot); }
  .dot-short { background: var(--warn-dot); }
  .dot-daily { background: var(--danger-dot); }
  .dot-auth { background: var(--auth-dot); }
  .dot-disabled { background: var(--off-dot); }

  /* 统一表面面板 */
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
  }

  /* 比例健康度条 */
  .health-bar {
    display: flex;
    height: 6px;
    border-radius: 999px;
    overflow: hidden;
    background: var(--surface-subtle);
    gap: 1px;
  }
  .health-seg { height: 100%; min-width: 2px; }
  .seg-healthy { background: var(--ok-dot); }
  .seg-short { background: var(--warn-dot); }
  .seg-daily { background: var(--danger-dot); }
  .seg-auth { background: var(--auth-dot); }
  .seg-disabled { background: var(--off-dot); }

  /* 统一 Toast */
  .toast {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: var(--ink);
    color: var(--surface);
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    box-shadow: var(--shadow-md);
    opacity: 0;
    transform: translateY(8px);
    pointer-events: none;
    z-index: 999;
    transition: opacity 0.2s var(--ease), transform 0.2s var(--ease);
  }
  .toast.show { opacity: 1; transform: translateY(0); }
  .toast.error { background: var(--danger); color: #fff; }
  .toast.success { background: #0e1116; color: #fff; }
  html.dark .toast.success { background: #f3f4f6; color: #0b0d10; }

  /* 输入控件 */
  .input, .textarea {
    width: 100%;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-sm);
    padding: 9px 12px;
    font-family: inherit;
    font-size: 14px;
    line-height: 1.45;
    transition: border-color 0.15s var(--ease), box-shadow 0.15s var(--ease);
  }
  .input:focus, .textarea:focus {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }
  .textarea { resize: vertical; min-height: 84px; }
  .input.mono, .textarea.mono { font-family: var(--font-mono); font-size: 13px; }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
    }
  }
`;

export const THEME_TOGGLE_JS = `
  (function initThemeToggle() {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    const sunSvg = ${JSON.stringify(ICONS.sun)};
    const moonSvg = ${JSON.stringify(ICONS.moon)};
    function sync() {
      const dark = document.documentElement.classList.contains('dark');
      btn.innerHTML = dark ? sunSvg : moonSvg;
      btn.setAttribute('aria-label', dark ? '切换为浅色模式' : '切换为深色模式');
      btn.title = dark ? '切换为浅色模式' : '切换为深色模式';
    }
    btn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {}
      sync();
      if (typeof window.__onThemeChange === 'function') window.__onThemeChange(isDark);
    });
    sync();
  })();
`;
