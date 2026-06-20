// pages/api/backfill-wealth-history.js — Smart backfill from beginning of data
import { createClient } from '@supabase/supabase-js';

const FALLBACK_RATES = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    if (!supabase) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    console.log('🚀 Starting intelligent wealth backfill...');

    // Get all transactions to find date range
    const { data: allTxs } = await supabase
      .from('transactions')
      .select('date,type,amount_idr')
      .order('date', { ascending: true })
      .limit(10000);

    if (!allTxs || allTxs.length === 0) {
      return res.status(400).json({ error: 'No transactions found' });
    }

    // Find earliest date and latest date
    const dates = allTxs.map(t => t.date).filter(Boolean);
    const earliestDate = new Date(dates[0]);
    const latestDate = new Date();

    console.log(`📅 Date range: ${earliestDate.toISOString().split('T')[0]} to ${latestDate.toISOString().split('T')[0]}`);

    // Get current portfolio and accounts
    const { data: portfolio } = await supabase.from('portfolio').select('*');
    const { data: accounts } = await supabase.from('accounts').select('*');
    const { data: fxRates } = await supabase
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

    // Calculate current investment & cash values
    let current_invested = 0;
    let current_investment = 0;
    let current_gains = 0;
    let current_losses = 0;

    if (portfolio && portfolio.length > 0) {
      portfolio.forEach(p => {
        // total_invested = cost basis (sum of all purchases)
        const invested = p.total_invested_idr || (p.quantity * p.avg_price) || 0;
        
        // investment_value = current market value (quantity * current_price)
        const current = p.current_value_idr || (p.quantity * p.current_price) || 0;
        
        // gains/losses = market value - cost basis
        const pnl = current - invested;

        current_invested += invested;
        current_investment += current;
        
        if (pnl > 0) current_gains += pnl;
        else if (pnl < 0) current_losses += Math.abs(pnl);
      });
    }
    
    console.log(`💡 Formula: total_value = investment_value (${current_investment.toLocaleString()}) + cash_value`);

    let current_cash = 0;
    if (accounts && accounts.length > 0) {
      accounts.forEach(acc => {
        const rate = rateMap[acc.currency] || 1;
        current_cash += (acc.balance || 0) * rate;
      });
    }

    // Track cumulative cash from earliest date
    let cumulative_cash = 0;
    const cashByDate = {};

    allTxs.forEach(tx => {
      const date = tx.date.substring(0, 10);
      if (!cashByDate[date]) cashByDate[date] = { income: 0, expense: 0 };
      
      if (tx.type === 'inflow') {
        cashByDate[date].income += tx.amount_idr || 0;
      } else if (tx.type === 'outflow') {
        cashByDate[date].expense += tx.amount_idr || 0;
      }
    });

    // Get unique dates from transactions
    const uniqueDates = Array.from(new Set(dates.map(d => d.substring(0, 10)))).sort();
    
    // Also add every day in between
    const dateSet = new Set(uniqueDates);
    for (let d = new Date(earliestDate); d <= latestDate; d.setDate(d.getDate() + 1)) {
      dateSet.add(d.toISOString().substring(0, 10));
    }

    const allDates = Array.from(dateSet).sort();
    console.log(`📝 Creating snapshots for ${allDates.length} days`);

    // Get existing snapshots to avoid duplicates
    const { data: existing } = await supabase.from('portfolio_snapshot').select('date');
    const existingSet = new Set((existing || []).map(s => s.date));

    // Build snapshots with historical cash tracking
    const snapshots = [];
    let totalCashFromStart = 0;

    for (const dateStr of allDates) {
      if (existingSet.has(dateStr)) {
        console.log(`⏭️  Skipping ${dateStr}`);
        continue;
      }

      // Accumulate cash from transactions up to this date
      if (cashByDate[dateStr]) {
        totalCashFromStart += cashByDate[dateStr].income - cashByDate[dateStr].expense;
      }

      // Estimate cash as: current_cash - (accumulated after this date)
      let estimated_cash = current_cash - (
        allTxs
          .filter(t => t.date > dateStr)
          .reduce((sum, t) => {
            if (t.type === 'inflow') return sum + (t.amount_idr || 0);
            if (t.type === 'outflow') return sum - (t.amount_idr || 0);
            return sum;
          }, 0)
      );

      // Clamp to reasonable range
      estimated_cash = Math.max(0, estimated_cash);

      const total_value = current_investment + estimated_cash;

      snapshots.push({
        date: dateStr,
        total_value,
        total_invested: current_invested,
        investment_value: current_investment,
        cash_value: estimated_cash,
        gains: current_gains,
        losses: current_losses,
        created_at: new Date().toISOString(),
      });

      if (snapshots.length % 10 === 0) {
        console.log(`  ${dateStr}: Cash ≈ Rp ${Math.round(estimated_cash).toLocaleString()}, Total ≈ Rp ${Math.round(total_value).toLocaleString()}`);
      }
    }

    if (snapshots.length === 0) {
      return res.status(200).json({
        message: 'All snapshots already exist',
        count: 0
      });
    }

    console.log(`✅ Inserting ${snapshots.length} snapshots...`);

    // Batch insert
    const { data: created, error: insertError } = await supabase
      .from('portfolio_snapshot')
      .insert(snapshots)
      .select();

    if (insertError) {
      console.error('Insert error:', insertError);
      throw insertError;
    }

    console.log(`✅ Successfully created ${(created || []).length} wealth snapshots`);

    return res.status(201).json({
      message: 'Wealth history backfilled successfully',
      created: (created || []).length,
      dateRange: {
        start: allDates[0],
        end: allDates[allDates.length - 1],
        totalDays: allDates.length
      }
    });

  } catch (error) {
    console.error('Backfill error:', error);
    return res.status(500).json({
      error: error.message,
      details: error.toString()
    });
  }
}
