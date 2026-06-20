import { withAuth } from '../../../lib/authMiddleware';
import { disconnectTelegramConnection } from '../../../lib/telegramService';

export default withAuth(async (req, res) => {
  try {
    const result = await disconnectTelegramConnection(req.user.id);
    return res.json({ success: true, connection: result.connection });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Unable to disconnect Telegram' });
  }
}, { allowedMethods: ['POST'] });
