// pages/api/write.js — Secure write API using user-scoped RLS client
import { withAuth, ALLOWED_TABLES } from '../../lib/authMiddleware';
import { safeString, safeNumber } from '../../lib/inputValidator';

const WRITABLE_TABLES = [
  'accounts', 'transactions', 'investment_transactions',
  'portfolio', 'investment_assets', 'fx_rates', 'goals', 'budget_config',
];

function sanitizeRecord(table, data) {
  const sanitized = {};
  for (const [key, value] of Object.entries(data)) {
    if (['id', 'accessCode', 'action', 'user_id'].includes(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'string') sanitized[key] = safeString(value, 2000);
    else if (typeof value === 'number') sanitized[key] = safeNumber(value, -999999999999, 999999999999);
    else if (typeof value === 'boolean') sanitized[key] = value;
    else if (value instanceof Date) sanitized[key] = value.toISOString();
    else if (typeof value === 'object') sanitized[key] = JSON.stringify(value).slice(0, 10000);
  }
  return sanitized;
}

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // req.user is guaranteed by withAuth (requireAuth: true)
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const { action, table, data, id } = req.body;

  if (!table || !WRITABLE_TABLES.includes(table)) {
    return res.status(403).json({ error: `Table "${table}" not allowed for writes` });
  }

  if (!['insert', 'update', 'delete', 'upsert'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action. Use: insert, update, delete, upsert' });
  }

  try {
    // All writes go through RLS — user_id is set automatically by DB trigger
    if (action === 'insert') {
      if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Missing data for insert' });
      const record = sanitizeRecord(table, data);
      const { data: result, error } = await db.from(table).insert([record]).select().single();
      if (error) throw error;
      return res.json({ success: true, data: result });
    }

    if (action === 'update') {
      if (!id) return res.status(400).json({ error: 'Missing id for update' });
      if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Missing data for update' });
      const record = sanitizeRecord(table, data);
      // RLS ensures users can only update their own rows
      const { data: result, error } = await db.from(table).update(record).eq('id', id).select().single();
      if (error) throw error;
      return res.json({ success: true, data: result });
    }

    if (action === 'delete') {
      if (!id) return res.status(400).json({ error: 'Missing id for delete' });
      // RLS ensures users can only delete their own rows
      const { error } = await db.from(table).delete().eq('id', id);
      if (error) throw error;
      return res.json({ success: true, deleted: id });
    }

    if (action === 'upsert') {
      if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Missing data for upsert' });
      const record = sanitizeRecord(table, data);
      if (id) record.id = id;
      const { data: result, error } = await db.from(table).upsert([record], { onConflict: 'id' }).select().single();
      if (error) throw error;
      return res.json({ success: true, data: result });
    }

  } catch (e) {
    console.error(`[write] ${action} on ${table} failed:`, e.message);
    return res.status(500).json({ error: e.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
