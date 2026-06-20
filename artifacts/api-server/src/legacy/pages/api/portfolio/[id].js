import { withAuth } from '../../../lib/authMiddleware';
import { aggregateHoldingsMetrics, costBasisIdr, marketValueIdr, unrealizedIdr, unrealizedPct } from '../../../lib/portfolioCalculations';

export default withAuth(async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const userId = String(req.user?.id || '');
  const { id } = req.query;
  if (!id || typeof id !== 'string') return res.status(400).json({ error: 'id required' });

  let bucket = null;
  if (id !== '_all' && id !== '_unassigned') {
    const { data: b, error: e1 } = await db.from('portfolios').select('*').eq('id', id).maybeSingle();
    if (e1?.message?.includes('does not exist') || e1?.code === '42P01') {
      return res.status(503).json({ error: 'portfolios table missing', migrationPending: true });
    }
    if (e1) return res.status(500).json({ error: e1.message });
    if (!b) return res.status(404).json({ error: 'Portfolio not found' });
    bucket = b;
  } else {
    bucket = {
      id,
      name: id === '_all' ? 'All holdings' : 'Unassigned',
      currency_code: 'IDR',
      is_included_in_total: true,
      _synthetic: true,
    };
  }

  // RLS handles user scoping
  let qPos = db
    .from('v_portfolio_live')
    .select('*, investment_assets (id, symbol, asset_name, asset_type, currency)')
    .limit(500);

  if (id === '_all') {
    // all positions for user
  } else if (id === '_unassigned') {
    qPos = qPos.is('portfolio_id', null);
  } else {
    qPos = qPos.eq('portfolio_id', id);
  }

  const { data: positions, error: e2 } = await qPos;
  if (e2) return res.status(500).json({ error: e2.message });

  const rows = positions || [];
  const m = aggregateHoldingsMetrics(rows);

  const holdings = rows.map(p => {
    const ia = p.investment_assets || {};
    return {
      positionId: p.id,
      assetId: p.asset_id,
      symbol: ia.symbol || null,
      assetName: ia.asset_name || null,
      assetType: ia.asset_type || null,
      currency: ia.currency || 'IDR',
      quantity: p.quantity,
      avgPrice: p.avg_price,
      costBasisIdr: costBasisIdr(p),
      marketValueIdr: marketValueIdr(p),
      unrealizedIdr: unrealizedIdr(p),
      unrealizedPct: unrealizedPct(p),
    };
  });

  return res.json({
    portfolio: bucket,
    metrics: {
      ...m,
      dayChangeIdr: null,
      dayChangePct: null,
    },
    holdings,
  });
}, { requireAuth: true, allowedMethods: ['GET'] });
