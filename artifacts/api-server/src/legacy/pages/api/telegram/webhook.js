import { handleTelegramUpdate, validateTelegramWebhook } from '../../../lib/telegramService';

export const config = { maxDuration: 10 };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secretCheck = validateTelegramWebhook(req);
  if (!secretCheck.valid) {
    return res.status(401).json({ error: 'Invalid webhook secret' });
  }

  try {
    const result = await handleTelegramUpdate(req.body || {});
    return res.status(200).json({ ok: true, ...result });
  } catch (error) {
    console.error('[telegram:webhook]', error);
    return res.status(200).json({ ok: false, error: 'Webhook handled with fallback' });
  }
}
