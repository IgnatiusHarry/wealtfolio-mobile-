// pages/api/data.js — Unified data API (hardened: validated inputs, whitelist only)
import { withAuth, ALLOWED_TABLES } from '../../lib/authMiddleware';
import { safeTable, safeOrder } from '../../lib/inputValidator';
import { getDummyTable } from '../../lib/dummyData';

// Allowed columns per table for ordering (prevents injection via column names)
const ALLOWED_COLUMNS = {
  accounts: ['id', 'name', 'balance', 'currency', 'type', 'created_at'],
  portfolio: ['id', 'asset_id', 'quantity', 'avg_price', 'current_price', 'current_value_idr', 'total_invested_idr', 'created_at'],
  investment_assets: ['id', 'symbol', 'asset_name', 'asset_type', 'currency', 'current_price'],
  investment_transactions: ['id', 'type', 'asset_id', 'quantity', 'price', 'total', 'total_idr', 'broker', 'created_at'],
  transactions: ['id', 'date', 'type', 'category', 'amount', 'amount_idr', 'currency', 'created_at'],
  fx_rates: ['id', 'base_currency', 'quote_currency', 'rate', 'source', 'updated_at'],
  fx_history: ['id', 'date', 'currency', 'rate', 'created_at'],
  asset_prices: ['id', 'symbol', 'price', 'date', 'created_at'],
  budget_config: ['id', 'category', 'monthly_limit', 'currency', 'created_at'],
  portfolio_snapshot: ['id', 'user_id', 'date', 'total_value', 'total_invested', 'investment_value', 'cash_value', 'gains', 'losses', 'created_at'],
  v_portfolio_live: ['asset_id', 'symbol', 'asset_name', 'asset_type', 'quantity', 'avg_price', 'current_price', 'currency', 'total_invested_idr', 'current_value_idr', 'unrealized_pnl_idr'],
  v_transactions_idr: ['id', 'date', 'type', 'category', 'amount', 'currency', 'amount_idr', 'description'],
};

// Set MULTI_USER_ENABLED=true in Vercel env vars ONLY after applying
// supabase/migrations/20260413_multi_user_auth_scope.sql AND backfilling user_id.
// While false (default), all data is returned unscoped (single-user mode).
const MULTI_USER = process.env.MULTI_USER_ENABLED === 'true';

async function handler(req, res) {
  if (req.isDemo) {
    const { table, action } = req.query;
    const safeT = safeTable(table);
    if (!safeT) return res.status(403).json({ error: `Table "${table}" not allowed or not found` });
    const rows = getDummyTable(safeT);
    if (action === 'count') return res.json({ count: rows.length });
    if (action === 'get') return res.json({ data: rows[0] || null });
    return res.json({ data: rows, count: rows.length, demo: true });
  }

  const db = req.db;
  if (!db) return res.status(500).json({ error: 'Database client not initialized' });
  
  const userId = String(req.user?.id || '');
  const { table, action, ...params } = req.query;

  // Validate table
  const safeT = safeTable(table);
  if (!safeT) return res.status(403).json({ error: `Table "${table}" not allowed or not found` });

  try {
    // GET all
    if (!action || action === 'list') {
      let q = db.from(safeT).select(params.select || '*');

      // RLS handles user_id automatically

      // Validate order column
      if (params.order) {
        const orderCol = safeOrder(params.order);
        const allowedCols = ALLOWED_COLUMNS[safeT] || [];
        if (!orderCol || !allowedCols.includes(orderCol)) {
          return res.status(400).json({ error: `Invalid order column: "${params.order}"` });
        }
        q = q.order(orderCol, { ascending: params.asc !== 'false' });
      }

      // Validate limit
      const limit = Math.min(Math.max(parseInt(params.limit) || 100, 1), 1000);
      q = q.limit(limit);

      // Validate eq filters (only allow specific safe columns)
      if (params.type) {
        const typeVal = String(params.type).substring(0, 50);
        q = q.eq('type', typeVal);
      }
      if (params.id) {
        const idVal = parseInt(params.id);
        if (!isNaN(idVal)) q = q.eq('id', idVal);
      }
      if (params.month) {
        // Validate month format (YYYY-MM)
        if (/^\d{4}-\d{2}$/.test(params.month)) {
          q = q.gte('date', params.month + '-01').lt('date', params.month + '-31');
        }
      }
      // Date range filters (YYYY-MM-DD format only)
      if (params.since && /^\d{4}-\d{2}-\d{2}$/.test(params.since)) {
        q = q.gte('date', params.since);
      }

      const { data, error } = await q;
      if (error) throw error;
      res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=120');
      return res.json({ data, count: data?.length || 0 });
    }

    // GET single by id
    if (action === 'get' && params.id) {
      const idVal = parseInt(params.id);
      if (isNaN(idVal)) return res.status(400).json({ error: 'Invalid id' });
      let q = db.from(safeT).select('*').eq('id', idVal);
      const { data, error } = await q.single();
      if (error) throw error;
      return res.json({ data });
    }

    // COUNT
    if (action === 'count') {
      let q = db.from(safeT).select('*', { count: 'exact', head: true });
      const { count, error } = await q;
      if (error) throw error;
      return res.json({ count });
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (e) {
    // 42P01 = relation/view does not exist — try fallback to raw table
    const isViewMissing = e.code === '42P01' || (e.message && e.message.includes('does not exist'));
    if (isViewMissing) {
      const VIEW_FALLBACKS = { v_portfolio_live: 'portfolio', v_transactions_idr: 'transactions' };
      const fallbackTable = VIEW_FALLBACKS[table];
      if (fallbackTable) {
        try {
          console.warn(`[data] View "${table}" not found, falling back to "${fallbackTable}"`);
          const { data, error: fbErr } = await db.from(fallbackTable)
            .select(params.select || '*')
            .order('date', { ascending: params.asc !== 'false' })
            .limit(Math.min(parseInt(params.limit) || 100, 1000));
          if (!fbErr) return res.json({ data: data || [], count: (data || []).length, fallback: true });
        } catch (_) { /* fall through to error */ }
      }
    }
    return res.status(400).json({ error: e.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });
