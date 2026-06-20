/**
 * Unified AI router — OpenAI-compatible ("api") vs VPS POST /chat ("vps").
 * Retries: 3 attempts, backoff 1s → 2s → 5s on 503 / network errors.
 * API timeout: 25s per attempt (within 15–30s requirement).
 */

import { callOpenAICompatibleChat, normalizeOpenAIBaseUrl, assertSafeOpenAIBaseUrl } from './openaiCompatible';

const RETRY_DELAYS_MS = [1000, 2000, 5000];
const API_TIMEOUT_MS = 25000;
const MAX_RETRIES = 3;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

export function maskSecret(s) {
  if (!s || typeof s !== 'string') return '[missing]';
  if (s.length <= 8) return '***';
  return `${s.slice(0, 4)}…${s.slice(-4)} (len=${s.length})`;
}

/**
 * Structured debug log (no raw secrets).
 */
export function logAiDebug(stage, payload) {
  try {
    console.log(`[ai-router] ${stage}`, JSON.stringify(payload));
  } catch {
    console.log(`[ai-router] ${stage}`, String(payload));
  }
}

function safeVpsUrl(root) {
  if (!root || typeof root !== 'string') return null;
  let u = root.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(u)) return null;
  try {
    const p = new URL(u);
    assertSafeOpenAIBaseUrl(p.origin + '/');
  } catch {
    return null;
  }
  return u;
}

/**
 * Build single message string for VPS (last user message + optional short history).
 */
export function buildVpsUserMessage(messages) {
  if (!Array.isArray(messages) || !messages.length) return '';
  const recent = messages.slice(-6);
  return recent
    .map(m => `${m.role === 'assistant' ? 'Assistant' : 'User'}: ${m.content || ''}`)
    .join('\n')
    .slice(0, 32000);
}

/** VPS agent routing (OpenClaw-style ids). `council` = combined Bryan+Christian+Martin lens. */
export const VPS_AGENT_IDS = ['bryan', 'christian', 'martin', 'council'];

/**
 * @returns {''|'bryan'|'christian'|'martin'|'council'}
 */
export function normalizeVpsAgentInput(raw) {
  if (typeof raw !== 'string') return '';
  const t = raw.toLowerCase().trim();
  if (!t || t === 'auto') return '';
  return VPS_AGENT_IDS.includes(t) ? t : '';
}

const COUNCIL_PREFIX =
  '[Wealth Council — respond as one coordinated advisor, synthesizing ALL of the following expert lenses in one answer:]\n' +
  '1) Bryan — portfolio construction, allocation, fundamentals (earnings, quality, valuation).\n' +
  '2) Christian — risk, sizing, drawdowns, scenarios, quantitative angles.\n' +
  '3) Martin — charts, trends, levels, momentum, technical setup.\n' +
  'Structure the reply with short sections or bullets per lens where helpful, then a concise merged recommendation.\n\n' +
  '[User conversation]\n';

const AGENT_HINT = {
  bryan: '[Agent focus: Bryan — portfolio manager & fundamental analysis]\n\n',
  christian: '[Agent focus: Christian — risk, sizing & quant trading perspective]\n\n',
  martin: '[Agent focus: Martin — technical analysis & price action]\n\n',
};

/**
 * Shape message for VPS; optional agent label routes dumb backends that only read `message`.
 */
export function applyVpsAgentToMessage(agentId, plainMessage) {
  const id = typeof agentId === 'string' ? agentId.toLowerCase().trim() : '';
  if (!id || id === 'auto') return plainMessage;
  if (id === 'council') return COUNCIL_PREFIX + plainMessage;
  if (AGENT_HINT[id]) return AGENT_HINT[id] + plainMessage;
  return plainMessage;
}

async function fetchVpsOnce(chatUrl, bodyObj, timeoutMs) {
  const res = await fetch(chatUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'WealthFolio/1.0' },
    body: JSON.stringify(bodyObj),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text?.slice(0, 500) };
  }
  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `VPS HTTP ${res.status}`);
    err.statusCode = res.status;
    err.provider = 'vps';
    throw err;
  }
  const reply = data.reply ?? data.content ?? data.text ?? data.message;
  if (typeof reply !== 'string' || !reply.trim()) {
    const err = new Error('VPS response missing reply');
    err.statusCode = 502;
    err.provider = 'vps';
    throw err;
  }
  return { content: reply.trim(), raw: data };
}

/**
 * POST { message } → expect { reply } (or content/text/message fallbacks).
 */
export async function callVpsChat(vpsRootUrl, message, options = {}) {
  const root = safeVpsUrl(vpsRootUrl);
  if (!root) {
    const err = new Error('Invalid VPS URL');
    err.statusCode = 400;
    err.provider = 'vps';
    throw err;
  }
  const chatUrl = `${root}/chat`;
  const timeoutMs = options.timeoutMs ?? API_TIMEOUT_MS;
  const body = { message };
  const agentId = typeof options.vpsAgent === 'string' ? options.vpsAgent.trim() : '';
  if (agentId && agentId !== 'auto' && agentId !== 'council') {
    body.agentId = agentId;
  }
  if (agentId === 'council') {
    body.mode = 'council';
  }
  return fetchVpsOnce(chatUrl, body, timeoutMs);
}

export async function callVpsChatWithRetry(vpsRootUrl, message, options = {}) {
  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await callVpsChat(vpsRootUrl, message, options);
    } catch (e) {
      lastErr = e;
      const code = e.statusCode || 0;
      const retry =
        !code || code >= 500 || code === 503 || code === 502 || String(e.message || '').includes('fetch');
      if (!retry || attempt === MAX_RETRIES - 1) break;
      await sleep(RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
    }
  }
  throw lastErr;
}

export async function callOpenAICompatibleWithRetry(baseUrlV1, apiKey, model, messages) {
  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await callOpenAICompatibleChat(baseUrlV1, apiKey, model, messages, {
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        maxTokens: 2048,
        temperature: 0.7,
      });
    } catch (e) {
      lastErr = e;
      const code = e.statusCode || 0;
      const retry =
        code === 503 ||
        code === 502 ||
        code === 429 ||
        !code ||
        String(e.message || '').toLowerCase().includes('timeout');
      if (!retry || attempt === MAX_RETRIES - 1) break;
      logAiDebug('openai-retry', { attempt: attempt + 1, delayMs: RETRY_DELAYS_MS[attempt], status: code });
      await sleep(RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]);
    }
  }
  throw lastErr;
}

/**
 * @param {object} opts
 * @param {'api'|'vps'} opts.modelType
 * @param {string} [opts.apiKey]
 * @param {string} [opts.baseUrl] — OpenAI-compatible root (…/v1)
 * @param {string} [opts.vpsUrl] — VPS root (…  without /chat)
 * @param {Array} opts.messages — OpenAI format (with system)
 * @param {string} [opts.model]
 */
export async function routeAIMessage(opts) {
  const { modelType, apiKey, baseUrl, vpsUrl, messages, model = 'gpt-4o-mini', vpsAgent: rawAgent } = opts;
  const vpsAgent = normalizeVpsAgentInput(rawAgent);

  logAiDebug('route-start', {
    modelType,
    hasApiKey: !!apiKey,
    apiKeyMask: maskSecret(apiKey || ''),
    hasBaseUrl: !!baseUrl,
    baseUrlHost: baseUrl ? (() => { try { return new URL(baseUrl.replace(/\/v1\/?$/i, '/')).hostname; } catch { return '?'; } })() : null,
    hasVpsUrl: !!vpsUrl,
    vpsAgent: vpsAgent || null,
    messageCount: messages?.length,
    model,
  });

  if (modelType === 'vps') {
    let msg = buildVpsUserMessage(messages);
    msg = applyVpsAgentToMessage(vpsAgent, msg);
    logAiDebug('vps-call', { urlType: 'vps', messageLen: msg.length, vpsAgent: vpsAgent || 'default' });
    return await callVpsChatWithRetry(vpsUrl || process.env.AI_VPS_URL, msg, { vpsAgent });
  }

  if (modelType === 'api') {
    const norm = normalizeOpenAIBaseUrl(baseUrl || '');
    if (!norm || !apiKey) {
      const err = new Error('Invalid configuration: need baseUrl and apiKey for api modelType');
      err.statusCode = 400;
      err.provider = 'openai-compatible';
      throw err;
    }
    return await callOpenAICompatibleWithRetry(norm, apiKey, model, messages);
  }

  const err = new Error('Invalid modelType (use api or vps)');
  err.statusCode = 400;
  throw err;
}
