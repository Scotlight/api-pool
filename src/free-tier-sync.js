// ==================== 免费层级模型自动同步与运行时学习模块 ====================
// 1. 直接拉取 Google 官方 pricing.md，自动解析最新 Free Tier / Paid-only 模型清单
// 2. 缓存到 D1 system_meta 表（24 小时自动过期），失败时平滑回退到内置基线
// 3. 运行时若遇到 429 "limit: 0"，自动把该模型标记为付费专属，无需人工维护

import { FREE_TIER_MODELS, PAID_ONLY_PATTERNS, isFreeTierModel as staticIsFree } from './constants.js';
import { initializeDatabase } from './d1-storage.js';
import { Logger, normalizeModelName } from './utils.js';

export const OFFICIAL_PRICING_MD_URL = 'https://aistudio.google.com/docs/pricing.md';
const META_KEY_REGISTRY = 'free_tier_registry';
const META_KEY_LEARNED_PAID = 'learned_paid_models';
const REGISTRY_TTL_MS = 24 * 60 * 60 * 1000; // 24 小时

let memoryRegistry = null;
let memoryLearnedPaid = null;
let memoryLoadedAt = 0;

/**
 * 解析 Google 官方 pricing.md 文本，自动区分免费层级模型与纯付费模型
 */
export function parseFreeTierModelsFromPricingDoc(markdown) {
  const freeSet = new Set();
  const paidOnlySet = new Set();

  if (!markdown || typeof markdown !== 'string') {
    return { freeModels: [], paidOnlyModels: [] };
  }

  const sections = markdown.split(/(?=^##\s)/m);
  for (const sec of sections) {
    const firstLine = sec.split('\n')[0] || '';
    if (!firstLine.startsWith('## ')) continue;
    if (/pricing for tools|pricing for agents|notes/i.test(firstLine)) continue;

    // 从标题和开头描述行提取官方模型 ID
    const topSlice = sec.slice(0, 700);
    const codeIds = [...topSlice.matchAll(/`([a-z0-9][a-z0-9._-]{2,})`/gi)]
      .map((m) => m[1].toLowerCase())
      .filter((id) => /^(gemini|gemma|imagen|veo|lyria|nano|antigravity|text-embedding|aqa)/.test(id));

    const anchorMatch = firstLine.match(/\{#([a-z0-9._-]+)\}/i);
    const hasFree = /Free of charge/i.test(sec);
    const hasPaidOnly = /<th>\s*Free Tier\s*<\/th>/i.test(sec) && !hasFree && /Not available/i.test(sec);

    if (hasFree) {
      for (const id of codeIds) freeSet.add(id);
      if (codeIds.length === 0 && anchorMatch && /^gemma/i.test(anchorMatch[1])) {
        freeSet.add(anchorMatch[1].toLowerCase() + '*');
      }
    } else if (hasPaidOnly) {
      for (const id of codeIds) paidOnlySet.add(id);
    }
  }

  return {
    freeModels: [...freeSet].sort(),
    paidOnlyModels: [...paidOnlySet].sort(),
  };
}

async function ensureMetaTable(db) {
  await initializeDatabase(db);
  await db.prepare(`CREATE TABLE IF NOT EXISTS system_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
}

async function readMeta(db, key) {
  try {
    await ensureMetaTable(db);
    const row = await db.prepare('SELECT value, updated_at FROM system_meta WHERE key = ?').bind(key).first();
    if (!row) return null;
    return { value: JSON.parse(row.value), updatedAt: row.updated_at };
  } catch (err) {
    Logger.warn(`读取 system_meta[${key}] 失败:`, err.message);
    return null;
  }
}

async function writeMeta(db, key, value) {
  await ensureMetaTable(db);
  const now = Date.now();
  await db.prepare(`
    INSERT INTO system_meta (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).bind(key, JSON.stringify(value), now).run();
  return now;
}

/**
 * 从官方 pricing.md 拉取并同步最新免费层级模型表到 D1
 */
export async function syncFreeTierRegistry(env) {
  try {
    const res = await fetch(OFFICIAL_PRICING_MD_URL, {
      method: 'GET',
      headers: {
        Accept: 'text/markdown, text/plain, */*',
        'User-Agent': 'gemini-api-pool/4.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const text = await res.text();
    const parsed = parseFreeTierModelsFromPricingDoc(text);
    if (parsed.freeModels.length < 5) {
      throw new Error(`解析结果异常过少 (${parsed.freeModels.length})`);
    }

    const registry = {
      source: OFFICIAL_PRICING_MD_URL,
      freeModels: parsed.freeModels,
      paidOnlyModels: parsed.paidOnlyModels,
      syncedAt: Date.now(),
    };

    if (env?.DB) {
      await writeMeta(env.DB, META_KEY_REGISTRY, registry);
    }
    memoryRegistry = registry;
    memoryLoadedAt = Date.now();
    Logger.info(`已自动同步免费模型清单: ${registry.freeModels.length} 免费 / ${registry.paidOnlyModels.length} 付费专属`);
    return { success: true, registry };
  } catch (err) {
    Logger.warn('自动同步官方免费模型清单失败，继续使用缓存/基线:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * 加载当前有效的免费清单与运行时学习到的付费专属模型
 */
export async function getFreeTierState(env, { autoSync = false } = {}) {
  const now = Date.now();

  if (!memoryRegistry || now - memoryLoadedAt > 5 * 60 * 1000) {
    if (env?.DB) {
      const regMeta = await readMeta(env.DB, META_KEY_REGISTRY);
      if (regMeta?.value?.freeModels) memoryRegistry = regMeta.value;
      const paidMeta = await readMeta(env.DB, META_KEY_LEARNED_PAID);
      if (Array.isArray(paidMeta?.value)) memoryLearnedPaid = new Set(paidMeta.value);
    }
    memoryLoadedAt = now;
  }

  const isStale = !memoryRegistry || (now - (memoryRegistry.syncedAt || 0) > REGISTRY_TTL_MS);
  if (autoSync && isStale) {
    await syncFreeTierRegistry(env);
  }

  const freeModels = memoryRegistry?.freeModels || FREE_TIER_MODELS;
  const paidOnlyModels = memoryRegistry?.paidOnlyModels || [];
  const learnedPaid = memoryLearnedPaid ? [...memoryLearnedPaid] : [];

  return {
    source: memoryRegistry?.source || 'builtin-baseline',
    syncedAt: memoryRegistry?.syncedAt || null,
    freeModels,
    paidOnlyModels,
    learnedPaid,
    isAutoSynced: Boolean(memoryRegistry?.syncedAt),
  };
}

/**
 * 运行时自动学习：若在免费层级池遇到 Google 返回 limit: 0，记为付费专属模型
 */
export async function learnModelAsPaidOnly(env, modelName) {
  const id = normalizeModelName(modelName).toLowerCase();
  if (!id) return;
  if (!memoryLearnedPaid) memoryLearnedPaid = new Set();
  if (memoryLearnedPaid.has(id)) return;
  memoryLearnedPaid.add(id);

  if (env?.DB) {
    try {
      await writeMeta(env.DB, META_KEY_LEARNED_PAID, [...memoryLearnedPaid].sort());
      Logger.info(`运行时自动识别付费专属模型 (limit: 0): ${id}`);
    } catch (err) {
      Logger.warn('保存 learned_paid_models 失败:', err.message);
    }
  }
}

/**
 * 结合官方自动同步清单 + 运行时学习结果 + 静态兜底，判断模型是否免费可用
 */
export function checkModelIsFree(modelId, state = null) {
  const id = normalizeModelName(modelId).toLowerCase();
  if (!id) return false;

  // 1. 运行时已确认 limit: 0（付费专属）
  if (state?.learnedPaid?.includes(id)) return false;

  // 2. 官方 pricing.md 明确标记为 Paid-only
  if (state?.paidOnlyModels?.includes(id)) return false;

  // 3. 官方 pricing.md 明确标记为 Free of charge（含通配符如 gemma-4*）
  if (Array.isArray(state?.freeModels)) {
    for (const entry of state.freeModels) {
      if (entry.endsWith('*')) {
        if (id.startsWith(entry.slice(0, -1))) return true;
      } else if (id === entry) {
        return true;
      }
    }
    // 兼容常用动态别名（若底层 flash/lite 免费）
    if (id === 'gemini-flash-latest' || id === 'gemini-flash-lite-latest') return true;
  }

  // 4. 静态兜底规则
  if (PAID_ONLY_PATTERNS.some((re) => re.test(id))) return false;
  return staticIsFree(id);
}

/**
 * 异步版本（供路由和 API 直接调用）
 */
export async function isModelFreeDynamic(env, modelId) {
  const state = await getFreeTierState(env, { autoSync: false });
  return checkModelIsFree(modelId, state);
}

/**
 * 清除内存缓存（测试用）
 */
export function clearFreeTierMemoryCache() {
  memoryRegistry = null;
  memoryLearnedPaid = null;
  memoryLoadedAt = 0;
}
