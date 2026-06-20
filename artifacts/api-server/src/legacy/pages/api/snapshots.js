import { withAuth } from '../../lib/authMiddleware';
import { DUMMY_SNAPSHOTS } from '../../lib/dummyData';

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  if (req.isDemo) {
    return res.status(200).json({ data: DUMMY_SNAPSHOTS, count: DUMMY_SNAPSHOTS.length, limit: DUMMY_SNAPSHOTS.length, demo: true });
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const { limit = 500, order = 'date', asc = true } = req.query;

  try {
    let query = db
      .from('portfolio_snapshot')
      .select('id,date,total_value,total_invested,investment_value,cash_value,gains,losses,created_at');

    if (order && (order === 'date' || order === 'created_at')) {
      query = query.order(order, { ascending: asc !== 'false' });
    }

    const numLimit = Math.min(Math.max(parseInt(limit) || 500, 1), 5000);
    query = query.limit(numLimit);

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message });

    return res.status(200).json({ data: data || [], count: (data || []).length, limit: numLimit });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });

