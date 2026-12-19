// ==================== 统一设计系统（Frosted Glass / Liquid Console） ====================
// 苹果级克制毛玻璃材质：柔和环境光折射、高饱和度模糊、顶部镜面高光、细微噪点纹理

export const BRAND_MARK_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="5" cy="12" r="2.2"/>
  <circle cx="19" cy="6" r="2.2"/>
  <circle cx="19" cy="12" r="2.2"/>
  <circle cx="19" cy="18" r="2.2"/>
  <path d="M7.2 12h9.6M7 11l9.8-4.5M7 13l9.8 4.5"/>
</svg>`;

// 站点 Favicon（与导航栏品牌图标完全一致：圆角深色渐变底 + 白色三路路由节点）
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1d2739"/>
      <stop offset="100%" stop-color="#0b1220"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="18" fill="url(#g)"/>
  <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="17.25" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
  <g transform="translate(14 14) scale(1.5)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="5" cy="12" r="2.2"/>
    <circle cx="19" cy="6" r="2.2"/>
    <circle cx="19" cy="12" r="2.2"/>
    <circle cx="19" cy="18" r="2.2"/>
    <path d="M7.2 12h9.6M7 11l9.8-4.5M7 13l9.8 4.5"/>
  </g>
</svg>`;

export const FAVICON_LINKS_HTML = `<link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="shortcut icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/favicon.svg">
  <meta name="theme-color" content="#0b1220">`;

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

// 极细微 SVG 噪点纹理（赋予毛玻璃真实的物理磨砂质感）
const NOISE_SVG_DATA = "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")";

export const BASE_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #eef2f7;
    --mesh-1: rgba(56, 130, 246, 0.20);
    --mesh-2: rgba(20, 184, 166, 0.16);
    --mesh-3: rgba(148, 163, 184, 0.24);
    --mesh-4: rgba(99, 179, 237, 0.16);

    --surface: rgba(255, 255, 255, 0.62);
    --surface-strong: rgba(255, 255, 255, 0.78);
    --surface-subtle: rgba(15, 23, 42, 0.042);
    --surface-hover: rgba(255, 255, 255, 0.76);

    --glass-border: rgba(255, 255, 255, 0.76);
    --glass-border-outer: rgba(15, 23, 42, 0.075);
    --border: rgba(15, 23, 42, 0.08);
    --border-strong: rgba(15, 23, 42, 0.15);

    --glass-blur: blur(24px) saturate(175%);
    --glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.90), inset 0 -1px 0 rgba(255, 255, 255, 0.35), 0 8px 30px -8px rgba(15, 23, 42, 0.08), 0 0 0 1px var(--glass-border-outer);
    --glass-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 14px 36px -10px rgba(15, 23, 42, 0.13), 0 0 0 1px rgba(15, 23, 42, 0.11);
    --shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.06);
    --shadow-md: 0 14px 36px rgba(15, 23, 42, 0.14);

    --ink: #0b1220;
    --ink-secondary: #3f4b5e;
    --ink-muted: #5c677a;
    --accent: #0066ff;
    --accent-hover: #0052cc;
    --accent-soft: rgba(0, 102, 255, 0.11);
    --accent-glow: 0 6px 20px -4px rgba(0, 102, 255, 0.38);

    --ok: #0a7a4f;
    --ok-dot: #10b981;
    --ok-soft: rgba(16, 185, 129, 0.13);
    --warn: #9a5700;
    --warn-dot: #f59e0b;
    --warn-soft: rgba(245, 158, 11, 0.15);
    --danger: #b42318;
    --danger-dot: #ef4444;
    --danger-soft: rgba(239, 68, 68, 0.12);
    --auth-err: #7a271a;
    --auth-dot: #991b1b;
    --auth-soft: rgba(153, 27, 27, 0.12);
    --off: #5c677a;
    --off-dot: #94a3b8;

    --code-bg: rgba(11, 15, 23, 0.90);
    --code-ink: #e8edf4;
    --code-bar: rgba(22, 29, 41, 0.92);
    --topbar-bg: rgba(255, 255, 255, 0.64);
    --noise-opacity: 0.032;

    --radius: 16px;
    --radius-sm: 9px;
    --font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Roboto, sans-serif;
    --font-mono: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Monaco, Consolas, monospace;
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
  }

  html.dark {
    --bg: #070b12;
    --mesh-1: rgba(29, 108, 255, 0.24);
    --mesh-2: rgba(14, 165, 180, 0.17);
    --mesh-3: rgba(56, 80, 128, 0.26);
    --mesh-4: rgba(16, 185, 129, 0.11);

    --surface: rgba(19, 25, 36, 0.54);
    --surface-strong: rgba(26, 34, 48, 0.70);
    --surface-subtle: rgba(255, 255, 255, 0.048);
    --surface-hover: rgba(30, 39, 54, 0.68);

    --glass-border: rgba(255, 255, 255, 0.11);
    --glass-border-outer: rgba(0, 0, 0, 0.45);
    --border: rgba(255, 255, 255, 0.085);
    --border-strong: rgba(255, 255, 255, 0.16);

    --glass-blur: blur(26px) saturate(165%);
    --glass-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.13), inset 0 -1px 0 rgba(255, 255, 255, 0.02), 0 14px 38px -10px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06);
    --glass-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 18px 44px -10px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(255, 255, 255, 0.12);
    --shadow-sm: 0 2px 6px rgba(0, 0, 0, 0.35);
    --shadow-md: 0 18px 44px rgba(0, 0, 0, 0.6);

    --ink: #f2f5fa;
    --ink-secondary: #a6b0c0;
    --ink-muted: #7c8799;
    --accent: #3b82ff;
    --accent-hover: #5c98ff;
    --accent-soft: rgba(59, 130, 255, 0.18);
    --accent-glow: 0 6px 24px -4px rgba(59, 130, 255, 0.42);

    --ok: #34d399;
    --ok-dot: #10b981;
    --ok-soft: rgba(16, 185, 129, 0.16);
    --warn: #fbbf24;
    --warn-dot: #f59e0b;
    --warn-soft: rgba(245, 158, 11, 0.16);
    --danger: #f87171;
    --danger-dot: #ef4444;
    --danger-soft: rgba(239, 68, 68, 0.16);
    --auth-err: #fca5a5;
    --auth-dot: #dc2626;
    --auth-soft: rgba(220, 38, 38, 0.18);
    --off: #94a3b8;
    --off-dot: #64748b;

    --code-bg: rgba(5, 8, 13, 0.78);
    --code-ink: #e8edf4;
    --code-bar: rgba(255, 255, 255, 0.045);
    --topbar-bg: rgba(17, 23, 33, 0.60);
    --noise-opacity: 0.042;
  }

  /* 环境弥散光层：让毛玻璃有柔和通透的色彩可供折射 */
  body {
    position: relative;
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    background-color: var(--bg);
    background-image:
      radial-gradient(62% 52% at 10% 8%, var(--mesh-1) 0%, transparent 72%),
      radial-gradient(56% 48% at 88% 12%, var(--mesh-2) 0%, transparent 70%),
      radial-gradient(64% 58% at 78% 90%, var(--mesh-3) 0%, transparent 74%),
      radial-gradient(50% 45% at 18% 84%, var(--mesh-4) 0%, transparent 70%);
    background-attachment: fixed;
    color: var(--ink);
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
    transition: background-color 0.25s var(--ease), color 0.25s var(--ease);
  }

  /* 极细磨砂颗粒层 */
  body::before {
    content: "";
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
    opacity: var(--noise-opacity);
    background-image: ${NOISE_SVG_DATA};
    background-repeat: repeat;
    background-size: 180px 180px;
  }

  body > * { position: relative; z-index: 1; }

  .tnum { font-variant-numeric: tabular-nums; }
  .mono { font-family: var(--font-mono); }

  /* 悬浮毛玻璃导航胶囊 */
  .topbar {
    position: sticky;
    top: 12px;
    z-index: 50;
    max-width: 1200px;
    margin: 12px auto 0;
    padding: 0 20px;
  }
  .topbar-inner {
    height: 54px;
    padding: 0 14px 0 16px;
    border-radius: 15px;
    background: var(--topbar-bg);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    box-shadow: var(--glass-shadow);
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
    gap: 9px;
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
    width: 30px;
    height: 30px;
    border-radius: 9px;
    background: linear-gradient(145deg, #1d2739 0%, #0b1220 100%);
    color: #fff;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 4px 12px rgba(15, 23, 42, 0.18);
  }
  html.dark .brand-icon {
    background: linear-gradient(145deg, #4b91ff 0%, #0055e5 100%);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 4px 16px rgba(59, 130, 255, 0.35);
  }
  .crumb-sep {
    color: var(--ink-muted);
    opacity: 0.55;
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
    gap: 4px;
    flex-shrink: 0;
  }
  .nav-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 11px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-secondary);
    text-decoration: none;
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.16s var(--ease), color 0.16s var(--ease), border-color 0.16s var(--ease);
  }
  .nav-link:hover {
    background: var(--surface-subtle);
    border-color: var(--border);
    color: var(--ink);
  }
  .nav-icon-btn {
    width: 34px;
    padding: 0;
    justify-content: center;
  }

  /* 主容器 */
  .container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 26px 20px 60px;
  }
  .container-narrow {
    max-width: 780px;
  }

  /* 毛玻璃表面面板 */
  .panel {
    background: var(--surface);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius);
    box-shadow: var(--glass-shadow);
    transition: background-color 0.18s var(--ease), border-color 0.18s var(--ease), box-shadow 0.22s var(--ease), transform 0.22s var(--ease);
  }

  /* 按钮 */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 35px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 0.16s var(--ease), border-color 0.16s var(--ease), color 0.16s var(--ease), box-shadow 0.18s var(--ease), transform 0.16s var(--ease);
  }
  .btn:active:not(:disabled) { transform: translateY(0.5px) scale(0.985); }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-primary {
    background: linear-gradient(180deg, #1f78ff 0%, #005ce6 100%);
    color: #fff;
    border-color: rgba(255, 255, 255, 0.22);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.30), var(--accent-glow);
  }
  .btn-primary:hover:not(:disabled) {
    background: linear-gradient(180deg, #3385ff 0%, #0052cc 100%);
    transform: translateY(-1px);
  }
  .btn-secondary {
    background: var(--surface-strong);
    color: var(--ink);
    border-color: var(--glass-border);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6), 0 1px 3px rgba(15, 23, 42, 0.06), 0 0 0 1px var(--glass-border-outer);
  }
  html.dark .btn-secondary {
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 1px 4px rgba(0, 0, 0, 0.3);
  }
  .btn-secondary:hover:not(:disabled) {
    background: var(--surface-hover);
    border-color: var(--border-strong);
  }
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
    border-color: rgba(245, 158, 11, 0.28);
  }
  .btn-warn:hover:not(:disabled) {
    border-color: var(--warn-dot);
    background: rgba(245, 158, 11, 0.22);
  }
  .btn-danger {
    background: var(--danger-soft);
    color: var(--danger);
    border-color: rgba(239, 68, 68, 0.24);
  }
  .btn-danger:hover:not(:disabled) {
    border-color: var(--danger-dot);
    background: rgba(239, 68, 68, 0.20);
  }
  .btn-sm {
    height: 30px;
    padding: 0 11px;
    font-size: 13px;
    border-radius: 8px;
  }
  .btn-icon {
    width: 30px;
    height: 30px;
    padding: 0;
  }

  /* 语义状态点（带柔和光晕） */
  .dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot-healthy { background: var(--ok-dot); box-shadow: 0 0 0 2.5px var(--ok-soft); }
  .dot-short { background: var(--warn-dot); box-shadow: 0 0 0 2.5px var(--warn-soft); }
  .dot-daily { background: var(--danger-dot); box-shadow: 0 0 0 2.5px var(--danger-soft); }
  .dot-auth { background: var(--auth-dot); box-shadow: 0 0 0 2.5px var(--auth-soft); }
  .dot-disabled { background: var(--off-dot); }

  /* 比例健康度条 */
  .health-bar {
    display: flex;
    height: 7px;
    border-radius: 999px;
    overflow: hidden;
    background: var(--surface-subtle);
    box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08);
    gap: 1.5px;
  }
  .health-seg { height: 100%; min-width: 3px; border-radius: 999px; }
  .seg-healthy { background: linear-gradient(90deg, #10b981, #34d399); }
  .seg-short { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
  .seg-daily { background: linear-gradient(90deg, #ef4444, #f87171); }
  .seg-auth { background: linear-gradient(90deg, #991b1b, #dc2626); }
  .seg-disabled { background: var(--off-dot); }

  /* 毛玻璃 Toast */
  .toast {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(11, 18, 32, 0.84);
    backdrop-filter: blur(18px) saturate(160%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.14);
    padding: 10px 16px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 500;
    box-shadow: var(--shadow-md);
    opacity: 0;
    transform: translateY(10px) scale(0.98);
    pointer-events: none;
    z-index: 999;
    transition: opacity 0.2s var(--ease), transform 0.22s var(--ease);
  }
  .toast.show { opacity: 1; transform: translateY(0) scale(1); }
  .toast.error { background: rgba(180, 35, 24, 0.90); color: #fff; }
  html.dark .toast.success { background: rgba(242, 245, 250, 0.92); color: #070b12; }

  /* 毛玻璃输入控件 */
  .input, .textarea {
    width: 100%;
    background: var(--surface-strong);
    color: var(--ink);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-sm);
    padding: 9px 12px;
    font-family: inherit;
    font-size: 14px;
    line-height: 1.45;
    box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.04);
    transition: border-color 0.16s var(--ease), box-shadow 0.16s var(--ease), background-color 0.16s var(--ease);
  }
  .input:focus, .textarea:focus {
    outline: none;
    border-color: var(--accent);
    background: var(--surface-strong);
    box-shadow: 0 0 0 3.5px var(--accent-soft), inset 0 1px 1px rgba(15, 23, 42, 0.02);
  }
  .textarea { resize: vertical; min-height: 84px; }
  .input.mono, .textarea.mono { font-family: var(--font-mono); font-size: 13px; }

  @supports not (backdrop-filter: blur(8px)) {
    .panel, .topbar-inner { background: #ffffff; }
    html.dark .panel, html.dark .topbar-inner { background: #131924; }
  }

  @media (max-width: 600px) {
    .topbar { top: 8px; margin-top: 8px; padding: 0 12px; }
    .topbar-inner { border-radius: 13px; padding: 0 10px 0 12px; }
  }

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
