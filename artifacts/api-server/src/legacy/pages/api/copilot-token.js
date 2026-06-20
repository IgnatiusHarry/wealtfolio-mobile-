// pages/api/copilot-token.js — VPS-only: returns fresh Copilot token for Vercel
// Vercel calls this to get latest token without needing redeploy
import fs from 'fs';
import path from 'path';

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const expected = process.env.DASHBOARD_ACCESS_CODE;
  const provided = req.headers['x-proxy-secret'];
  if (!expected || !provided || provided !== expected) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const tokenPath = path.join(process.env.HOME || '/root', '.openclaw/credentials/github-copilot.token.json');
    const data = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
    const now = Date.now();
    if (data.expiresAt && now > data.expiresAt) {
      return res.status(503).json({ error: 'Token expired' });
    }
    return res.json({ token: data.token, expiresAt: data.expiresAt });
  } catch (e) {
    return res.status(503).json({ error: 'Token unavailable: ' + e.message });
  }
}
