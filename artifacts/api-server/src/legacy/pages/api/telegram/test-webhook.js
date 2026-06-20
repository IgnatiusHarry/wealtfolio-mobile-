import { withAuth } from '../../../lib/authMiddleware';
import { runTelegramWebhookTest } from '../../../lib/telegramService';

export default withAuth(async (req, res) => {
  try {
    const result = await runTelegramWebhookTest(req.user.id);
    return res.json({ success: true, ...result });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Webhook test failed' });
  }
}, { allowedMethods: ['POST'] });
