import { withAuth } from '../../../lib/authMiddleware';
import { generateTelegramConnection, getTelegramConnectionStatus } from '../../../lib/telegramService';
import { isValidLinkCode, normalizeLinkCode } from '../../../lib/telegramTokens';

export default withAuth(async (req, res) => {
  try {
    const language = req.body?.language === 'en' ? 'en' : 'id';
    const manualLinkCode = normalizeLinkCode(req.body?.linkCode || '');
    if (manualLinkCode && !isValidLinkCode(manualLinkCode)) {
      return res.status(400).json({ error: 'Invalid link code format. Use 6-16 uppercase letters or numbers.' });
    }
    const connection = await generateTelegramConnection(req.user.id, language, manualLinkCode || null);
    const status = await getTelegramConnectionStatus(req.user.id);
    return res.json({ success: true, connection, ...status });
  } catch (error) {
    const statusCode = /already used/i.test(error.message || '') ? 409 : 500;
    return res.status(statusCode).json({ error: error.message || 'Unable to create Telegram connection' });
  }
}, { allowedMethods: ['POST'] });
