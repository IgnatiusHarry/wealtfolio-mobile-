// POST /api/models/test — verify OpenAI-compatible endpoint + model
import { normalizeOpenAIBaseUrl, testOpenAICompatibleConnection } from '../../../lib/openaiCompatible';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  const { baseUrl, apiKey, model = 'gpt-4o-mini' } = req.body || {};
  if (!baseUrl || !apiKey) {
    return res.status(400).json({ error: 'baseUrl and apiKey are required' });
  }

  const normalized = normalizeOpenAIBaseUrl(String(baseUrl));
  if (!normalized) {
    return res.status(400).json({ error: 'Invalid baseUrl (must be http(s) and end with /v1 or be a valid API root)' });
  }

  try {
    const result = await testOpenAICompatibleConnection(normalized, String(apiKey), String(model));
    return res.json({
      ok: true,
      model: result.model,
      preview: result.content?.slice(0, 200),
    });
  } catch (e) {
    const status = e.statusCode >= 400 && e.statusCode < 600 ? e.statusCode : 502;
    return res.status(status).json({
      ok: false,
      error: e.message || 'Connection test failed',
      code: e.provider || 'openai-compatible',
    });
  }
}
