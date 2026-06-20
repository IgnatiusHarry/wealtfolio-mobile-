import { withAuth } from '../../lib/authMiddleware';

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  try {
    const { date, amount, category, note } = req.body;
    const userId = String(req.user?.id || '');

    if (!date || typeof amount !== 'number') {
      return res.status(400).json({ error: 'missing required fields: date, amount' });
    }

    const payload = {
      // user_id handled by RLS/DB default
      date: String(date).slice(0, 10),
      amount: Number(amount),
      category: String(category || '').slice(0, 100),
      description: String(note || '').slice(0, 1000), // note maps to description in transactions table
    };

    let { data, error } = await db
      .from('transactions')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error('Insert error', error);
      return res.status(500).json({ error: error.message });
    }

    // Optional: write an audit record (if table exists and RLS allows)
    try {
      await db.from('admin_audit').insert([{ action: 'insert_transaction', payload: JSON.stringify(payload) }]);
    } catch (e) {
      console.warn('Audit write failed', e?.message || e);
    }

    return res.json({ data });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'internal error' });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
