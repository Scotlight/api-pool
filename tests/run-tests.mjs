// 自动化测试套件：使用内存 D1 mock 与 fetch mock 验证全部核心逻辑
// 运行方式: node tests/run-tests.mjs

import assert from 'node:assert/strict';
import worker from '../src/index.js';
import {
  getNextPacificMidnightMs,
  classifyGeminiError,
  getPTTimeString,
  getBJTimeString,
} from '../src/utils.js';
import { COOLDOWN_REASONS, GLOBAL_MODEL_KEY } from '../src/constants.js';
import { clearCache } from '../src/d1-storage.js';
import { clearLocalCooldownCache } from '../src/failover.js';
import { convertOpenAIToGemini, convertGeminiToOpenAI } from '../src/gemini-forward.js';
import { parseFreeTierModelsFromPricingDoc, clearFreeTierMemoryCache } from '../src/free-tier-sync.js';

// ==================== 轻量内存 D1 Mock ====================
function createMockD1() {
  const pools = new Map();
  const authMappings = new Map();
  const sessions = new Map();
  const cooldowns = new Map(); // `${pool_id}::${key_id}::${model}` -> row
  const keyStats = new Map();  // `${pool_id}::${key_id}` -> row
  const usageBuckets = new Map(); // `${pool_id}::${bucket_minute}` -> row
  const systemMeta = new Map(); // key -> { key, value, updated_at }
  const modelStats = new Map(); // `${pool_id}::${model}` -> row
  const requestLogs = [];
  let nextLogId = 1;

  function exec(sql, params) {
    const s = sql.replace(/\s+/g, ' ').trim();
    const upper = s.toUpperCase();

    if (upper.startsWith('CREATE TABLE') || upper.startsWith('CREATE INDEX') || upper.startsWith('ALTER TABLE')) {
      return { results: [], meta: { changes: 0 } };
    }

    // pools
    if (upper.includes('INTO POOLS')) {
      const [id, config, created_at, updated_at] = params;
      const existing = pools.get(id);
      pools.set(id, {
        id,
        config,
        created_at: existing ? existing.created_at : created_at,
        updated_at,
      });
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.startsWith('SELECT ID, CONFIG FROM POOLS')) {
      return { results: [...pools.values()].sort((a, b) => b.updated_at - a.updated_at) };
    }
    if (upper.startsWith('SELECT CONFIG FROM POOLS WHERE ID = ?')) {
      const row = pools.get(params[0]);
      return { results: row ? [{ config: row.config }] : [] };
    }
    if (upper.startsWith('DELETE FROM POOLS WHERE ID = ?')) {
      return { results: [], meta: { changes: pools.delete(params[0]) ? 1 : 0 } };
    }

    // auth_mappings
    if (upper.includes('INTO AUTH_MAPPINGS')) {
      const [auth_key, pool_id, created_at] = params;
      authMappings.set(auth_key, { auth_key, pool_id, created_at });
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.startsWith('SELECT AUTH_KEY, POOL_ID FROM AUTH_MAPPINGS')) {
      return { results: [...authMappings.values()] };
    }
    if (upper.startsWith('SELECT POOL_ID FROM AUTH_MAPPINGS WHERE AUTH_KEY = ?')) {
      const row = authMappings.get(params[0]);
      return { results: row ? [{ pool_id: row.pool_id }] : [] };
    }
    if (upper.startsWith('DELETE FROM AUTH_MAPPINGS WHERE AUTH_KEY = ?')) {
      return { results: [], meta: { changes: authMappings.delete(params[0]) ? 1 : 0 } };
    }
    if (upper.startsWith('DELETE FROM AUTH_MAPPINGS WHERE POOL_ID = ?')) {
      let changes = 0;
      for (const [k, v] of authMappings) {
        if (v.pool_id === params[0]) { authMappings.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }

    // sessions
    if (upper.includes('INTO SESSIONS')) {
      const [token, created_at, expires_at] = params;
      sessions.set(token, { token, created_at, expires_at });
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.startsWith('SELECT EXPIRES_AT FROM SESSIONS WHERE TOKEN = ?')) {
      const row = sessions.get(params[0]);
      return { results: row ? [{ expires_at: row.expires_at }] : [] };
    }
    if (upper.startsWith('DELETE FROM SESSIONS WHERE TOKEN = ?')) {
      return { results: [], meta: { changes: sessions.delete(params[0]) ? 1 : 0 } };
    }
    if (upper.startsWith('DELETE FROM SESSIONS WHERE EXPIRES_AT < ?')) {
      let changes = 0;
      for (const [k, v] of sessions) {
        if (v.expires_at < params[0]) { sessions.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }

    // key_cooldowns
    if (upper.includes('INTO KEY_COOLDOWNS')) {
      const [pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at] = params;
      const ck = `${pool_id}::${key_id}::${model}`;
      const existing = cooldowns.get(ck);
      if (existing) {
        cooldowns.set(ck, {
          pool_id,
          key_id,
          model,
          status_code,
          reason: cooldown_until >= existing.cooldown_until ? reason : existing.reason,
          cooldown_until: Math.max(existing.cooldown_until, cooldown_until),
          consecutive_errors: existing.consecutive_errors + 1,
          last_error,
          updated_at,
        });
      } else {
        cooldowns.set(ck, { pool_id, key_id, model, status_code, reason, cooldown_until, consecutive_errors, last_error, updated_at });
      }
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.includes('FROM KEY_COOLDOWNS WHERE POOL_ID = ? AND COOLDOWN_UNTIL > ?')) {
      const [poolId, now] = params;
      const rows = [...cooldowns.values()]
        .filter(r => r.pool_id === poolId && r.cooldown_until > now)
        .sort((a, b) => a.cooldown_until - b.cooldown_until);
      return { results: rows };
    }
    if (upper.includes('FROM KEY_COOLDOWNS WHERE COOLDOWN_UNTIL > ?')) {
      const [now] = params;
      return { results: [...cooldowns.values()].filter(r => r.cooldown_until > now) };
    }
    if (upper.includes('FROM KEY_COOLDOWNS WHERE POOL_ID = ? AND KEY_ID = ? AND MODEL = ?')) {
      const [poolId, keyId, model] = params;
      const row = cooldowns.get(`${poolId}::${keyId}::${model}`);
      return { results: row ? [row] : [] };
    }
    if (upper.startsWith('DELETE FROM KEY_COOLDOWNS WHERE POOL_ID = ? AND KEY_ID = ? AND MODEL = ?')) {
      const ck = `${params[0]}::${params[1]}::${params[2]}`;
      return { results: [], meta: { changes: cooldowns.delete(ck) ? 1 : 0 } };
    }
    if (upper.startsWith('DELETE FROM KEY_COOLDOWNS WHERE POOL_ID = ? AND KEY_ID = ?')) {
      let changes = 0;
      for (const [k, v] of cooldowns) {
        if (v.pool_id === params[0] && v.key_id === params[1]) { cooldowns.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }
    if (upper.startsWith('DELETE FROM KEY_COOLDOWNS WHERE POOL_ID = ?')) {
      let changes = 0;
      for (const [k, v] of cooldowns) {
        if (v.pool_id === params[0]) { cooldowns.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }
    if (upper.startsWith('DELETE FROM KEY_COOLDOWNS WHERE COOLDOWN_UNTIL < ?')) {
      let changes = 0;
      for (const [k, v] of cooldowns) {
        if (v.cooldown_until < params[0]) { cooldowns.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }

    // key_stats
    if (upper.includes('INTO KEY_STATS')) {
      const [pool_id, key_id, succ, fail, r429, r5xx, pt, ct, tt, lat, last_used_at, last_status_code, last_error] = params;
      const sk = `${pool_id}::${key_id}`;
      const existing = keyStats.get(sk);
      if (existing) {
        keyStats.set(sk, {
          ...existing,
          total_requests: existing.total_requests + 1,
          success_requests: existing.success_requests + succ,
          failed_requests: existing.failed_requests + fail,
          error_429_count: existing.error_429_count + r429,
          error_5xx_count: existing.error_5xx_count + r5xx,
          prompt_tokens: existing.prompt_tokens + pt,
          completion_tokens: existing.completion_tokens + ct,
          total_tokens: existing.total_tokens + tt,
          total_latency_ms: (existing.total_latency_ms || 0) + (lat || 0),
          last_used_at,
          last_status_code,
          last_error,
        });
      } else {
        keyStats.set(sk, {
          pool_id, key_id,
          total_requests: 1,
          success_requests: succ,
          failed_requests: fail,
          error_429_count: r429,
          error_5xx_count: r5xx,
          prompt_tokens: pt,
          completion_tokens: ct,
          total_tokens: tt,
          total_latency_ms: lat || 0,
          last_used_at,
          last_status_code,
          last_error,
        });
      }
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.includes('FROM KEY_STATS WHERE POOL_ID = ?') && upper.includes('COALESCE(SUM(')) {
      const rows = [...keyStats.values()].filter(r => r.pool_id === params[0]);
      return {
        results: [{
          total_requests: rows.reduce((a, r) => a + r.total_requests, 0),
          success_requests: rows.reduce((a, r) => a + r.success_requests, 0),
          failed_requests: rows.reduce((a, r) => a + r.failed_requests, 0),
          error_429_count: rows.reduce((a, r) => a + r.error_429_count, 0),
          error_5xx_count: rows.reduce((a, r) => a + r.error_5xx_count, 0),
          prompt_tokens: rows.reduce((a, r) => a + r.prompt_tokens, 0),
          completion_tokens: rows.reduce((a, r) => a + r.completion_tokens, 0),
          total_tokens: rows.reduce((a, r) => a + r.total_tokens, 0),
          total_latency_ms: rows.reduce((a, r) => a + (r.total_latency_ms || 0), 0),
          last_request_time: rows.length ? Math.max(...rows.map(r => r.last_used_at || 0)) : null,
        }],
      };
    }
    if (upper.includes('FROM KEY_STATS') && upper.includes('COALESCE(SUM(')) {
      const rows = [...keyStats.values()];
      return {
        results: [{
          total_requests: rows.reduce((a, r) => a + r.total_requests, 0),
          success_requests: rows.reduce((a, r) => a + r.success_requests, 0),
          failed_requests: rows.reduce((a, r) => a + r.failed_requests, 0),
          error_429_count: rows.reduce((a, r) => a + r.error_429_count, 0),
          error_5xx_count: rows.reduce((a, r) => a + r.error_5xx_count, 0),
          prompt_tokens: rows.reduce((a, r) => a + r.prompt_tokens, 0),
          completion_tokens: rows.reduce((a, r) => a + r.completion_tokens, 0),
          total_tokens: rows.reduce((a, r) => a + r.total_tokens, 0),
          total_latency_ms: rows.reduce((a, r) => a + (r.total_latency_ms || 0), 0),
        }],
      };
    }
    if (upper.includes('FROM KEY_STATS WHERE POOL_ID = ?')) {
      return { results: [...keyStats.values()].filter(r => r.pool_id === params[0]) };
    }
    if (upper.startsWith('DELETE FROM KEY_STATS WHERE POOL_ID = ?')) {
      let changes = 0;
      for (const [k, v] of keyStats) {
        if (v.pool_id === params[0]) { keyStats.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }

    // usage_buckets
    if (upper.includes('INTO USAGE_BUCKETS')) {
      const [pool_id, bucket_minute, succ, fail, pt, ct, tokens] = params;
      const bk = `${pool_id}::${bucket_minute}`;
      const existing = usageBuckets.get(bk);
      if (existing) {
        usageBuckets.set(bk, {
          ...existing,
          requests: existing.requests + 1,
          success_requests: existing.success_requests + succ,
          failed_requests: existing.failed_requests + fail,
          prompt_tokens: (existing.prompt_tokens || 0) + (pt || 0),
          completion_tokens: (existing.completion_tokens || 0) + (ct || 0),
          tokens: existing.tokens + tokens,
        });
      } else {
        usageBuckets.set(bk, { pool_id, bucket_minute, requests: 1, success_requests: succ, failed_requests: fail, prompt_tokens: pt || 0, completion_tokens: ct || 0, tokens });
      }
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.includes('FROM USAGE_BUCKETS')) {
      let rows = [...usageBuckets.values()];
      let idx = 0;
      if (upper.includes('WHERE POOL_ID = ?')) {
        const pid = params[idx++];
        rows = rows.filter(r => r.pool_id === pid);
      }
      const startMin = params[idx++];
      rows = rows.filter(r => r.bucket_minute >= startMin);
      if (upper.includes('GROUP BY HOUR_BUCKET')) {
        const map = new Map();
        for (const r of rows) {
          const hb = Math.floor(r.bucket_minute / 60);
          const cur = map.get(hb) || { hour_bucket: hb, requests: 0, prompt_tokens: 0, completion_tokens: 0, tokens: 0 };
          cur.requests += r.requests;
          cur.prompt_tokens += r.prompt_tokens || 0;
          cur.completion_tokens += r.completion_tokens || 0;
          cur.tokens += r.tokens;
          map.set(hb, cur);
        }
        return { results: [...map.values()].sort((a, b) => a.hour_bucket - b.hour_bucket) };
      }
      return {
        results: [{
          rpm: rows.reduce((a, r) => a + r.requests, 0),
          rpd: rows.reduce((a, r) => a + r.requests, 0),
          success_rpd: rows.reduce((a, r) => a + r.success_requests, 0),
          failed_rpd: rows.reduce((a, r) => a + r.failed_requests, 0),
          tpm: rows.reduce((a, r) => a + r.tokens, 0),
          prompt_tpd: rows.reduce((a, r) => a + (r.prompt_tokens || 0), 0),
          completion_tpd: rows.reduce((a, r) => a + (r.completion_tokens || 0), 0),
          tpd: rows.reduce((a, r) => a + r.tokens, 0),
        }],
      };
    }

    // model_stats
    if (upper.includes('INTO MODEL_STATS')) {
      const [pool_id, model, succ, fail, r429, r5xx, pt, ct, tt, lat, last_used_at] = params;
      const mk = `${pool_id}::${model}`;
      const existing = modelStats.get(mk);
      if (existing) {
        modelStats.set(mk, {
          ...existing,
          total_requests: existing.total_requests + 1,
          success_requests: existing.success_requests + succ,
          failed_requests: existing.failed_requests + fail,
          error_429_count: existing.error_429_count + r429,
          error_5xx_count: existing.error_5xx_count + r5xx,
          prompt_tokens: existing.prompt_tokens + pt,
          completion_tokens: existing.completion_tokens + ct,
          total_tokens: existing.total_tokens + tt,
          total_latency_ms: existing.total_latency_ms + lat,
          last_used_at,
        });
      } else {
        modelStats.set(mk, { pool_id, model, total_requests: 1, success_requests: succ, failed_requests: fail, error_429_count: r429, error_5xx_count: r5xx, prompt_tokens: pt, completion_tokens: ct, total_tokens: tt, total_latency_ms: lat, last_used_at });
      }
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.includes('FROM MODEL_STATS WHERE POOL_ID = ?')) {
      return { results: [...modelStats.values()].filter(r => r.pool_id === params[0]).sort((a, b) => b.total_tokens - a.total_tokens) };
    }
    if (upper.includes('FROM MODEL_STATS')) {
      const map = new Map();
      for (const r of modelStats.values()) {
        const cur = map.get(r.model) || { model: r.model, total_requests: 0, success_requests: 0, failed_requests: 0, error_429_count: 0, error_5xx_count: 0, prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, total_latency_ms: 0, last_used_at: 0 };
        cur.total_requests += r.total_requests;
        cur.success_requests += r.success_requests;
        cur.failed_requests += r.failed_requests;
        cur.error_429_count += r.error_429_count;
        cur.error_5xx_count += r.error_5xx_count;
        cur.prompt_tokens += r.prompt_tokens;
        cur.completion_tokens += r.completion_tokens;
        cur.total_tokens += r.total_tokens;
        cur.total_latency_ms += r.total_latency_ms;
        cur.last_used_at = Math.max(cur.last_used_at, r.last_used_at || 0);
        map.set(r.model, cur);
      }
      return { results: [...map.values()].sort((a, b) => b.total_tokens - a.total_tokens) };
    }
    if (upper.startsWith('DELETE FROM MODEL_STATS WHERE POOL_ID = ?')) {
      let changes = 0;
      for (const [k, v] of modelStats) { if (v.pool_id === params[0]) { modelStats.delete(k); changes++; } }
      return { results: [], meta: { changes } };
    }

    // request_logs
    if (upper.includes('INTO REQUEST_LOGS')) {
      const [timestamp, pool_id, key_id, model, protocol, is_stream, status_code, attempts, prompt_tokens, completion_tokens, total_tokens, latency_ms, error_summary] = params;
      requestLogs.push({ id: nextLogId++, timestamp, pool_id, key_id, model, protocol, is_stream, status_code, attempts, prompt_tokens, completion_tokens, total_tokens, latency_ms, error_summary });
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.startsWith('DELETE FROM REQUEST_LOGS WHERE ID NOT IN')) {
      return { results: [], meta: { changes: 0 } };
    }
    if (upper.startsWith('DELETE FROM REQUEST_LOGS WHERE POOL_ID = ?')) {
      const before = requestLogs.length;
      for (let i = requestLogs.length - 1; i >= 0; i--) { if (requestLogs[i].pool_id === params[0]) requestLogs.splice(i, 1); }
      return { results: [], meta: { changes: before - requestLogs.length } };
    }
    if (upper.startsWith('DELETE FROM REQUEST_LOGS')) {
      const c = requestLogs.length;
      requestLogs.length = 0;
      return { results: [], meta: { changes: c } };
    }
    if (upper.includes('FROM REQUEST_LOGS')) {
      let rows = [...requestLogs];
      let pi = 0;
      if (upper.includes('POOL_ID = ?')) { const pid = params[pi++]; rows = rows.filter(r => r.pool_id === pid); }
      if (upper.includes('LOWER(MODEL) LIKE ?')) { const m = String(params[pi++]).replace(/%/g, ''); rows = rows.filter(r => r.model.toLowerCase().includes(m)); }
      if (upper.includes('PROTOCOL = ?')) { const pr = params[pi++]; rows = rows.filter(r => r.protocol === pr); }
      if (upper.includes('STATUS_CODE >= 200')) rows = rows.filter(r => r.status_code >= 200 && r.status_code < 300);
      else if (upper.includes('STATUS_CODE = 429')) rows = rows.filter(r => r.status_code === 429);
      else if (upper.includes('STATUS_CODE >= 500')) rows = rows.filter(r => r.status_code >= 500);
      else if (upper.includes('STATUS_CODE < 200')) rows = rows.filter(r => r.status_code < 200 || r.status_code >= 400);
      const limit = Number(params[pi] || 100);
      return { results: rows.sort((a, b) => b.id - a.id).slice(0, limit) };
    }
    if (upper.startsWith('DELETE FROM USAGE_BUCKETS WHERE POOL_ID = ?')) {
      let changes = 0;
      for (const [k, v] of usageBuckets) {
        if (v.pool_id === params[0]) { usageBuckets.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }
    if (upper.startsWith('DELETE FROM USAGE_BUCKETS WHERE BUCKET_MINUTE < ?')) {
      let changes = 0;
      for (const [k, v] of usageBuckets) {
        if (v.bucket_minute < params[0]) { usageBuckets.delete(k); changes++; }
      }
      return { results: [], meta: { changes } };
    }

    // system_meta
    if (upper.includes('INTO SYSTEM_META')) {
      const [key, value, updated_at] = params;
      systemMeta.set(key, { key, value, updated_at });
      return { results: [], meta: { changes: 1 } };
    }
    if (upper.startsWith('SELECT VALUE, UPDATED_AT FROM SYSTEM_META WHERE KEY = ?')) {
      const row = systemMeta.get(params[0]);
      return { results: row ? [{ value: row.value, updated_at: row.updated_at }] : [] };
    }

    throw new Error(`Unhandled mock SQL: ${s}`);
  }

  return {
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) { params = args; return stmt; },
        async all() { return exec(sql, params); },
        async first() { return exec(sql, params).results?.[0] || null; },
        async run() { return exec(sql, params); },
      };
      return stmt;
    },
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.all());
      return out;
    },
    _debug: { pools, cooldowns, keyStats, usageBuckets, sessions },
  };
}

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function makeEnv() {
  return {
    DB: createMockD1(),
    ADMIN_PASSWORD: 'test-strong-password-123',
    MAX_RETRIES: '5',
    RPM_COOLDOWN_MS: '60000',
    SERVER_ERROR_COOLDOWN_MS: '30000',
  };
}

console.log('Running api-pool v4.0 verification suite...\n');

// 1. Pacific midnight calculation (PDT & PST)
await test('getNextPacificMidnightMs handles summer PDT (CST 15:00) and winter PST (CST 16:00)', () => {
  const summer = Date.UTC(2026, 6, 15, 12, 0, 0); // July 15 (PDT, UTC-7)
  const summerReset = getNextPacificMidnightMs(summer, 0);
  assert.equal(getPTTimeString(summerReset), '2026-07-16 00:00:00');
  assert.equal(getBJTimeString(summerReset), '2026-07-16 15:00:00');

  const winter = Date.UTC(2026, 11, 19, 4, 0, 0); // Dec 19 (PST, UTC-8)
  const winterReset = getNextPacificMidnightMs(winter, 0);
  assert.equal(getPTTimeString(winterReset), '2026-12-19 00:00:00');
  assert.equal(getBJTimeString(winterReset), '2026-12-19 16:00:00');
});

// 2. Error classification
await test('classifyGeminiError distinguishes 429 daily, 429 RPM, 503, geo-block, invalid key, 400', () => {
  const dailyBody = JSON.stringify({
    error: {
      code: 429,
      message: 'You exceeded your current quota',
      details: [{
        '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
        violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }],
      }],
    },
  });
  const cDaily = classifyGeminiError(429, dailyBody, new Headers(), 'gemini-2.5-flash');
  assert.equal(cDaily.shouldRetry, true);
  assert.equal(cDaily.shouldCooldown, true);
  assert.equal(cDaily.reason, COOLDOWN_REASONS.DAILY_QUOTA);
  assert.ok(cDaily.cooldownUntil > Date.now() + 60 * 1000);

  const rpmBody = JSON.stringify({
    error: {
      code: 429,
      message: 'Please retry in 25s.',
      details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '25s' }],
    },
  });
  const cRpm = classifyGeminiError(429, rpmBody, new Headers(), 'gemini-2.5-flash');
  assert.equal(cRpm.reason, COOLDOWN_REASONS.RATE_LIMIT_RPM);
  assert.ok(cRpm.cooldownUntil - Date.now() <= 30000);
  assert.ok(cRpm.cooldownUntil - Date.now() >= 20000);

  const c503 = classifyGeminiError(503, 'Service Unavailable (HTML)', new Headers(), 'gemini-2.5-flash', 0);
  assert.equal(c503.shouldRetry, true);
  assert.equal(c503.reason, COOLDOWN_REASONS.SERVER_ERROR);
  assert.ok(c503.cooldownUntil - Date.now() <= 35000);

  const cGeo = classifyGeminiError(400, JSON.stringify({ error: { message: 'User location is not supported for the API use.' } }), new Headers(), 'gemini-2.5-flash');
  assert.equal(cGeo.isGeoBlocked, true);
  assert.equal(cGeo.shouldCooldown, false);
  assert.equal(cGeo.shouldRetry, false);

  const cBadKey = classifyGeminiError(400, JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }), new Headers(), 'gemini-2.5-flash');
  assert.equal(cBadKey.shouldCooldown, true);
  assert.equal(cBadKey.scope, 'global');
  assert.equal(cBadKey.modelKey, GLOBAL_MODEL_KEY);
  assert.equal(cBadKey.reason, COOLDOWN_REASONS.AUTH_ERROR);
});

// 3. OpenAI <-> Gemini converter
await test('OpenAI converter handles multi-system, tool_calls, tool response, reasoning_content', () => {
  const req = {
    model: 'gemini-2.5-flash',
    messages: [
      { role: 'system', content: 'Rule 1' },
      { role: 'developer', content: 'Rule 2' },
      { role: 'user', content: 'What is the weather in Tokyo?' },
      {
        role: 'assistant',
        content: '',
        tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_weather', arguments: '{"city":"Tokyo"}' } }],
      },
      { role: 'tool', tool_call_id: 'call_1', content: '{"temp":22}' },
    ],
    tools: [{
      type: 'function',
      function: {
        name: 'get_weather',
        description: 'Get weather',
        parameters: { type: 'object', additionalProperties: false, properties: { city: { type: 'string' } } },
      },
    }],
    reasoning_effort: 'low',
    response_format: { type: 'json_object' },
  };
  const gReq = convertOpenAIToGemini(req);
  assert.equal(gReq.system_instruction.parts.length, 2);
  assert.equal(gReq.tools[0].functionDeclarations[0].name, 'get_weather');
  assert.equal(gReq.tools[0].functionDeclarations[0].parameters.additionalProperties, undefined);
  assert.equal(gReq.generationConfig.responseMimeType, 'application/json');
  assert.equal(gReq.generationConfig.thinkingConfig.includeThoughts, true);
  const lastContent = gReq.contents[gReq.contents.length - 1];
  assert.equal(lastContent.parts[0].functionResponse.name, 'get_weather');

  const gRes = {
    candidates: [{
      content: {
        parts: [
          { thought: true, text: 'Let me think...' },
          { text: 'It is 22C in Tokyo.' },
        ],
      },
      finishReason: 'STOP',
    }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 8, totalTokenCount: 18 },
  };
  const oRes = convertGeminiToOpenAI(gRes, 'gemini-2.5-flash');
  assert.equal(oRes.choices[0].message.reasoning_content, 'Let me think...');
  assert.equal(oRes.choices[0].message.content, 'It is 22C in Tokyo.');
  assert.equal(oRes.usage.total_tokens, 18);
});

// 4. Full Worker integration: Auth bypass fix, pool creation, failover, daily freeze, passthrough, clear cooldown
await test('Admin auth bypass is fixed; unauthenticated requests are rejected', async () => {
  clearCache();
  clearLocalCooldownCache();
  const env = makeEnv();

  const rAdmin = await worker.fetch(new Request('https://example.com/admin'), env);
  assert.equal(rAdmin.status, 302);
  assert.equal(rAdmin.headers.get('Location'), '/login');

  const rApi = await worker.fetch(new Request('https://example.com/api/pools'), env);
  assert.equal(rApi.status, 401);

  const rHealth = await worker.fetch(new Request('https://example.com/health'), env);
  assert.equal(rHealth.status, 200);
  const health = await rHealth.json();
  assert.equal(health.status, 'ok');
  assert.ok(health.nextPacificReset.beijing.includes('CST'));

  const rLoginBad = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'wrong' }),
  }), env);
  assert.equal(rLoginBad.status, 401);

  const rLoginOk = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  }), env);
  assert.equal(rLoginOk.status, 200);
  const loginData = await rLoginOk.json();
  assert.equal(loginData.success, true);

  const cookie = rLoginOk.headers.get('Set-Cookie').split(';')[0];
  const rAuthed = await worker.fetch(new Request('https://example.com/api/pools', {
    headers: { Cookie: cookie },
  }), env);
  assert.equal(rAuthed.status, 200);
});

await test('Failover rotates past 429 daily & 503, freezes until PT midnight, supports native passthrough, and recovers on clear', async () => {
  clearCache();
  clearLocalCooldownCache();
  const env = makeEnv();

  // Login & create pool with 2 keys
  const loginRes = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  }), env);
  const cookie = loginRes.headers.get('Set-Cookie').split(';')[0];

  const createRes = await worker.fetch(new Request('https://example.com/api/pools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Test Pool',
      geminiKeys: [
        { key: 'AIzaSyTEST_KEY_ONE_0000000000000001', weight: 10 },
        { key: 'AIzaSyTEST_KEY_TWO_0000000000000002', weight: 10 },
      ],
    }),
  }), env);
  assert.equal(createRes.status, 201);
  const { pool } = await createRes.json();
  assert.ok(pool.authKey.startsWith('sk-pool-'));

  const originalFetch = globalThis.fetch;
  const calledKeys = [];
  let cooledKey = null;
  let forceFirstDaily429 = true;
  let forceSecond503 = false;

  globalThis.fetch = async (url, init = {}) => {
    const sentKey = new Headers(init.headers).get('x-goog-api-key');
    calledKeys.push({ url: String(url), key: sentKey });

    if (forceFirstDaily429) {
      forceFirstDaily429 = false;
      cooledKey = sentKey;
      return new Response(JSON.stringify({
        error: {
          code: 429,
          message: 'Quota exceeded',
          details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }],
        },
      }), { status: 429, headers: { 'Content-Type': 'application/json' } });
    }
    if (forceSecond503) {
      return new Response('<html>503 Service Unavailable</html>', { status: 503, headers: { 'Content-Type': 'text/html' } });
    }
    if (String(url).includes('streamGenerateContent')) {
      const sse = 'data: ' + JSON.stringify({
        candidates: [{ content: { parts: [{ thought: true, text: 'hmm' }, { text: 'hi!' }] }, finishReason: 'STOP' }],
        usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3, totalTokenCount: 8 },
      }) + '\n\n';
      return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'ok from ' + sentKey.slice(-4) }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 4, candidatesTokenCount: 2, totalTokenCount: 6 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    // Call 1: OpenAI non-stream -> first chosen key returns daily429, automatically fails over to second key!
    const chatRes = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-2.5-flash', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(chatRes.status, 200);
    const chatData = await chatRes.json();
    const healthyKey = calledKeys[1].key;
    assert.equal(chatData.choices[0].message.content, 'ok from ' + healthyKey.slice(-4));
    assert.equal(chatRes.headers.get('X-Pool-Attempts'), '2');

    // Call 2: Native Gemini passthrough -> cooledKey MUST be skipped, going straight to healthyKey in 1 attempt!
    calledKeys.length = 0;
    const nativeRes = await worker.fetch(new Request('https://example.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': pool.authKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'hello' }] }] }),
    }), env);
    assert.equal(nativeRes.status, 200);
    const nativeData = await nativeRes.json();
    assert.equal(nativeData.candidates[0].content.parts[0].text, 'ok from ' + healthyKey.slice(-4));
    assert.equal(calledKeys.length, 1);
    assert.equal(calledKeys[0].key, healthyKey);
    assert.notEqual(calledKeys[0].key, cooledKey);

    // Call 3: OpenAI streaming with thinking content
    const streamRes = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({
        model: 'gemini-2.5-flash',
        messages: [{ role: 'user', content: 'think' }],
        stream: true,
        stream_options: { include_usage: true },
      }),
    }), env);
    assert.equal(streamRes.status, 200);
    const streamText = await streamRes.text();
    assert.ok(streamText.includes('"reasoning_content":"hmm"'));
    assert.ok(streamText.includes('"content":"hi!"'));
    assert.ok(streamText.includes('[DONE]'));

    // Call 4: healthyKey returns non-JSON HTML 503 -> must NOT crash with 500 JSON parse error!
    forceSecond503 = true;
    const exhaustedRes = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-2.5-flash', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(exhaustedRes.status, 429);
    assert.ok(Number(exhaustedRes.headers.get('Retry-After')) > 0);
    assert.ok(exhaustedRes.headers.get('X-Pool-Next-Reset'));

    // Verify enriched detail endpoint reports both cooldowns, atomic stats, modelStats, and recentLogs
    const detailRes = await worker.fetch(new Request(`https://example.com/api/pools/${pool.id}`, {
      headers: { Cookie: cookie },
    }), env);
    const detail = await detailRes.json();
    assert.equal(detail.success, true);
    assert.equal(detail.pool.cooldownSummary.dailyExhausted, 1);
    assert.equal(detail.pool.cooldownSummary.shortCooldown, 1);
    assert.equal(detail.pool.cooldownSummary.healthy, 0);
    // Non-stream (6) + native passthrough (6) + OpenAI streaming (8) = 20 real tokens!
    assert.equal(detail.pool.metrics.totalTokens, 20);
    assert.equal(detail.pool.modelStats.length, 1);
    assert.equal(detail.pool.modelStats[0].total_tokens, 20);
    assert.ok(detail.pool.recentLogs.length >= 4);

    // /api/logs returns records and /admin/logs renders cleanly
    const logsRes = await worker.fetch(new Request(`https://example.com/api/logs?poolId=${pool.id}`, { headers: { Cookie: cookie } }), env);
    assert.equal(logsRes.status, 200);
    const logsData = await logsRes.json();
    assert.ok(logsData.logs.some(l => l.protocol === 'gemini' && l.total_tokens === 6));
    assert.ok(logsData.logs.some(l => l.protocol === 'openai' && l.is_stream === 1 && l.total_tokens === 8));
    const logsHtml = await worker.fetch(new Request('https://example.com/admin/logs', { headers: { Cookie: cookie } }), env);
    assert.equal(logsHtml.status, 200);

    // Clear cooldowns and verify both recover immediately
    const clearRes = await worker.fetch(new Request(`https://example.com/api/pools/${pool.id}/cooldowns/clear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    }), env);
    const clearData = await clearRes.json();
    assert.equal(clearData.success, true);
    assert.equal(clearData.cleared, 2);

    // Admin UI pages render cleanly without runtime errors
    const dashHtml = await worker.fetch(new Request('https://example.com/admin', { headers: { Cookie: cookie } }), env);
    assert.equal(dashHtml.status, 200);
    const detailHtml = await worker.fetch(new Request(`https://example.com/admin/pools/${pool.id}`, { headers: { Cookie: cookie } }), env);
    assert.equal(detailHtml.status, 200);
    const createHtml = await worker.fetch(new Request('https://example.com/admin/create-pool', { headers: { Cookie: cookie } }), env);
    assert.equal(createHtml.status, 200);

    // Key 1 works again once cooled record cleared
    forceSecond503 = false;
    const afterClearRes = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-2.5-flash', messages: [{ role: 'user', content: 'recovered' }] }),
    }), env);
    assert.equal(afterClearRes.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// 5. Native passthrough with ?key= auth & query param preservation
await test('Native passthrough supports ?key=sk-pool-... auth, strips client key, preserves alt=sse', async () => {
  clearCache();
  clearLocalCooldownCache();
  const env = makeEnv();

  const loginRes = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  }), env);
  const cookie = loginRes.headers.get('Set-Cookie').split(';')[0];

  const createRes = await worker.fetch(new Request('https://example.com/api/pools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Passthrough Pool',
      allowedModels: ['gemini-2.5-flash'],
      geminiKeys: ['AIzaSyPASS_KEY_00000000000000000001'],
    }),
  }), env);
  const { pool } = await createRes.json();

  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedKey = '';
  globalThis.fetch = async (url, init = {}) => {
    capturedUrl = String(url);
    capturedKey = new Headers(init.headers).get('x-goog-api-key');
    return new Response('data: {"ok":true}\n\n', { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  try {
    // Disallowed model should be rejected with 403
    const denied = await worker.fetch(new Request(`https://example.com/v1beta/models/gemini-2.5-pro:generateContent?key=${pool.authKey}`, {
      method: 'POST',
      body: JSON.stringify({ contents: [] }),
    }), env);
    assert.equal(denied.status, 403);

    // Allowed model with /gemini prefix & alt=sse
    const ok = await worker.fetch(new Request(`https://example.com/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${pool.authKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'hi' }] }] }),
    }), env);
    assert.equal(ok.status, 200);
    assert.equal(capturedKey, 'AIzaSyPASS_KEY_00000000000000000001');
    assert.ok(capturedUrl.includes('/v1beta/models/gemini-2.5-flash:streamGenerateContent'));
    assert.ok(capturedUrl.includes('alt=sse'));
    assert.ok(!capturedUrl.includes(pool.authKey));
    assert.ok(!capturedUrl.includes('key='));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// 6. Free-tier pool automatically allows free models and blocks paid-only models
await test('Free-tier pool auto-allows free models and blocks paid-only models on both protocols', async () => {
  clearCache();
  clearLocalCooldownCache();
  const env = makeEnv();

  const loginRes = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  }), env);
  const cookie = loginRes.headers.get('Set-Cookie').split(';')[0];

  const createRes = await worker.fetch(new Request('https://example.com/api/pools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Free Only Pool',
      tier: 'free',
      geminiKeys: ['AIzaSyFREE_KEY_00000000000000000001'],
    }),
  }), env);
  const { pool } = await createRes.json();
  assert.equal(pool.tier, 'free');

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  try {
    // Paid-only model rejected on OpenAI endpoint
    const blockedOai = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-4-carbon', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(blockedOai.status, 403);
    const errBody = await blockedOai.json();
    assert.ok(errBody.error.message.includes('免费层级'));

    // Paid-only image model rejected on native passthrough
    const blockedNative = await worker.fetch(new Request(`https://example.com/v1beta/models/gemini-3-pro-image:generateContent?key=${pool.authKey}`, {
      method: 'POST',
      body: JSON.stringify({ contents: [] }),
    }), env);
    assert.equal(blockedNative.status, 403);

    // Free model allowed on OpenAI endpoint
    const okFree = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-3.8-flash', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(okFree.status, 200);

    // Gemma 4 allowed on native passthrough
    const okGemma = await worker.fetch(new Request(`https://example.com/v1beta/models/gemma-4-31b-it:generateContent?key=${pool.authKey}`, {
      method: 'POST',
      body: JSON.stringify({ contents: [] }),
    }), env);
    assert.equal(okGemma.status, 200);

    // Switching tier to paid unlocks gemini-4-carbon
    const switchRes = await worker.fetch(new Request(`https://example.com/api/pools/${pool.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ tier: 'paid' }),
    }), env);
    assert.equal(switchRes.status, 200);

    const okAfterSwitch = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-4-carbon', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(okAfterSwitch.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// 7. Auto free-tier pricing parser & runtime limit: 0 learning
await test('Auto free-tier pricing parser & runtime limit:0 learning work cleanly', async () => {
  clearCache();
  clearLocalCooldownCache();
  clearFreeTierMemoryCache();

  const sampleMd = `
## Gemini Test Free {#gemini-test-free}
*\`gemini-test-free\`*
<table><tr><th>Feature</th><th>Free Tier</th><th>Paid Tier</th></tr><tr><td>Input</td><td>Free of charge</td><td>$0.10</td></tr></table>

## Gemini Test Paid {#gemini-test-paid}
*\`gemini-test-paid\`*
<table><tr><th>Feature</th><th>Free Tier</th><th>Paid Tier</th></tr><tr><td>Input</td><td>Not available</td><td>$2.00</td></tr></table>

## [Gemma 9](https://example.com) {#gemma-9}
<table><tr><th>Feature</th><th>Free Tier</th><th>Paid Tier</th></tr><tr><td>Input</td><td>Free of charge</td><td>Not available</td></tr></table>
`;
  const parsed = parseFreeTierModelsFromPricingDoc(sampleMd);
  assert.ok(parsed.freeModels.includes('gemini-test-free'));
  assert.ok(parsed.freeModels.includes('gemma-9*'));
  assert.ok(parsed.paidOnlyModels.includes('gemini-test-paid'));

  const env = makeEnv();
  const loginRes = await worker.fetch(new Request('https://example.com/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
  }), env);
  const cookie = loginRes.headers.get('Set-Cookie').split(';')[0];

  const createRes = await worker.fetch(new Request('https://example.com/api/pools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      name: 'Auto Learn Pool',
      tier: 'free',
      geminiKeys: ['AIzaSyLEARN_KEY_00000000000000000001'],
    }),
  }), env);
  const { pool } = await createRes.json();

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: {
      code: 429,
      message: 'Quota exceeded for metric: free_tier_requests, limit: 0, model: gemini-3.6-flash',
      details: [{ violations: [{ quotaValue: '0' }] }],
    },
  }), { status: 429, headers: { 'Content-Type': 'application/json' } });

  try {
    // First call hits Google limit:0 -> returns 429 without cooling key, AND learns gemini-3.6-flash is paid-only!
    const r1 = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-3.6-flash', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(r1.status, 429);

    // Key must NOT be cooled!
    const detailRes = await worker.fetch(new Request(`https://example.com/api/pools/${pool.id}`, { headers: { Cookie: cookie } }), env);
    const detail = await detailRes.json();
    assert.equal(detail.pool.cooldownSummary.healthy, 1);

    // Second call is immediately blocked with 403 by the learned paid-only list!
    const r2 = await worker.fetch(new Request('https://example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.authKey}` },
      body: JSON.stringify({ model: 'gemini-3.6-flash', messages: [{ role: 'user', content: 'hi' }] }),
    }), env);
    assert.equal(r2.status, 403);
  } finally {
    globalThis.fetch = originalFetch;
    clearFreeTierMemoryCache();
  }
});

console.log(`\nFinished: ${passed} passed${process.exitCode ? ' (with failures)' : ''}.`);
