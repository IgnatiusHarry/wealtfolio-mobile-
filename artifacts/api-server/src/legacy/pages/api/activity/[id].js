// PATCH/DELETE /api/activity/:id — update or delete a transaction row
import { withAuth } from '../../../lib/authMiddleware';

export default withAuth(async function handler(req, res) {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });
  const userId = String(req.user?.id || '');
  const { id, source } = req.query;
  if (!id) return res.status(400).json({ error: 'id required' });

  const isInvestment = source === 'investment';

  if (req.method === 'PATCH') {
    const body = req.body || {};
    const updates = {};
    if (isInvestment) {
      const keys = ['date', 'type', 'symbol', 'qty', 'price', 'amount_idr', 'notes', 'broker'];
      for (const k of keys) {
        if (body[k] !== undefined) {
          if (k === 'qty' || k === 'price' || k === 'amount_idr') {
            updates[k] = body[k] == null ? null : Number(body[k]);
          } else if (typeof body[k] === 'string') {
            updates[k] = body[k].slice(0, 4000);
          } else {
            updates[k] = body[k];
          }
        }
      }
      let q = db.from('investment_transactions').update(updates).eq('id', id);
      const { data, error } = await q.select();
      if (error) return res.status(500).json({ error: error.message });
      if (!data?.length) return res.status(404).json({ error: 'Not found' });
      return res.json({ data: data[0] });
    }

    const keys = ['date', 'type', 'category', 'subcategory', 'description', 'amount', 'currency', 'fx_rate', 'amount_idr', 'account', 'symbol', 'qty', 'price', 'broker', 'notes'];
    for (const k of keys) {
      if (body[k] !== undefined) {
        if (k === 'amount' || k === 'fx_rate' || k === 'amount_idr' || k === 'qty' || k === 'price') {
          updates[k] = body[k] == null ? null : Number(body[k]);
        } else if (typeof body[k] === 'string') {
          updates[k] = body[k].slice(0, 4000);
        } else {
          updates[k] = body[k];
        }
      }
    }

    let q = db.from('transactions').update(updates).eq('id', id);

    const { data, error } = await q.select();
    if (error) return res.status(500).json({ error: error.message });
    if (!data?.length) return res.status(404).json({ error: 'Not found' });
    return res.json({ data: data[0] });
  }

  if (req.method === 'DELETE') {
    if (isInvestment) {
      let q = db.from('investment_transactions').delete().eq('id', id);
      const { data, error } = await q.select();
      if (error) return res.status(500).json({ error: error.message });
      if (!data?.length) return res.status(404).json({ error: 'Not found' });
      return res.json({ ok: true, deleted: data[0] });
    }
    let q = db.from('transactions').delete().eq('id', id);
    const { data, error } = await q.select();
    if (error) return res.status(500).json({ error: error.message });
    if (!data?.length) return res.status(404).json({ error: 'Not found' });
    return res.json({ ok: true, deleted: data[0] });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}, { requireAuth: true, allowedMethods: ['PATCH', 'DELETE'] });
