// /api/activity — alias for cashflow / activity list + create (maps to transactions)
import { withAuth } from '../../lib/authMiddleware';
import { getDummyTransactions } from '../../lib/dummyData';

async function handler(req, res) {
  if (req.isDemo) {
    if (req.method === 'GET') {
      const rows = getDummyTransactions();
      return res.json({ data: rows, count: rows.length, demo: true });
    }
    return res.json({ success: true, demo: true });
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });
  const userId = String(req.user?.id || '');

  if (req.method === 'GET') {
    const { limit = '200', offset = '0', order = 'date', asc = 'false', type, month } = req.query;
    let q = db.from('transactions').select('*', { count: 'exact' })
      .order(order, { ascending: asc === 'true' })
      .range(parseInt(offset, 10), parseInt(offset, 10) + Math.min(parseInt(limit, 10), 1000) - 1);
    
    if (type) q = q.eq('type', type);
    if (month) q = q.gte('date', `${month}-01`).lte('date', `${month}-31`);

    const { data, error, count } = await q;
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ data: data || [], count });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const record = {
      // user_id handled by RLS/DB default
      date: body.date || new Date().toISOString().split('T')[0],
      type: String(body.type || 'expense').toLowerCase(),
      category: body.category || 'Other',
      subcategory: body.subcategory || null,
      description: body.description || body.note || '',
      amount: parseFloat(body.amount || 0),
      currency: String(body.currency || 'IDR').toUpperCase(),
      fx_rate: parseFloat(body.fx_rate || 1),
      amount_idr: parseFloat(body.amount_idr || body.amount || 0),
      account: body.account || null,
      symbol: body.symbol || null,
      qty: body.qty != null ? parseFloat(body.qty) : null,
      price: body.price != null ? parseFloat(body.price) : null,
      broker: body.broker || null,
      notes: body.notes || null,
      user_id: userId,
    };

    let { data, error } = await db.from('transactions').insert(record).select();
    if (error) return res.status(500).json({ error: error.message });

    if (['buy', 'sell'].includes(record.type) && record.symbol) {
      await db.from('investment_transactions').insert({
        user_id: userId,
        type: record.type,
        symbol: record.symbol,
        qty: record.qty,
        price: record.price,
        amount_idr: record.amount_idr,
        broker: record.broker,
        date: record.date,
        notes: record.notes,
      }).catch(() => {});
    }

    return res.json({ data: data?.[0], success: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET', 'POST'] });
