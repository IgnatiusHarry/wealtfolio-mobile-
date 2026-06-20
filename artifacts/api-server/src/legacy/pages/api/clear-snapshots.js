import { withAuth } from '../../lib/authMiddleware';

async function handler(req, res) {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  try {
    const { error } = await db
      .from('portfolio_snapshot')
      .delete()
      .neq('id', 0); // Delete all for the current user (RLS)

    if (error) throw error;

    return res.status(200).json({
      message: 'All your snapshots cleared',
      action: 'Ready for fresh backfill'
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
