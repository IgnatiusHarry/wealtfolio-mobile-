/**
 * /api/dashboard-summary
 * High-performance single-request aggregation endpoint.
 * - All DB queries run in parallel (Promise.all)
 * - Aggressive edge caching: 30s fresh + 5min stale-while-revalidate
 * - Returns transactions limited to last 60 days (for food budget pattern detection)
 * - Returns portfolio with full v_portfolio_live fields (symbol, asset_type, etc.)
 */
import { withAuth } from '../../lib/authMiddleware';
import { DUMMY_ACCOUNTS, DUMMY_SNAPSHOTS, getDummyPortfolio, getDummyTransactions, getDummyInsight } from '../../lib/dummyData';

// Module-level in-process cache
let _cache = new Map(); // Use map for per-user caching if withAuth is used
const PROCESS_CACHE_TTL = 25 * 1000;

export default withAuth(async function handler(req, res) {
  const userId = req.user?.id || 'public';

  if (req.isDemo) {
    const ins = getDummyInsight();
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.status(200).json({
      accounts: DUMMY_ACCOUNTS,
      transactions: getDummyTransactions(),
      portfolio: getDummyPortfolio(),
      snapshots: DUMMY_SNAPSHOTS,
      aiInsight: { content: ins.content, model: ins.model, generatedAt: ins.generatedAt },
      updatedAt: new Date().toISOString(),
      demo: true,
    });
  }

  try {
    const db = req.db;
    if (!db) return res.status(500).json({ error: 'Database client not initialized' });

    // Date range for transactions — last 60 days
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
    const dateFrom = sixtyDaysAgo.toISOString().split('T')[0];

    // Build queries. If SERVICE_ROLE_KEY is missing, we rely on RLS policies and the token in headers.
    const [accsRes, transRes, portRes, snapsRes, aiRes] = await Promise.all([
      db.from('accounts')
        .select('id,name,type,balance,currency,balance_idr,updated_at')
        .order('balance_idr', { ascending: false, nullsFirst: false })
        .limit(100),

      db.from('v_transactions_idr')
        .select('id,date,type,category,description,amount,currency,amount_idr,transfer_id,account_id')
        .gte('date', dateFrom)
        .order('date', { ascending: false })
        .limit(500),

      db.from('v_portfolio_live')
        .select('id,asset_id,quantity,avg_price,symbol,asset_name,asset_type,currency,current_price,total_invested_idr,current_value_idr,unrealized_pnl_idr')
        .order('current_value_idr', { ascending: false, nullsFirst: false })
        .limit(200),

      db.from('portfolio_snapshot')
        .select('date,total_value,total_invested,investment_value,cash_value,gains,losses,net_worth_idr')
        .order('date', { ascending: false })
        .limit(90),

      db.from('ai_insights')
        .select('content,model,generated_at')
        .maybeSingle(),
    ]);

    // Portfolio fallback: if v_portfolio_live returns nothing, try raw portfolio table
    let portfolio = portRes.data || [];
    if (!portfolio || portfolio.length === 0) {
      console.warn('[dashboard-summary] v_portfolio_live returned empty, trying raw portfolio table...');
      try {
        const rawPort = await db.from('portfolio')
          .select('id,asset_id,quantity,avg_price,total_invested_idr,current_value_idr,unrealized_pnl_idr,investment_assets(id,symbol,asset_name,asset_type,currency)')
          .order('current_value_idr', { ascending: false, nullsFirst: false })
          .limit(200);
        portfolio = rawPort.data || [];
        if (portfolio.length > 0) console.log('[dashboard-summary] Raw portfolio table returned', portfolio.length, 'items');
      } catch (e) {
        console.error('[dashboard-summary] Raw portfolio fallback failed:', e.message);
      }
    }

    const data = {
      accounts: accsRes.data || [],
      transactions: transRes.data || [],
      portfolio: portfolio,
      snapshots: (snapsRes.data || []).reverse(), 
      aiInsight: aiRes.data ? {
        content: aiRes.data.content,
        model: aiRes.data.model,
        generatedAt: aiRes.data.generated_at,
      } : null,
      updatedAt: new Date().toISOString(),
    };

    _cache.set(userId, { ts: Date.now(), data });

    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=120');

    return res.status(200).json(data);

  } catch (e) {
    console.error('[dashboard-summary] Error:', e);
    const cached = _cache.get(userId);
    if (cached) {
      res.setHeader('X-Cache', 'STALE');
      return res.status(200).json({ ...cached.data, _stale: true });
    }
    return res.status(500).json({ error: e.message });
  }
}, { allowDemo: true });
