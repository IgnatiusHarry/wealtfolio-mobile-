// lib/authMiddleware.js — API route authentication + rate limiting
import supabaseServer from './supabaseServer';
import { DEMO_USER } from './dummyData';

// Demo mode: when no Supabase project is configured, the whole app runs on
// dummy data. Endpoints check `req.isDemo` and return synthetic payloads.
export const DEMO_MODE = !process.env.NEXT_PUBLIC_SUPABASE_URL;

// On-demand demo: visitors can opt into dummy data even when a real Supabase
// project IS configured (via `?demo=1`, an `x-demo-mode` header, or the
// `wf-demo=1` cookie set by the "Try the demo" button). This is only honored
// for unauthenticated requests — a real signed-in user is never served demo
// data (see the guard in withAuth, which sets req.user from the session first).
export function wantsDemo(req) {
  const q = req.query?.demo;
  if (q === '1' || q === 'true') return true;
  const header = req.headers['x-demo-mode'];
  if (header === '1' || header === 'true') return true;
  const cookieHeader = req.headers.cookie || '';
  if (/(?:^|;\s*)wf-demo=1(?:;|$)/.test(cookieHeader)) return true;
  return false;
}

// Simple in-memory rate limiter (per IP)
const rateLimits = new Map();
const RATE_WINDOW = 60000; // 1 minute
const RATE_MAX = 60;       // max 60 requests per minute

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW) {
    rateLimits.set(ip, { start: now, count: 1 });
    return true;
  }
  entry.count++;
  return entry.count <= RATE_MAX;
}

// Allowed tables for /api/data
export const ALLOWED_TABLES = [
  'accounts',
  'portfolio',
  'investment_assets',
  'investment_transactions',
  'transactions',
  'fx_rates',
  'fx_history',
  'asset_prices',
  'budget_config',
  'portfolio_snapshot',
  'v_portfolio_live',
  'v_transactions_idr',
];

// SQL injection prevention for /api/sql
export const ALLOWED_SQL_PREFIXES = ['SELECT', 'WITH']; // read-only

export const BLOCKED_SQL_PATTERNS = [
  /DROP\s/i, /DELETE\s/i, /TRUNCATE\s/i, /ALTER\s/i,
  /CREATE\s/i, /INSERT\s/i, /UPDATE\s/i, /GRANT\s/i,
  /REVOKE\s/i, /EXEC\s/i, /EXECUTE\s/i, /pg_sleep/i,
  /COPY\s/i, /pg_read_file/i, /pg_write_file/i,
];

/**
 * Validates Supabase auth session from request cookies
 * Returns { user, error } — user is null if not authenticated
 */
export async function validateSession(req) {
  const cookieHeader = req.headers.cookie || '';
  const allowDevBypass = process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_AUTH_BYPASS === 'true';

  // Local/dev bypass used by the login page.
  // Never allow this in production.
  if (allowDevBypass && cookieHeader.includes('sb-dev-auth-token=true')) {
    return {
      user: {
        id: process.env.DEV_BYPASS_USER_ID || 'dev-local-user',
        email: process.env.DEV_BYPASS_USER_EMAIL || 'dev@local',
      },
      error: null,
    };
  }
  
  // Extract Supabase auth token from cookies (sb-<project-ref>-auth-token)
  let accessToken = null;

  // Method 1: Parse Supabase auth cookie dynamically (no hardcoded project ref)
  // Handles: single cookie, chunked (.0/.1), base64-prefixed, raw JWT formats
  const cookies = cookieHeader.split(';').map(c => c.trim());
  const cookieMap = {};
  for (const cookie of cookies) {
    const idx = cookie.indexOf('=');
    if (idx <= 0) continue;
    cookieMap[cookie.substring(0, idx)] = cookie.substring(idx + 1);
  }

  // Collect all sb-*-auth-token cookies (including chunked: .0, .1, ...)
  const authCookieBase = Object.keys(cookieMap).find(k => /^sb-[a-z0-9]+-auth-token$/i.test(k));
  let rawCookieValue = authCookieBase ? cookieMap[authCookieBase] : null;

  // Try chunked cookies (.0 + .1 + ...) if base cookie not found or short
  if (!rawCookieValue) {
    const chunkBase = Object.keys(cookieMap).find(k => /^sb-[a-z0-9]+-auth-token\.0$/i.test(k));
    if (chunkBase) {
      const baseKey = chunkBase.replace(/\.0$/, '');
      const chunks = [cookieMap[chunkBase]];
      for (let i = 1; cookieMap[`${baseKey}.${i}`]; i++) chunks.push(cookieMap[`${baseKey}.${i}`]);
      rawCookieValue = chunks.join('');
    }
  }

  if (rawCookieValue) {
    try {
      let raw = decodeURIComponent(rawCookieValue);
      // Handle base64- prefix (new Supabase SSR format)
      if (raw.startsWith('base64-')) {
        raw = Buffer.from(raw.slice(7), 'base64').toString('utf8');
      }
      // If it's already a JWT (starts with eyJ), use directly
      if (raw.startsWith('eyJ')) {
        accessToken = raw;
      } else {
        const parsed = JSON.parse(raw);
        accessToken = parsed.access_token
          || parsed.currentSession?.access_token
          || null;
      }
    } catch {
      // Fallback: use raw value directly if it looks like a JWT
      const decoded = rawCookieValue.startsWith('eyJ') ? rawCookieValue : null;
      accessToken = decoded;
    }
  }
  
  // Method 2: Authorization header
  if (!accessToken) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      accessToken = authHeader.substring(7);
    }
  }

  if (!accessToken) {
    return { user: null, error: 'Not authenticated' };
  }

  // Verify with Supabase
  try {
    const { data: { user }, error } = await supabaseServer.auth.getUser(accessToken);
    if (error || !user) {
      return { user: null, error: 'Invalid or expired session', accessToken: null };
    }
    return { user, error: null, accessToken };
  } catch (e) {
    return { user: null, error: 'Auth verification failed', accessToken: null };
  }
}

/**
 * Middleware wrapper for API routes
 * Usage: export default withAuth(async (req, res) => { ... })
 * 
 * Options:
 *   - requireAuth: boolean (default true)
 *   - allowedMethods: string[] (default ['POST', 'GET'])
 */
export function withAuth(handler, options = {}) {
  const { requireAuth = true, allowedMethods = ['POST', 'GET', 'PUT', 'DELETE'], allowDemo = false } = options;
  
  return async (req, res) => {
    const allowDevBypass = process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_AUTH_BYPASS === 'true';

    // 1. Rate limiting
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 
               req.headers['x-real-ip'] || 
               req.connection?.remoteAddress || 
               'unknown';
    
    if (!checkRateLimit(ip)) {
      return res.status(429).json({ error: 'Rate limit exceeded. Try again in a minute.' });
    }

    // 2. Method check
    if (!allowedMethods.includes(req.method)) {
      return res.status(405).json({ error: `${req.method} not allowed` });
    }

    // 3. Auth check
    let { user, error, accessToken } = await validateSession(req);
    
    // Internal Job Secret Bypass (for background tasks like /api/chat/process-job)
    const jobSecret = req.headers['x-job-secret'];
    const internalSecret = process.env.AI_JOB_SECRET || process.env.CRON_SECRET || process.env.DASHBOARD_ACCESS_CODE;
    
    if (jobSecret && internalSecret && jobSecret === internalSecret) {
      const targetUserId = req.headers['x-user-id'];
      if (targetUserId) {
        user = { id: targetUserId, email: 'internal-job@system', isInternal: true };
        // For internal jobs, we use the Service Role client but scoped to the target user
        // Note: req.db initialization below will handle this if we set req.user
      } else {
        // System-level access (no specific user)
        user = { id: 'system', email: 'system@internal', isInternal: true };
      }
      error = null;
    }

    if (user) {
      req.user = user;
      req.accessToken = accessToken;
    }

    // Demo mode is opt-in per route (`allowDemo: true`). Only routes that
    // explicitly support dummy data ever serve it; every other route treats a
    // demo request as unauthenticated and falls through to the 401 below. Demo
    // is honored either when no Supabase project is configured (DEMO_MODE) or
    // when the visitor opted in (wantsDemo). This branch only runs when there
    // is NO authenticated user, so a real signed-in account is never served
    // demo data.
    if (allowDemo && !req.user && (DEMO_MODE || wantsDemo(req))) {
      req.user = DEMO_USER;
      req.isDemo = true;
    }

    if (requireAuth && !req.user) {
      if (!allowDevBypass) {
        return res.status(401).json({ error: error || 'Authentication required' });
      }
      req.user = {
        id: process.env.DEV_BYPASS_USER_ID || 'dev-local-user',
        email: process.env.DEV_BYPASS_USER_EMAIL || 'dev@local',
      };
    }

    // 3.5 Create user-scoped Supabase client for RLS
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    // Never hand a demo request a real database client. Demo handlers serve
    // dummy data and must never touch production tables, so req.db stays null
    // (exactly as it was when no Supabase project was configured at all).
    if (supabaseUrl && !req.isDemo) {
      const { createClient } = await import('@supabase/supabase-js');
      
      if (req.user?.isInternal && serviceRoleKey) {
        // Internal job with Service Role (can bypass RLS but we often filter manually or set search_path)
        // OR: Use the Service Role to impersonate the user if supported, but here we'll just provide the service role client
        // and expect the handler to be careful or use the 'user_id' we just verified.
        req.db = createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
      } else if (supabaseAnonKey) {
        const clientOptions = {
          auth: { persistSession: false, autoRefreshToken: false }
        };
        if (req.accessToken) {
          clientOptions.global = { headers: { Authorization: `Bearer ${req.accessToken}` } };
        }
        req.db = createClient(supabaseUrl, supabaseAnonKey, clientOptions);
      }
    } else {
      console.warn('[withAuth] Supabase URL missing');
    }

    // 4. Security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    // 5. Call handler
    return handler(req, res);
  };
}
