// pages/api/ai-proxy.js — VPS-only endpoint: reads fresh Copilot token from file
// Vercel's /api/chat calls this when COPILOT_TOKEN is missing/expired
import fs from 'fs';
import path from 'path';

const COPILOT_MODELS = [
  'claude-sonnet-4',
  'gpt-4.1',
  'gpt-4o',
  'gpt-5-mini',
  'gpt-4o-mini',
];

function getToken() {
  // 1. Try OpenClaw credentials file
  try {
    const tokenPath = path.join(process.env.HOME || '/root', '.openclaw/credentials/github-copilot.token.json');
    const data = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
    if (data.expiresAt && Date.now() > data.expiresAt) {
      console.warn('⚠️ OpenClaw token expired');
      return null;
    }
    if (data.token) {
      console.log('✅ Using token from OpenClaw');
      return data.token;
    }
  } catch (e) {
    console.log('ℹ️ OpenClaw token not found:', e.message);
  }

  // 2. Try environment variable
  if (process.env.GITHUB_COPILOT_TOKEN) {
    console.log('✅ Using token from env GITHUB_COPILOT_TOKEN');
    return process.env.GITHUB_COPILOT_TOKEN;
  }

  // 3. Try VS Code extension cache
  try {
    const vscodeExt = path.join(process.env.HOME || '/root', '.vscode/extensions');
    const files = fs.readdirSync(vscodeExt);
    const copilotDirs = files.filter(f => f.includes('copilot')).sort().reverse();
    
    for (const dir of copilotDirs) {
      try {
        const distFile = path.join(vscodeExt, dir, 'dist/extension.js');
        if (fs.existsSync(distFile)) {
          const content = fs.readFileSync(distFile, 'utf8');
          const match = content.match(/tid=[A-Za-z0-9_-]{20,}/);
          if (match) {
            console.log(`✅ Using token from VS Code ${dir}`);
            return match[0];
          }
        }
      } catch (err) {
        // Skip individual directories
      }
    }
  } catch (e) {
    console.log('ℹ️ VS Code scan failed:', e.message);
  }

  console.error('❌ No Copilot token found in any source');
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // Simple shared secret to prevent abuse (not a real auth system)
  const secret = req.headers['x-proxy-secret'];
  if (secret !== process.env.DASHBOARD_ACCESS_CODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { messages, model: requestedModel } = req.body;
  if (!messages?.length) return res.status(400).json({ error: 'Messages required' });

  const token = getToken();
  if (!token) {
    return res.status(503).json({ 
      error: 'Token unavailable',
      sources_checked: [
        '~/.openclaw/credentials/github-copilot.token.json',
        'GITHUB_COPILOT_TOKEN env var',
        '~/.vscode/extensions/* (cached)',
      ],
    });
  }

  // Prioritize requested model, then fall back to others
  const modelsToTry = requestedModel && COPILOT_MODELS.includes(requestedModel)
    ? [requestedModel, ...COPILOT_MODELS.filter(m => m !== requestedModel)]
    : COPILOT_MODELS;

  for (const model of modelsToTry) {
    try {
      const response = await fetch('https://api.githubcopilot.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Editor-Version': 'vscode/1.97.2',
          'Editor-Plugin-Version': 'copilot-chat/0.24.1',
          'Copilot-Integration-Id': 'vscode-chat',
        },
        body: JSON.stringify({ model, messages, max_tokens: req.body.max_tokens || 3500, temperature: 0.7 }),
        signal: AbortSignal.timeout(55000),
      });
      if (!response.ok) continue;
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) continue;
      return res.json({ content, model, source: 'vps-proxy' });
    } catch { continue; }
  }

  return res.status(503).json({ error: 'All models failed' });
}
