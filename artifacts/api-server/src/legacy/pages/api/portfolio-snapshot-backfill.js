// pages/api/portfolio-snapshot-backfill.js — Backfill historical portfolio snapshots
import { createClient } from '@supabase/supabase-js';

const FALLBACK_RATES = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { days = 30 } = req.body || {};

    console.log(`📸 Backfilling snapshots (last ${days} days, single-user app)`);

    // Use service role for admin operations
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    if (!supabase) {
      console.error('❌ Supabase not configured');
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    // Get all transaction dates to determine which days to snapshot
    const { data: transactions, error: txError } = await supabase
      .from('transactions')
      .select('date')
      .order('date', { ascending: true })
      .limit(1000);

    if (txError) {
      console.error('❌ Transactions fetch error:', txError);
      throw txError;
    }
    console.log(`📝 Found ${(transactions || []).length} transactions`);

    // Get unique dates from transactions
    const txDates = new Set();
    if (transactions && transactions.length > 0) {
      transactions.forEach(t => {
        if (t.date) txDates.add(t.date.substring(0, 10));
      });
    }

    // Also add every day in the past N days
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - days);

    for (let d = new Date(startDate); d <= today; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      txDates.add(dateStr);
    }
    console.log(`📅 Total dates to snapshot: ${txDates.size}`);

    // Get portfolio data
    const { data: portfolio } = await supabase
      .from('portfolio')
      .select('*');
    console.log(`📦 Portfolio items: ${(portfolio || []).length}`);

    // Get accounts
    const { data: accounts } = await supabase
      .from('accounts')
      .select('*');
    console.log(`💰 Accounts: ${(accounts || []).length}`);

    // Get FX rates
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
    console.log('💱 FX Rates:', rateMap);

    // Get existing snapshots to avoid duplicates
    const { data: existing } = await supabase
      .from('portfolio_snapshot')
      .select('date');

    const existingDates = new Set((existing || []).map(s => s.date));
    console.log(`✅ Existing snapshots: ${existingDates.size}`);

    // Calculate snapshot for each date
    const snapshots = [];
    const datesToSnapshot = Array.from(txDates).sort();

    for (const dateStr of datesToSnapshot) {
      if (existingDates.has(dateStr)) {
        console.log(`⏭️  Skipping ${dateStr} - already exists`);
        continue;
      }

      // Calculate totals (using current portfolio state for simplicity)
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

      // Calculate cash
      let cash_value = 0;
      if (accounts && accounts.length > 0) {
        accounts.forEach(acc => {
          const rate = rateMap[acc.currency] || 1;
          cash_value += (acc.balance || 0) * rate;
        });
      }

      const total_value = investment_value + cash_value;

      snapshots.push({
        date: dateStr,
        total_value,
        total_invested,
        investment_value,
        cash_value,
        gains,
        losses,
        created_at: new Date().toISOString(),
      });
    }

    if (snapshots.length === 0) {
      console.log('⏭️  No new snapshots to create');
      return res.status(200).json({ 
        message: 'No new snapshots to create',
        created: 0
      });
    }

    console.log(`🚀 Creating ${snapshots.length} portfolio snapshots...`);

    // Batch insert
    const { data: created, error: insertError } = await supabase
      .from('portfolio_snapshot')
      .insert(snapshots)
      .select();

    if (insertError) {
      console.error('❌ Insert error:', insertError);
      throw insertError;
    }

    console.log(`✅ Successfully created ${(created || []).length} snapshots`);
    return res.status(201).json({ 
      message: `Created ${snapshots.length} portfolio snapshots`,
      created: (created || []).length,
      dateRange: {
        start: datesToSnapshot[0],
        end: datesToSnapshot[datesToSnapshot.length - 1]
      }
    });

  } catch (error) {
    console.error('❌ Backfill error:', error);
    return res.status(500).json({ 
      error: error.message || 'Failed to backfill snapshots',
      details: error.toString()
    });
  }
}
