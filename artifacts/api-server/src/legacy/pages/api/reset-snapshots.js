import { withAuth } from '../../lib/authMiddleware';

const FALLBACK_RATES = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };

async function handler(req, res) {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  try {
    console.log('🗑️  Deleting your snapshots...');

    // Delete user's snapshots only (RLS handles the filtering)
    const { error: deleteError } = await db
      .from('portfolio_snapshot')
      .delete()
      .neq('id', 0); // This deletes all rows for the current user under RLS

    if (deleteError) {
      console.error('Delete error:', deleteError);
      throw deleteError;
    }

    console.log('✅ Your snapshots deleted');

    // Get portfolio and accounts
    const { data: portfolio } = await db.from('portfolio').select('*');
    const { data: accounts } = await db.from('accounts').select('*');
    const { data: fxRates } = await db
      .from('fx_rates')
      .select('currency,rate')
      .order('updated_at', { ascending: false })
      .limit(20);

    const rateMap = { ...FALLBACK_RATES };
    if (fxRates && fxRates.length > 0) {
      const latestByCode = {};
      fxRates.forEach(r => {
        if (!latestByCode[r.currency]) {
          latestByCode[r.currency] = r.rate;
        }
      });
      Object.assign(rateMap, latestByCode);
    }

    // Calculate current snapshot
    let total_invested = 0;
    let investment_value = 0;
    let gains = 0;
    let losses = 0;

    if (portfolio && portfolio.length > 0) {
      portfolio.forEach(p => {
        const invested = p.total_invested_idr || (p.quantity * p.avg_price) || 0;
        const current = p.current_value_idr || (p.quantity * p.current_price) || 0;
        const pnl = current - invested;

        total_invested += invested;
        investment_value += current;
        
        if (pnl > 0) gains += pnl;
        else if (pnl < 0) losses += Math.abs(pnl);
      });
    }

    let cash_value = 0;
    if (accounts && accounts.length > 0) {
      accounts.forEach(acc => {
        const rate = rateMap[acc.currency] || 1;
        cash_value += (acc.balance || 0) * rate;
      });
    }

    const total_value = investment_value + cash_value;

    // Create only today's snapshot with real current data
    const today = new Date().toISOString().split('T')[0];
    const { error: insertError } = await db
      .from('portfolio_snapshot')
      .insert({
        date: today,
        total_value,
        total_invested,
        investment_value,
        cash_value,
        gains,
        losses,
        created_at: new Date().toISOString(),
      });

    if (insertError) {
      console.error('Insert error:', insertError);
      throw insertError;
    }

    console.log(`✅ Created fresh snapshot for today (${today})`);
    return res.status(200).json({
      message: 'Snapshots reset successfully',
      action: 'Deleted all old snapshots, created fresh one for today',
      today,
      data: {
        total_value,
        total_invested,
        investment_value,
        cash_value,
        gains,
        losses
      }
    });

  } catch (error) {
    console.error('Reset error:', error);
    return res.status(500).json({
      error: error.message,
      details: error.toString()
    });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
