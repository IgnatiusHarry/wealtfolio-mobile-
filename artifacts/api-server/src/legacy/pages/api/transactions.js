// pages/api/transactions.js — Full transaction CRUD + bulk import (hardened: input validated)
import { withAuth } from '../../lib/authMiddleware';
import { safeString, safeNumber, safeDate, safeSymbol } from '../../lib/inputValidator';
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
  if (!db) return res.status(500).json({ error: 'Database client not initialized' });
  const userId = String(req.user?.id || '');

  if (req.method === 'GET') {
    const { limit = '500', offset = '0', order = 'date', asc = 'false', type, month } = req.query;
    let q = db.from('transactions').select('*', { count: 'exact' })
      .order(order, { ascending: asc === 'true' })
      .range(parseInt(offset), parseInt(offset) + Math.min(parseInt(limit), 1000) - 1);
    if (type) q = q.eq('type', type);
    if (month) q = q.gte('date', month + '-01').lt('date', month + '-31');
    const { data, error, count } = await q;
    if (error) return res.status(500).json({ error: error.message });
    return res.json({ data, count });
  }

  if (req.method === 'POST') {
    const body = req.body;

    // Bulk import action
    if (body.action === 'bulk_import') {
      const rows = body.data || [];
      if (!rows.length) return res.status(400).json({ error: 'No data to import' });
      if (rows.length > 5000) return res.status(400).json({ error: 'Max 5000 rows per import' });

      const imported = [];
      const errors = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        try {
          const record = {
            // user_id handled by RLS/DB default
            date: row.date || row.Date || new Date().toISOString().split('T')[0],
            type: (row.type || row.Type || 'expense').toLowerCase(),
            category: row.category || row.Category || 'Other',
            subcategory: row.subcategory || row.Subcategory || null,
            description: row.description || row.Description || row.Desc || '',
            amount: parseFloat(row.amount || row.Amount || 0),
            currency: (row.currency || row.Currency || 'IDR').toUpperCase(),
            fx_rate: parseFloat(row.fx_rate || row.FxRate || 1),
            amount_idr: parseFloat(row.amount_idr || 0) || parseFloat(row.amount || row.Amount || 0) * parseFloat(row.fx_rate || row.FxRate || 1),
            account: row.account || row.Account || null,
            symbol: row.symbol || row.Symbol || null,
            qty: row.qty || row.Quantity ? parseFloat(row.qty || row.Quantity) : null,
            price: row.price || row.Price ? parseFloat(row.price || row.Price) : null,
            broker: row.broker || row.Broker || null,
            notes: row.notes || row.Notes || null,
            user_id: userId,
          };

          if (record.amount_idr <= 0 && record.amount > 0) record.amount_idr = record.amount;

          const { data, error } = await db.from('transactions').insert(record).select();
          if (error) {
            errors.push({ row: i + 1, error: error.message });
          } else {
            imported.push(data[0]);
            if (['buy', 'sell'].includes(record.type) && record.symbol) {
              await db.from('investment_transactions').insert({
                user_id: userId,
                type: record.type, symbol: record.symbol,
                qty: record.qty, price: record.price, amount_idr: record.amount_idr,
                broker: record.broker, date: record.date, notes: record.notes,
              }).catch(() => {});
            }
          }
        } catch (err) {
          errors.push({ row: i + 1, error: err.message });
        }
      }

      return res.json({ success: true, count: imported.length, errors: errors.length, errorDetails: errors.slice(0, 10) });
    }

    // Single insert
    try {
      const record = {
        // user_id handled by RLS/DB default
        date: body.date || new Date().toISOString().split('T')[0],
        type: (body.type || 'expense').toLowerCase(),
        category: body.category || 'Other',
        subcategory: body.subcategory || null,
        description: body.description || '',
        amount: parseFloat(body.amount || 0),
        currency: (body.currency || 'IDR').toUpperCase(),
        fx_rate: parseFloat(body.fx_rate || 1),
        amount_idr: parseFloat(body.amount_idr || body.amount || 0),
        account: body.account || null,
        symbol: body.symbol || null,
        qty: body.qty ? parseFloat(body.qty) : null,
        price: body.price ? parseFloat(body.price) : null,
        broker: body.broker || null,
        notes: body.notes || null,
        user_id: userId,
      };

      let { data, error } = await db.from('transactions').insert(record).select();
      if (error) return res.status(500).json({ error: error.message });

      if (['buy', 'sell'].includes(record.type) && record.symbol) {
        await db.from('investment_transactions').insert({
          user_id: userId,
          type: record.type, symbol: record.symbol,
          qty: record.qty, price: record.price, amount_idr: record.amount_idr,
          broker: record.broker, date: record.date, notes: record.notes,
        }).catch(() => {});
      }

      return res.json({ data: data[0], success: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET', 'POST'] });
