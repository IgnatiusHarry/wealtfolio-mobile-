/**
 * lib/aiEngineConfig.js
 * Global AI Engine Configuration — supports custom endpoint, API key, and model.
 * Used by all frontend AI calls. Falls back to defaults if not configured.
 */

const AI_ENGINE_KEY = 'wf_ai_engine_config';

const DEFAULTS = {
  endpoint: '',       // e.g. https://openrouter.ai/api/v1
  apiKey: '',         // masked in UI
  model: 'gpt-5-mini', // fallback model
  provider: 'copilot', // 'copilot' | 'openrouter' | 'custom'
  modelType: 'auto',   // 'auto' | 'api' | 'vps'
  vpsUrl: '',
  vpsAgent: '',
  asyncMode: false,
};

export function getAIEngineConfig() {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(AI_ENGINE_KEY);
    const config = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
    return config;
  } catch {
    return DEFAULTS;
  }
}

export function saveAIEngineConfig(config) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AI_ENGINE_KEY, JSON.stringify({ ...DEFAULTS, ...config }));
  } catch {}
}

export function getAIModel() {
  return getAIEngineConfig().model || DEFAULTS.model;
}

/**
 * createAIClient — returns a function that sends chat completion requests.
 * If custom config is set, routes to custom endpoint. Otherwise falls back to /api/ai-insights.
 */
export function createAIClient(overrideConfig = null) {
  const config = overrideConfig || getAIEngineConfig();

  return async function chat({ messages, max_tokens = 3500, temperature = 0.7, model }) {
    const useModel = model || config.model || DEFAULTS.model;

    // If custom endpoint + key configured and user selected 'custom' provider, call directly
    if (config.provider === 'custom' && config.endpoint && config.apiKey) {
      const url = config.endpoint.replace(/\/$/, '') + '/chat/completions';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({ model: useModel, messages, max_tokens, temperature }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || err?.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty response from AI');
      return { content, model: useModel };
    }

    // Otherwise, route through our main /api/chat endpoint (handles Copilot/VPS proxy)
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        model: useModel,
        modelType: config.modelType || 'auto',
        vpsUrl: config.vpsUrl || undefined,
        vpsAgent: config.vpsAgent || undefined,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `Server error ${res.status}`);
    }
    const data = await res.json();
    if (!data.content) throw new Error('No AI response');
    return { content: data.content, model: data.model || useModel };
  };
}

/**
 * testAIConnection — sends "Say hello" to verify config works.
 */
export async function testAIConnection(config) {
  const client = createAIClient(config);
  const result = await client({
    messages: [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: 'Say hello in one sentence.' },
    ],
    max_tokens: 50,
  });
  return result;
}
