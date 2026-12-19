// ==================== 会话管理模块 ====================
// 处理管理员认证与 D1 持久化会话管理

import { generateRandomKey } from './utils.js';
import { initializeDatabase } from './d1-storage.js';

export const SESSION_TIMEOUT_MS = 30 * 24 * 60 * 60 * 1000; // 30 天
export const SESSION_TIMEOUT_SECONDS = 30 * 24 * 60 * 60; // 30 天（秒）

function getAdminPassword(env) {
  const password = env?.ADMIN_PASSWORD;
  if (!password) {
    throw new Error('未配置 ADMIN_PASSWORD 环境变量');
  }
  return password;
}

/**
 * 常量时间字符串比较，避免时序攻击
 */
function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

export function verifyAdminPassword(env, password) {
  try {
    const adminPassword = getAdminPassword(env);
    return timingSafeEqualStr(String(password || ''), String(adminPassword));
  } catch (error) {
    console.error('验证密码失败:', error.message);
    return false;
  }
}

export async function login(env, password) {
  if (!env?.ADMIN_PASSWORD) {
    return {
      success: false,
      message: "服务端未配置 ADMIN_PASSWORD 环境变量",
    };
  }

  if (!verifyAdminPassword(env, password)) {
    return {
      success: false,
      message: "密码错误",
    };
  }

  const sessionToken = generateRandomKey(32);
  const now = Date.now();
  const expiresAt = now + SESSION_TIMEOUT_MS;

  try {
    await initializeDatabase(env.DB);
    await env.DB.prepare(`
      INSERT OR REPLACE INTO sessions (token, created_at, expires_at)
      VALUES (?, ?, ?)
    `).bind(sessionToken, now, expiresAt).run();

    return {
      success: true,
      sessionToken,
      expiresAt,
    };
  } catch (error) {
    console.error('保存 session 到 D1 失败:', error);
    return {
      success: false,
      message: "登录失败，请稍后重试",
    };
  }
}

export async function validateSession(env, sessionToken) {
  if (!sessionToken) return false;
  try {
    await initializeDatabase(env.DB);
    const result = await env.DB.prepare(
      'SELECT expires_at FROM sessions WHERE token = ?'
    ).bind(sessionToken).first();

    if (!result) return false;

    if (Date.now() > result.expires_at) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?')
        .bind(sessionToken).run();
      return false;
    }
    return true;
  } catch (error) {
    console.error('验证 session 失败:', error);
    return false;
  }
}

export async function logout(env, sessionToken) {
  if (!sessionToken) return false;
  try {
    await initializeDatabase(env.DB);
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?')
      .bind(sessionToken).run();
    return true;
  } catch (error) {
    console.error('登出失败:', error);
    return false;
  }
}

export function createSessionCookie(token, maxAge = SESSION_TIMEOUT_SECONDS) {
  return `session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return `session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function extractSessionToken(request) {
  const cookieHeader = request.headers.get('Cookie');
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map(c => c.trim());
    for (const cookie of cookies) {
      if (cookie.startsWith('session=')) {
        return cookie.substring(8);
      }
    }
  }
  const authHeader = request.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.substring(7).trim();
    // Do not confuse pool auth keys with admin sessions
    if (!bearer.startsWith('sk-pool-')) {
      return bearer;
    }
  }
  return null;
}

export async function verifyAdminRequest(env, request) {
  const sessionToken = extractSessionToken(request);
  if (!sessionToken) return false;
  return await validateSession(env, sessionToken);
}

export async function cleanupExpiredSessions(env) {
  try {
    await initializeDatabase(env.DB);
    const result = await env.DB.prepare(
      'DELETE FROM sessions WHERE expires_at < ?'
    ).bind(Date.now()).run();
    return result.meta?.changes || 0;
  } catch (error) {
    console.error('清理过期 session 失败:', error);
    return 0;
  }
}

export async function getActiveSessionCount(env) {
  try {
    await initializeDatabase(env.DB);
    const result = await env.DB.prepare(
      'SELECT COUNT(*) as count FROM sessions WHERE expires_at > ?'
    ).bind(Date.now()).first();
    return result?.count || 0;
  } catch (error) {
    console.error('获取活跃 session 数量失败:', error);
    return 0;
  }
}
