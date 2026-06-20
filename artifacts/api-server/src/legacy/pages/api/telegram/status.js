import { withAuth } from '../../../lib/authMiddleware';
import { getTelegramConnectionStatus } from '../../../lib/telegramService';

export default withAuth(async (req, res) => {
  if (req.isDemo) {
    return res.json({
      connection: null,
      session: null,
      diagnostics: {
        botTokenConfigured: false,
        webhookSecretConfigured: false,
        baseUrlConfigured: false,
        botUsername: null,
        webhookLastHitAt: null,
        lastErrorReason: null,
      },
      links: { telegramStart: null },
      recentEvents: [],
      demo: true,
    });
  }
  try {
    const status = await getTelegramConnectionStatus(req.user.id);
    return res.json(status);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Unable to load Telegram status' });
  }
}, { allowDemo: true, allowedMethods: ['GET'] });
