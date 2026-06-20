/**
 * OpenAI-compatible chat completions (SumoPod, OpenAI, Azure-compatible gateways).
 * Uses fetch only — no openai npm package required.
 */

const BLOCKED_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
]);

export function normalizeOpenAIBaseUrl(input) {
  if (!input || typeof input !== 'string') return null;
  let u = input.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(u)) return null;
  if (!/\/v1$/i.test(u)) u = `${u}/v1`;
  return u;
}

export function assertSafeOpenAIBaseUrl(baseUrl) {
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('Invalid base URL');
  }
  if (BLOCKED_HOSTS.has(parsed.hostname)) {
    throw new Error('Host not allowed');
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol === 'http:' && !isLocal) {
    throw new Error('Only HTTPS is allowed (except localhost)');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Invalid URL scheme');
  }
}

export async function callOpenAICompatibleChat(baseUrlV1, apiKey, model, messages, options = {}) {
  try {
    assertSafeOpenAIBaseUrl(baseUrlV1.replace(/\/v1\/?$/i, '/'));
  } catch (e) {
    const err = new Error(e.message);
    err.statusCode = 400;
    err.provider = 'openai-compatible';
    throw err;
  }
  const url = `${baseUrlV1.replace(/\/$/, '')}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: options.maxTokens ?? 2048,
      temperature: options.temperature ?? 0.7,
    }),
    signal: options.signal || AbortSignal.timeout(60000),
  });

  const rawText = await res.text();
  let data;
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { error: { message: rawText?.slice(0, 200) } };
  }

  if (!res.ok) {
    const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.statusCode = res.status;
    err.provider = 'openai-compatible';
    err.body = data;
    throw err;
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    const err = new Error('No content in OpenAI-compatible response');
    err.statusCode = 502;
    err.provider = 'openai-compatible';
    throw err;
  }

  return {
    content,
    model: data.model || model,
    usage: data.usage,
  };
}

export async function fetchOpenAIModelsList(baseUrlV1, apiKey) {
  try {
    assertSafeOpenAIBaseUrl(baseUrlV1.replace(/\/v1\/?$/i, '/'));
  } catch (e) {
    return { ok: false, error: e.message, status: 400 };
  }
  const url = `${baseUrlV1.replace(/\/$/, '')}/models`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    return { ok: false, error: text?.slice(0, 120), status: res.status };
  }
  if (!res.ok) {
    return { ok: false, error: data?.error?.message || `HTTP ${res.status}`, status: res.status };
  }
  const list = Array.isArray(data.data) ? data.data : [];
  return {
    ok: true,
    models: list.map(m => ({
      id: m.id,
      provider: 'openai-compatible',
      status: 'available',
    })),
  };
}

export async function testOpenAICompatibleConnection(baseUrlV1, apiKey, model) {
  return callOpenAICompatibleChat(baseUrlV1, apiKey, model, [{ role: 'user', content: 'Reply with OK.' }], {
    maxTokens: 16,
    temperature: 0,
  });
}
