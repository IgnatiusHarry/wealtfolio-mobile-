// Shared GitHub Copilot token resolution (OpenClaw auth JSON + token file + env)
import fs from 'fs';
import path from 'path';

let _tokenCache = null;
let _tokenCacheExpiry = 0;
let _copilotEndpoint = 'https://api.individual.githubcopilot.com';

export function getCopilotApiEndpoint() {
  return _copilotEndpoint;
}

function normalizeExpiresMs(expiresAt) {
  const n = Number(expiresAt || 0);
  if (!n) return 0;
  // Heuristic: unix seconds vs ms
  return n < 1e12 ? n * 1000 : n;
}

export async function exchangeOAuthToken(oauthToken) {
  const response = await fetch('https://api.github.com/copilot_internal/v2/token', {
    method: 'GET',
    headers: {
      Authorization: `token ${oauthToken}`,
      Accept: 'application/json',
      'User-Agent': 'WealthFolio/1.0',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OAuth exchange failed ${response.status}: ${errText}`);
  }

  const data = await response.json();
  if (!data.token) throw new Error('No token in OAuth exchange response');

  if (data.endpoints?.api) {
    _copilotEndpoint = data.endpoints.api;
  }

  const expiresMs = data.expires_at ? data.expires_at * 1000 : Date.now() + 25 * 60 * 1000;
  return { token: data.token, expiresMs };
}

function readOpenclawAuthOAuthToken() {
  const candidates = [
    path.join(process.env.HOME || '/root', '.openclaw/agents/main/agent/auth-profiles.json'),
    path.join(process.env.HOME || '/root', '.openclaw/agent/auth-profiles.json'),
  ];

  for (const authPath of candidates) {
    try {
      if (!fs.existsSync(authPath)) continue;
      const auth = JSON.parse(fs.readFileSync(authPath, 'utf8'));
      const profiles = auth?.profiles;
      if (!profiles || typeof profiles !== 'object') continue;

      const preferredKeys = ['github-copilot:github', 'github-copilot:default', 'github:copilot'];
      for (const k of preferredKeys) {
        const t = profiles[k]?.token;
        if (t && typeof t === 'string') return t;
      }
      for (const v of Object.values(profiles)) {
        if (v && typeof v.token === 'string' && /^gh[ou]_/.test(v.token)) return v.token;
      }
    } catch (e) {
      if (e.code !== 'ENOENT') console.error('OpenClaw auth-profiles:', authPath, e.message);
    }
  }
  return null;
}

/**
 * Returns a Copilot API bearer token (tid=... or JWT from exchange), or null.
 */
export async function getCopilotToken() {
  const now = Date.now();

  if (_tokenCache && _tokenCacheExpiry > now + 120000) {
    return _tokenCache;
  }

  // 1. Try environment variable GITHUB_COPILOT_OAUTH_TOKEN (most direct)
  const oauthFromEnv = process.env.GITHUB_COPILOT_OAUTH_TOKEN;
  if (oauthFromEnv) {
    try {
      const { token, expiresMs } = await exchangeOAuthToken(oauthFromEnv);
      _tokenCache = token;
      _tokenCacheExpiry = expiresMs;
      console.log('✅ Copilot token via GITHUB_COPILOT_OAUTH_TOKEN exchange');
      return _tokenCache;
    } catch (e) {
      console.error('⚠️ GITHUB_COPILOT_OAUTH_TOKEN exchange failed:', e.message);
    }
  }

  // 2. Try static ENV token
  if (process.env.GITHUB_COPILOT_TOKEN) {
    console.log('ℹ️ Using static GITHUB_COPILOT_TOKEN');
    return process.env.GITHUB_COPILOT_TOKEN;
  }

  // 3. Try reading local credentials file (works on VPS)
  try {
    const openclawTokenPath = path.join(
      process.env.HOME || '/root',
      '.openclaw/credentials/github-copilot.token.json'
    );

    if (fs.existsSync(openclawTokenPath)) {
      const raw = fs.readFileSync(openclawTokenPath, 'utf8');
      const parsed = JSON.parse(raw);
      const token = parsed?.token;
      const expMs = normalizeExpiresMs(parsed?.expiresAt);
      if (token && typeof token === 'string') {
        const stillValid = !expMs || expMs > now + 120000;
        if (stillValid) {
          _tokenCache = token;
          _tokenCacheExpiry = expMs || now + 20 * 60 * 1000;
          console.log('✅ Copilot token from OpenClaw github-copilot.token.json');
          return _tokenCache;
        }
      }
    }
  } catch (e) { /* silent fail for credential scan */ }

  // 4. Try OpenClaw auth-profiles for OAuth token (VPS)
  const oauthFromAuth = readOpenclawAuthOAuthToken();
  if (oauthFromAuth) {
    try {
      const { token, expiresMs } = await exchangeOAuthToken(oauthFromAuth);
      _tokenCache = token;
      _tokenCacheExpiry = expiresMs;
      console.log('✅ Copilot token via OpenClaw auth-profiles exchange');
      return _tokenCache;
    } catch (e) {
      console.error('⚠️ OpenClaw auth-profiles exchange failed:', e.message);
    }
  }

  return null;
}
