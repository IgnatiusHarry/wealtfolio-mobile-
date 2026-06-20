// pages/api/assistant/chat.js — In-app AI assistant for the mobile companion.
//
// Thin wrapper around the shared assistant pipeline (lib/assistantCore.js),
// which turns a free-text message into a saved transaction (reusing the
// Telegram natural-language parser) or falls back to the shared AI provider
// for general questions. Voice (/api/assistant/voice) reuses the same core.
import { withAuth } from '../../../lib/authMiddleware';
import { processTextMessage } from '../../../lib/assistantCore';
import { safeString } from '../../../lib/inputValidator';

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const message = safeString(req.body?.message || '', 1000).trim();
  if (!message) return res.status(400).json({ error: 'message is required' });

  const result = await processTextMessage({
    db: req.db,
    userId: String(req.user?.id || ''),
    isDemo: Boolean(req.isDemo),
    message,
  });

  if (result.status) return res.status(result.status).json({ error: result.reply });
  if (result.kind === 'error') return res.status(500).json({ error: result.error || result.reply });

  return res.json({
    kind: result.kind,
    reply: result.reply,
    ...(result.transaction ? { transaction: result.transaction } : {}),
  });
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
