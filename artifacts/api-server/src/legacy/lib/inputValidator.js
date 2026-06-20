// lib/inputValidator.js — Input sanitization and validation
import { ALLOWED_TABLES } from './authMiddleware';

// Column name pattern: only alphanumeric + underscore
const SAFE_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * Validate column/table names — prevents injection via Supabase PostgREST
 */
export function safeName(name) {
  if (!name || typeof name !== 'string') return null;
  if (!SAFE_NAME.test(name)) return null;
  if (name.length > 64) return null;
  return name;
}

/**
 * Validate order parameter (column name)
 */
export function safeOrder(name) {
  const n = safeName(name);
  if (!n) return null;
  // Block common injection payloads
  const blocked = ['pg_', 'information_schema', 'password', 'secret', 'token', 'service_role'];
  if (blocked.some(b => n.toLowerCase().includes(b))) return null;
  return n;
}

/**
 * Validate table name
 */
export function safeTable(name) {
  if (!name || !ALLOWED_TABLES.includes(name)) return null;
  return name;
}

/**
 * Sanitize string for insertion into DB
 * Max length, strip control chars
 */
export function safeString(str, maxLen = 1000) {
  if (!str || typeof str !== 'string') return '';
  // Strip control characters (keep newlines/tabs)
  const cleaned = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return cleaned.substring(0, maxLen);
}

/**
 * Validate numeric value with bounds
 */
export function safeNumber(val, min = -Infinity, max = Infinity) {
  const n = parseFloat(val);
  if (isNaN(n) || !isFinite(n)) return 0;
  return Math.max(min, Math.min(max, n));
}

/**
 * Validate date string (YYYY-MM-DD only)
 */
export function safeDate(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = parseInt(m[1]), mon = parseInt(m[2]), d = parseInt(m[3]);
  if (y < 2000 || y > 2100) return null;
  if (mon < 1 || mon > 12) return null;
  if (d < 1 || d > 31) return null;
  return str;
}

/**
 * Sanitize SQL query for sql.js
 * Returns null if query is unsafe
 */
export function sanitizeSQL(query) {
  if (!query || typeof query !== 'string') return null;
  const t = query.trim();
  if (t.length > 2000) return null;

  const upper = t.toUpperCase();

  // Must start with SELECT or WITH
  if (!upper.startsWith('SELECT') && !upper.startsWith('WITH')) return null;

  // Block dangerous patterns
  const dangerous = [
    /\bDROP\b/i, /\bDELETE\b/i, /\bTRUNCATE\b/i, /\bALTER\b/i,
    /\bCREATE\b/i, /\bINSERT\b/i, /\bUPDATE\b/i, /\bGRANT\b/i,
    /\bREVOKE\b/i, /\bEXEC\b/i, /\bEXECUTE\b/i, /\bCOPY\b/i,
    /\bpg_sleep\b/i, /\bread_file\b/i, /\bwrite_file\b/i,
    /\bpg_\w+\b/i, /\binformation_schema\b/i,
    /\bpg_catalog\b/i, /\bsys\b/i, /\bversion\(\)/i,
    /--/i, /\/\*/, /\*\//i, // SQL comments (can be used to hide injection)
    /;/g, // Multiple statements
  ];
  if (dangerous.some(p => p.test(t))) return null;

  // Parse table names from regex and validate
  const tableMatches = t.matchAll(/FROM\s+(\w+)|JOIN\s+(\w+)/gi);
  for (const match of tableMatches) {
    const tableName = match[1] || match[2];
    if (!ALLOWED_TABLES.includes(tableName.toLowerCase())) {
      return null; // Table not in whitelist
    }
  }

  return t;
}

/**
 * Sanitize chat message content
 */
export function safeChatMessage(msg, maxLen = 4000) {
  if (!msg || typeof msg !== 'string') return '';
  // Strip control characters
  const cleaned = msg.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return cleaned.substring(0, maxLen);
}

/**
 * Validate email
 */
export function safeEmail(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  return m ? str.substring(0, 254) : null;
}

/**
 * Validate symbol/ticker
 */
export function safeSymbol(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/^[A-Za-z0-9.\-]{1,20}$/);
  return m ? str.toUpperCase() : null;
}
