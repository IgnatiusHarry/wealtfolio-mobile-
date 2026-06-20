/**
 * lib/callAI.js — SINGLE shared AI calling infrastructure
 *
 * ALL AI features use this:
 *   - AI Assistant (/api/chat)
 *   - AI Intelligence (/api/ai-insights)
 *   - AI Financial Pulse (AINotificationWidget via /api/chat)
 *
 * Priority chain (same for everyone):
 *   1. VPS Proxy (VPS_PROXY_URL/api/ai-proxy) — has fresh Copilot token
 *   2. Direct Copilot (getCopilotToken — OAuth exchange or static env token)
 *   3. Throw error with clear message
 */

import { getCopilotToken, getCopilotApiEndpoint } from './copilotToken';

const DEFAULT_MODELS = [
  'gpt-5-mini',
  'gpt-4o-mini',
  'gpt-4o',
  'claude-3-5-sonnet',
  'o1-mini',
];

/**
 * callAI — main shared function used by all AI features
 *
 * @param {Object} opts
 * @param {Array}  opts.messages     - OpenAI-format messages array [{role, content}]
 * @param {string} opts.model        - Preferred model (default: gpt-4o-mini)
 * @param {number} opts.max_tokens   - Max response tokens (default: 3500)
 * @param {number} opts.temperature  - Temperature (default: 0.7)
 * @param {string} opts.caller       - Identifier for log (e.g. 'AI-Pulse', 'AI-Intelligence')
 * @returns {Promise<{content: string, model: string, source: string}>}
 */
export async function callAI({
  messages,
  model = 'gpt-5-mini',
  max_tokens = 3500,
  temperature = 0.7,
  caller = 'AI',
} = {}) {
  if (!messages?.length) throw new Error('messages array is required');

  // ── STEP 1: Try VPS Proxy first ──────────────────────────────────────────
  // VPS has a fresh Copilot token read from disk; this is the primary path.
  const vpsUrl = process.env.VPS_PROXY_URL || process.env.AI_VPS_URL;
  if (vpsUrl) {
    const proxyUrl = vpsUrl.replace(/\/$/, '') + '/api/ai-proxy';
    console.log(`[${caller}] 🔄 Routing to VPS proxy: ${proxyUrl} (model: ${model})`);
    try {
      const response = await fetch(proxyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-proxy-secret': process.env.DASHBOARD_ACCESS_CODE || '',
        },
        body: JSON.stringify({ messages, model, max_tokens }),
        signal: AbortSignal.timeout(58000), // Stay within Vercel 60s limit
      });

      if (response.ok) {
        const data = await response.json();
        if (data.content) {
          console.log(`[${caller}] ✅ VPS proxy success (model: ${data.model || model})`);
          return { content: data.content, model: data.model || model, source: 'vps-proxy' };
        }
      }
      const errText = await response.text().catch(() => '');
      console.warn(`[${caller}] ⚠️ VPS proxy error ${response.status}: ${errText}`);
    } catch (e) {
      console.warn(`[${caller}] ⚠️ VPS proxy unreachable: ${e.message}`);
    }
  } else {
    console.log(`[${caller}] ℹ️ No VPS_PROXY_URL set — trying direct Copilot token`);
  }

  // ── STEP 2: Direct Copilot token (OAuth exchange or env token) ────────────
  // Works on VPS locally, or when GITHUB_COPILOT_OAUTH_TOKEN is valid on Vercel.
  const token = await getCopilotToken();
  if (token) {
    const modelsToTry = model && DEFAULT_MODELS.includes(model)
      ? [model, ...DEFAULT_MODELS.filter(m => m !== model)]
      : [model, ...DEFAULT_MODELS];

    for (const m of modelsToTry) {
      try {
        console.log(`[${caller}] 🔄 Trying direct Copilot (model: ${m})`);
        const response = await fetch(`${getCopilotApiEndpoint()}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'Editor-Version': 'vscode/1.97.2',
            'Editor-Plugin-Version': 'copilot-chat/0.24.1',
            'Copilot-Integration-Id': 'vscode-chat',
          },
          body: JSON.stringify({ model: m, messages, max_tokens, temperature }),
          signal: AbortSignal.timeout(58000),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          console.warn(`[${caller}] ⚠️ Copilot ${m} → ${response.status}: ${errText.substring(0, 100)}`);
          continue;
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          console.log(`[${caller}] ✅ Direct Copilot success (model: ${m})`);
          return { content, model: data.model || m, source: 'direct-copilot' };
        }
      } catch (e) {
        console.warn(`[${caller}] ⚠️ Direct Copilot ${m} error: ${e.message}`);
      }
    }
  }

  // ── STEP 3: All paths failed ─────────────────────────────────────────────
  throw new Error(
    `[${caller}] All AI providers exhausted. ` +
    `Check: VPS_PROXY_URL (${vpsUrl || 'not set'}), GITHUB_COPILOT_OAUTH_TOKEN, GITHUB_COPILOT_TOKEN`
  );
}
