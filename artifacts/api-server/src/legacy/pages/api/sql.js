// pages/api/sql.js — SQL Editor with RLS-enforced user-scoped queries
import { withAuth } from '../../lib/authMiddleware';

const BLOCKED = [
  /DROP\s/i, /DELETE\s/i, /TRUNCATE\s/i, /ALTER\s/i,
  /CREATE\s/i, /INSERT\s/i, /UPDATE\s/i, /GRANT\s/i,
  /REVOKE\s/i, /EXEC\s/i, /EXECUTE\s/i, /pg_sleep/i,
  /COPY\s/i, /pg_read_file/i, /pg_write_file/i,
  /pg_terminate/i, /pg_cancel/i,
];

const ALLOWED_TABLES = [
  'accounts', 'portfolio', 'investment_assets', 'investment_transactions',
  'transactions', 'fx_rates', 'fx_history', 'asset_prices', 'budget_config',
  'portfolio_snapshot', 'v_portfolio_live', 'v_transactions_idr', 'goals',
];

const TABLE_MAP = {
  'accounts': 'accounts', 'portfolio': 'portfolio',
  'assets': 'investment_assets', 'investment_assets': 'investment_assets',
  'transactions': 'transactions', 'investment_transactions': 'investment_transactions',
  'fx_rates': 'fx_rates', 'fx_history': 'fx_history',
  'asset_prices': 'asset_prices', 'budget_config': 'budget_config',
  'portfolio_snapshot': 'portfolio_snapshot',
  'v_portfolio_live': 'v_portfolio_live', 'v_transactions_idr': 'v_transactions_idr',
  'goals': 'goals',
};

function sanitizeSQL(query) {
  if (!query || typeof query !== 'string') return null;
  const trimmed = query.trim().replace(/;+\s*$/, '');
  if (!trimmed.toUpperCase().startsWith('SELECT') && !trimmed.toUpperCase().startsWith('WITH')) return null;
  for (const pattern of BLOCKED) {
    if (pattern.test(trimmed)) return null;
  }
  return trimmed;
}

function parseQuery(sql) {
  const countMatch = sql.match(/^SELECT\s+COUNT\(\*\)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i);
  if (countMatch) {
    const [, table, where, limit] = countMatch;
    return { table, select: '*', count: true, where, limit: parseInt(limit) || 1000 };
  }
  const selectMatch = sql.match(
    /^SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
  );
  if (selectMatch) {
    const [, cols, table, where, orderCol, orderDir, limit] = selectMatch;
    return { table, select: cols.trim(), where, order: orderCol, orderDir: orderDir || 'asc', limit: parseInt(limit) || 100, count: false };
  }
  return null;
}

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const { query } = req.body;
  const sql = sanitizeSQL(query);
  if (!sql) return res.status(400).json({ error: 'Invalid or unsafe query. Only SELECT/WITH allowed.' });

  try {
    const parsed = parseQuery(sql);
    if (!parsed) {
      return res.status(400).json({
        error: 'Could not parse query. Format:\n  SELECT col1, col2 FROM table [WHERE col=value] [ORDER BY col] [LIMIT n]\n  SELECT COUNT(*) FROM table'
      });
    }

    const table = TABLE_MAP[parsed.table.toLowerCase()];
    if (!table || !ALLOWED_TABLES.includes(table)) {
      return res.status(403).json({ error: `Table "${parsed.table}" not allowed.` });
    }

    const limit = Math.min(parsed.limit, 200);

    if (parsed.count) {
      const { count, error } = await db.from(table).select('*', { count: 'exact', head: true });
      if (error) throw error;
      return res.json({ rows: [{ count }], columns: ['count'], rowCount: 1, maxRows: 200 });
    }

    // Build user-scoped query (RLS enforced via req.db)
    let q = db.from(table).select(parsed.select || '*').limit(limit);

    if (parsed.where) {
      const conditions = parsed.where.split(/\s+AND\s+/i);
      for (const cond of conditions) {
        const m = cond.trim().match(/^(\w+)\s*(=|!=|<>|>=|<=|>|<)\s*'?(.+?)'?$/i);
        if (m) {
          const [, col, op, val] = m;
          if (op === '=') q = q.eq(col, val);
          else if (op === '!=' || op === '<>') q = q.neq(col, val);
          else if (op === '>') q = q.gt(col, val);
          else if (op === '<') q = q.lt(col, val);
          else if (op === '>=') q = q.gte(col, val);
          else if (op === '<=') q = q.lte(col, val);
        }
      }
    }

    if (parsed.order) {
      q = q.order(parsed.order, { ascending: parsed.orderDir?.toLowerCase() !== 'desc' });
    }

    const { data, error } = await q;
    if (error) throw error;

    const columns = data?.length > 0 ? Object.keys(data[0]) : [];
    return res.json({ rows: data || [], columns, rowCount: (data || []).length, maxRows: 200, query: sql });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
