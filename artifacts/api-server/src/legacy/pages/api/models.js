// GET /api/models — AI model catalog + optional OpenAI-compatible /v1/models
import { fetchOpenAIModelsList, normalizeOpenAIBaseUrl } from '../../lib/openaiCompatible';

const COPILOT_MODELS = [
  { id: 'gpt-5-mini', name: 'GPT-5 Mini', provider: 'GitHub Copilot', status: 'available' },
  { id: 'gpt-5.1', name: 'GPT-5.1', provider: 'GitHub Copilot', status: 'available' },
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'GitHub Copilot', status: 'available' },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini', provider: 'GitHub Copilot', status: 'available' },
  { id: 'claude-sonnet-4', name: 'Claude Sonnet 4', provider: 'GitHub Copilot', status: 'available' },
];

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  const hasOpenRouter = !!(process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_FALLBACK_KEY);
  const hasEnvCompat = !!(process.env.OPENAI_COMPATIBLE_BASE_URL && process.env.OPENAI_COMPATIBLE_API_KEY);

  const providers = [
    {
      id: 'copilot',
      label: 'GitHub Copilot',
      status: 'available',
      models: COPILOT_MODELS,
    },
    {
      id: 'openrouter',
      label: 'OpenRouter (fallback)',
      status: hasOpenRouter ? 'configured' : 'unavailable',
      models: hasOpenRouter
        ? [
            { id: 'google/gemini-2.0-flash-001', name: 'Gemini 2.0 Flash', provider: 'OpenRouter', status: 'available' },
            { id: 'openrouter/free', name: 'OpenRouter Free', provider: 'OpenRouter', status: 'available' },
          ]
        : [],
    },
    {
      id: 'openai-compatible',
      label: 'OpenAI-compatible (SumoPod / custom)',
      status: hasEnvCompat ? 'configured' : 'optional',
      models: hasEnvCompat
        ? [{ id: 'env-default', name: 'Use OPENAI_COMPATIBLE_* env', provider: 'Server', status: 'available' }]
        : [],
    },
  ];

  const baseHeader = req.headers['x-openai-base-url'] || req.headers['x-openai-base-url'.toLowerCase()];
  const authHeader = req.headers.authorization || '';
  const apiKey = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  let remote = null;
  const normalized = normalizeOpenAIBaseUrl(typeof baseHeader === 'string' ? baseHeader : '');
  if (normalized && apiKey) {
    remote = await fetchOpenAIModelsList(normalized, apiKey);
  }

  return res.json({
    providers,
    remoteOpenAICompatible: remote,
    serverHints: {
      hasOpenRouter,
      hasOpenAICompatibleEnv: hasEnvCompat,
    },
  });
}
