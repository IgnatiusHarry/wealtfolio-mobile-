// pages/api/dashboard-data.js
// Authenticated data API for dashboard widgets.
// Uses withAuth + req.db (user-scoped, RLS enforced) — not Service Role.
import { withAuth } from '../../lib/authMiddleware';
import { getDummyTable } from '../../lib/dummyData';

const ALLOWED = ['portfolio_snapshot', 'portfolio', 'investment_assets', 'accounts', 'transactions', 'v_portfolio_live', 'v_transactions_idr'];

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  if (req.isDemo) {
    const t = req.query.table;
    if (!t || !ALLOWED.includes(t)) return res.status(403).json({ error: `Table "${t}" not allowed` });
    const rows = getDummyTable(t);
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.status(200).json({ data: rows, count: rows.length, demo: true });
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const { table, order, asc, limit: limitParam, select } = req.query;

  if (!table || !ALLOWED.includes(table)) {
    return res.status(403).json({ error: `Table "${table}" not allowed` });
  }

  const limit = Math.min(Math.max(parseInt(limitParam) || 500, 1), 5000);

  try {
    // RLS automatically filters data to the authenticated user
    let q = db.from(table).select(select || '*');

    if (order && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(order)) {
      q = q.order(order, { ascending: asc !== 'false' });
    }

    q = q.limit(limit);

    const { data, error } = await q;
    if (error) throw error;

    res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
    return res.status(200).json({ data: data || [], count: (data || []).length });
  } catch (e) {
    console.error(`[dashboard-data] Error fetching ${table}:`, e.message);
    // 42P01 = relation/view does not exist — fall back to raw table
    const VIEW_FALLBACKS = { v_portfolio_live: 'portfolio', v_transactions_idr: 'transactions' };
    const fallbackTable = VIEW_FALLBACKS[table];
    if (fallbackTable && (e.code === '42P01' || (e.message && e.message.includes('does not exist')))) {
      try {
        console.warn(`[dashboard-data] View "${table}" not found, falling back to "${fallbackTable}"`);
        let q2 = db.from(fallbackTable).select(select || '*');
        if (order && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(order)) {
          q2 = q2.order(order, { ascending: asc !== 'false' });
        }
        q2 = q2.limit(limit);
        const { data: fd, error: fe } = await q2;
        if (!fe) return res.status(200).json({ data: fd || [], count: (fd || []).length, fallback: true });
      } catch (_) { /* fall through */ }
    }
    return res.status(400).json({ error: e.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });

