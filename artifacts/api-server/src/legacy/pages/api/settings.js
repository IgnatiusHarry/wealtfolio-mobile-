// GET /api/settings — load merged preferences
// PATCH /api/settings — merge partial settings (authenticated)
import { withAuth } from '../../lib/authMiddleware';
import { safeString } from '../../lib/inputValidator';

const ALLOWED_KEYS = new Set([
  'currency',
  'privacyMode',
  'notifEmail',
  'notifPush',
  'autoUpdate',
  'compactMode',
  'aiModel',
  'aiBaseUrl',
  'aiProvider',
  'theme',
  'dashboardLayout',
  'activeWidgets',
]);

function sanitizeSettings(input) {
  if (!input || typeof input !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(input)) {
    if (!ALLOWED_KEYS.has(k)) continue;
    if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') {
      if (k === 'aiBaseUrl') out[k] = safeString(v, 500);
      else out[k] = safeString(v, 200);
    } else if (k === 'dashboardLayout' || k === 'activeWidgets') {
      // Allow objects/arrays for these specific keys
      if (typeof v === 'object') out[k] = v;
    }
  }
  return out;
}

export default withAuth(async (req, res) => {
  const db = req.db;
  const userId = req.user?.id;
  if (!db || !userId) {
    return res.json({ settings: {}, source: 'no-database' });
  }

  if (req.method === 'GET') {
    try {
      const { data, error } = await db
        .from('user_preferences')
        .select('settings, updated_at')
        .maybeSingle();

      if (error) {
        if (error.code === 'PGRST116' || error.message?.includes('does not exist')) {
          return res.json({ settings: {}, source: 'default' });
        }
        console.error('[settings GET]', error.message);
        return res.json({ settings: {}, source: 'default', warning: error.message });
      }

      return res.json({
        settings: data?.settings || {},
        updatedAt: data?.updated_at,
        source: 'database',
      });
    } catch (e) {
      console.error('[settings GET]', e);
      return res.json({ settings: {}, source: 'default' });
    }
  }

  if (req.method === 'PATCH') {
    const patch = sanitizeSettings(req.body);
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    try {
      const { data: existing } = await db
        .from('user_preferences')
        .select('settings')
        .maybeSingle();

      const merged = { ...(existing?.settings || {}), ...patch };

      const { error } = await db.from('user_preferences').upsert(
        {
          user_id: userId,
          settings: merged,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        console.error('[settings PATCH]', error.message);
        return res.status(500).json({ error: 'Failed to save settings', details: error.message });
      }

      return res.json({ success: true, settings: merged });
    } catch (e) {
      console.error('[settings PATCH]', e);
      return res.status(500).json({ error: e.message || 'Save failed' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}, { allowedMethods: ['GET', 'PATCH'] });
