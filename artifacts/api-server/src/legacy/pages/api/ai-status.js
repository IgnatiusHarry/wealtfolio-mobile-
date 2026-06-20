// pages/api/ai-status.js — Check AI providers availability
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  const providers = {
    copilot: {
      configured: !!process.env.GITHUB_COPILOT_TOKEN,
      hasEdgeConfig: !!process.env.EDGE_CONFIG,
      hasVpsProxy: !!process.env.VPS_PROXY_URL,
      status: '❓ Unknown'
    },
    openrouter: {
      primaryKey: !!process.env.OPENROUTER_API_KEY,
      fallbackKey: !!process.env.OPENROUTER_FALLBACK_KEY,
      status: '❓ Unknown'
    }
  };

  // Set status based on availability
  if (providers.copilot.configured || providers.copilot.hasEdgeConfig || providers.copilot.hasVpsProxy) {
    providers.copilot.status = '✅ Ready';
  } else {
    providers.copilot.status = '❌ Not configured';
  }

  if (providers.openrouter.primaryKey || providers.openrouter.fallbackKey) {
    providers.openrouter.status = '✅ Ready';
  } else {
    providers.openrouter.status = '⚠️ No API keys';
  }

  // Test Copilot with quick request
  let copilotTest = null;
  if (providers.copilot.status === '✅ Ready') {
    try {
      const testMsg = [
        {
          role: 'system',
          content: 'You are a helpful assistant. Reply with "OK" only.'
        },
        {
          role: 'user',
          content: 'test'
        }
      ];

      const token = process.env.GITHUB_COPILOT_TOKEN;
      if (token) {
        const response = await fetch('https://api.githubcopilot.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'Editor-Version': 'vscode/1.97.2',
            'Editor-Plugin-Version': 'copilot-chat/0.24.1',
            'Copilot-Integration-Id': 'vscode-chat',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: testMsg,
            max_tokens: 100,
          }),
          signal: AbortSignal.timeout(5000),
        });

        if (response.ok) {
          copilotTest = { working: true, message: 'Token valid and responding' };
        } else {
          copilotTest = { working: false, message: `HTTP ${response.status}` };
        }
      }
    } catch (e) {
      copilotTest = { working: false, message: e.message };
    }
  }

  // Test OpenRouter
  let openrouterTest = null;
  const key = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_FALLBACK_KEY;
  if (key) {
    try {
      const testMsg = [
        {
          role: 'system',
          content: 'You are helpful. Reply with "OK" only.'
        },
        {
          role: 'user',
          content: 'test'
        }
      ];

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`,
          'HTTP-Referer': 'https://wealth.ignatiusharry.my.id',
        },
        body: JSON.stringify({
          model: 'stepfun/step-3.5-flash:free',
          messages: testMsg,
          max_tokens: 100,
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const data = await response.json();
        openrouterTest = { working: true, message: 'API responding' };
      } else {
        const text = await response.text();
        openrouterTest = { working: false, message: `HTTP ${response.status}` };
      }
    } catch (e) {
      openrouterTest = { working: false, message: e.message };
    }
  }

  return res.status(200).json({
    timestamp: new Date().toISOString(),
    providers,
    copilotTest,
    openrouterTest,
    recommendation:
      providers.copilot.status === '✅ Ready' ? 'Copilot is primary. Try it first.' :
      providers.openrouter.status === '✅ Ready' ? 'Use OpenRouter API.' :
      '❌ No AI providers configured. Set GITHUB_COPILOT_TOKEN or OPENROUTER_API_KEY',
    setupUrl: 'https://github.com/ignatius-harry/WealthFolio/wiki/AI-Setup'
  });
}
