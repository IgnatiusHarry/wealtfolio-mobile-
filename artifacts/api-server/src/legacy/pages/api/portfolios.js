// GET/POST /api/portfolios — portfolio buckets + aggregated metrics (Phase 2)
import { withAuth } from '../../lib/authMiddleware';
import { aggregateHoldingsMetrics, sumSellProceedsIdr } from '../../lib/portfolioCalculations';

/** PostgREST: missing table can be 42P01, "does not exist", or "schema cache" wording */
function isMissingPortfoliosTable(err) {
  if (!err) return false;
  const m = String(err.message || '');
  if (err.code === '42P01') return true;
  if (/does not exist/i.test(m)) return true;
  if (/Could not find the table/i.test(m) && /portfolios/i.test(m)) return true;
  if (/schema cache/i.test(m) && /portfolios/i.test(m)) return true;
  return false;
}

async function handler(req, res) {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });
  const userId = String(req.user?.id || '');

  if (req.method === 'GET') {
    try {
      return await listPortfolios(res, db);
    } catch (e) {
      console.error('[portfolios GET]', e);
      return res.status(500).json({ error: e.message || 'failed' });
    }
  }

  if (req.method === 'POST') {
    const { name, currency_code, is_included_in_total, notes, sort_order } = req.body || {};
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name required' });
    }
    const row = {
      // user_id handled by RLS/DB default
      name: name.trim().slice(0, 200),
      currency_code: String(currency_code || 'IDR').slice(0, 8).toUpperCase(),
      is_included_in_total: is_included_in_total !== false,
      notes: notes != null ? String(notes).slice(0, 2000) : null,
      sort_order: Number(sort_order) || 0,
    };
    const { data, error } = await db.from('portfolios').insert(row).select().single();
    if (error) {
      if (isMissingPortfoliosTable(error)) {
        return res.status(503).json({
          error: 'Database migration required.',
          migrationPending: true,
        });
      }
      return res.status(500).json({ error: error.message });
    }
    return res.json({ portfolio: data });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

async function listPortfolios(res, db) {
  // RLS handles user scoping
  let qP = db.from('portfolios').select('*').order('sort_order', { ascending: true });
  const { data: buckets, error: e1 } = await qP;

  if (e1 && isMissingPortfoliosTable(e1)) {
    return res.json({ portfolios: [], totals: zeroTotals(), migrationPending: true });
  }
  if (e1) return res.status(500).json({ error: e1.message });

  // RLS handles user scoping
  let qPos = db
    .from('v_portfolio_live')
    .select('*, investment_assets (id, symbol, asset_name, asset_type, currency)')
    .limit(500);

  const { data: positions, error: e2 } = await qPos;
  if (e2) return res.status(500).json({ error: e2.message });
  const pos = positions || [];

  // RLS handles user scoping
  const { data: invRows } = await db
    .from('investment_transactions')
    .select('type, amount_idr')
    .limit(5000);

  const realizedProceeds = sumSellProceedsIdr(invRows || []);

  let bucketList = Array.isArray(buckets) ? [...buckets] : [];
  const byBucket = new Map();
  for (const b of bucketList) byBucket.set(b.id, []);

  const orphan = [];
  for (const p of pos) {
    const pid = p.portfolio_id;
    if (pid && byBucket.has(pid)) byBucket.get(pid).push(p);
    else orphan.push(p);
  }

  if (orphan.length && bucketList.length > 1) {
    bucketList.push({
      id: '_unassigned',
      name: 'Unassigned',
      currency_code: 'IDR',
      is_included_in_total: true,
      notes: null,
      sort_order: 999,
      _synthetic: true,
    });
    byBucket.set('_unassigned', orphan);
  } else if (orphan.length && bucketList.length === 1) {
    const b = bucketList[0];
    byBucket.set(b.id, [...(byBucket.get(b.id) || []), ...orphan]);
  } else if (orphan.length && bucketList.length === 0) {
    bucketList = [{
      id: '_all',
      name: 'All holdings',
      currency_code: 'IDR',
      is_included_in_total: true,
      notes: null,
      sort_order: 0,
      _synthetic: true,
    }];
    byBucket.set('_all', orphan);
  }

  const out = [];
  let totalIncludedCost = 0;
  let totalIncludedMkt = 0;
  let totalIncludedUnreal = 0;

  for (const b of bucketList) {
    const rows = byBucket.get(b.id) || [];
    const m = aggregateHoldingsMetrics(rows);
    out.push({
      id: b.id,
      name: b.name,
      currency_code: b.currency_code || 'IDR',
      is_included_in_total: b.is_included_in_total !== false,
      notes: b.notes || null,
      sort_order: b.sort_order ?? 0,
      _synthetic: !!b._synthetic,
      symbolCount: m.symbolCount,
      costBasisIdr: m.costBasisIdr,
      marketValueIdr: m.marketValueIdr,
      unrealizedIdr: m.unrealizedIdr,
      unrealizedPct: m.unrealizedPct,
    });
    const last = out[out.length - 1];
    if (last.is_included_in_total) {
      totalIncludedCost += m.costBasisIdr;
      totalIncludedMkt += m.marketValueIdr;
      totalIncludedUnreal += m.unrealizedIdr;
    }
  }

  return res.json({
    portfolios: out,
    totals: {
      costBasisIdr: totalIncludedCost,
      marketValueIdr: totalIncludedMkt,
      unrealizedIdr: totalIncludedUnreal,
      unrealizedPct: totalIncludedCost > 0
        ? ((totalIncludedMkt / totalIncludedCost) - 1) * 100
        : 0,
    },
    migrationPending: false,
  });
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['GET', 'POST'] });

function zeroTotals() {
  return {
    costBasisIdr: 0,
    marketValueIdr: 0,
    unrealizedIdr: 0,
    unrealizedPct: 0,
    realizedProceedsIdr: 0,
  };
}
