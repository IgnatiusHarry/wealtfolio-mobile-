import { withAuth } from '../../lib/authMiddleware';

const FALLBACK_RATES = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  try {
    const today = new Date().toISOString().split('T')[0];

    // Check if today's snapshot already exists (RLS filters to current user)
    const { data: existing } = await db
      .from('portfolio_snapshot')
      .select('id')
      .eq('date', today)
      .maybeSingle();

    if (existing) {
      return res.status(200).json({ message: 'Snapshot already exists for today', date: today, isNew: false, skipped: true });
    }

    // Fetch user's portfolio and accounts (RLS auto-filters by user_id)
    const [portfolioRes, accountsRes, fxRes] = await Promise.all([
      db.from('portfolio').select('*'),
      db.from('accounts').select('*'),
      db.from('fx_rates').select('base_currency,rate').eq('quote_currency', 'IDR').order('updated_at', { ascending: false }).limit(20),
    ]);

    const portfolio = portfolioRes.data || [];
    const accounts = accountsRes.data || [];
    const fxRates = fxRes.data || [];

    // Build FX rate map
    const rateMap = { ...FALLBACK_RATES };
    fxRates.forEach(r => { if (r.base_currency && !rateMap[r.base_currency]) rateMap[r.base_currency] = r.rate; });

    // Calculate investment totals
    let total_invested = 0, investment_value = 0, gains = 0, losses = 0;
    portfolio.forEach(p => {
      const invested = p.total_invested_idr || (p.quantity * p.avg_price) || 0;
      const current = p.current_value_idr || (p.quantity * p.current_price) || 0;
      const pnl = current - invested;
      total_invested += invested;
      investment_value += current;
      if (pnl > 0) gains += pnl;
      else if (pnl < 0) losses += Math.abs(pnl);
    });

    // Calculate cash total
    const cash_value = accounts.reduce((s, acc) => s + (acc.balance || 0) * (rateMap[acc.currency] || 1), 0);
    const total_value = investment_value + cash_value;

    // Insert snapshot — user_id set automatically by DB trigger (auth.uid())
    const { data: snapshot, error: insertError } = await db
      .from('portfolio_snapshot')
      .insert({ date: today, total_value, total_invested, investment_value, cash_value, gains, losses })
      .select();

    if (insertError) throw insertError;

    return res.status(201).json({ message: 'Snapshot created', date: today, snapshot: snapshot?.[0] || null, isNew: true });

  } catch (error) {
    return res.status(500).json({ error: error.message, code: error.code });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
