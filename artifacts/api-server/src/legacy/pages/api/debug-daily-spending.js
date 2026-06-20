// pages/api/debug-daily-spending.js — Debug Daily Spending calculation
import { createClient } from '@supabase/supabase-js';

function getPeriodDates(period) {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const starts = {
    '1W':  new Date(now.getTime() - 7 * 864e5),
    '1M':  new Date(y, m - 1, d),
    '3M':  new Date(y, m - 3, d),
    '6M':  new Date(y, m - 6, d),
    'YTD': new Date(y, 0, 1),
    '1Y':  new Date(y - 1, m, d),
    'ALL': new Date('2000-01-01'),
  };
  const start = starts[period] || starts['ALL'];
  return { 
    startDate: start.toISOString().split('T')[0], 
    endDate: today,
    daysInRange: Math.ceil((now - start) / (1000 * 60 * 60 * 24))
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // Simulate 1M filter (default)
    const filterDates = getPeriodDates('1M');
    
    console.log(`📅 Filter dates for 1M: ${filterDates.startDate} to ${filterDates.endDate}`);

    // Fetch transactions
    const { data: transactions, error } = await supabase
      .from('transactions')
      .select('*')
      .limit(500)
      .order('date', { ascending: true });

    if (error) throw error;

    console.log(`📝 Total transactions fetched: ${transactions?.length || 0}`);

    // Filter like InsightsPage does
    const expenses = (transactions || []).filter(t =>
      (t.type || '').toLowerCase() === 'outflow' &&
      (t.category || '').toUpperCase() !== 'TRANSFER' &&
      (t.type || '').toLowerCase() !== 'transfer' &&
      (t.date && t.date >= filterDates.startDate && t.date <= filterDates.endDate)
    );

    console.log(`💰 Filtered expenses: ${expenses.length}`);

    // Build daily data
    const dailyData = {};
    const spendStart = new Date(filterDates.startDate);
    const spendEnd = new Date(filterDates.endDate);
    
    let dayCount = 0;
    for (let d = new Date(spendStart); d <= spendEnd; ) {
      const key = d.toISOString().substring(0, 10);
      dailyData[key] = { date: key, amount: 0, transactions: [] };
      d.setDate(d.getDate() + 1);
      dayCount++;
    }

    console.log(`📅 Created ${dayCount} day slots`);

    // Populate daily data
    expenses.forEach(t => {
      if (!t.date) return;
      const key = t.date.substring(0, 10);
      if (dailyData[key]) {
        dailyData[key].amount += t.amount_idr || t.amount || 0;
        dailyData[key].transactions.push({
          date: t.date,
          category: t.category,
          amount_idr: t.amount_idr
        });
      }
    });

    const dailyArr = Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));
    const daysWithData = dailyArr.filter(d => d.transactions.length > 0);
    const totalExpense = daysWithData.reduce((s, d) => s + d.amount, 0);

    console.log(`✅ Days with transactions: ${daysWithData.length}`);
    console.log(`💵 Total expense: Rp ${totalExpense.toLocaleString()}`);

    return res.status(200).json({
      filterDates,
      summary: {
        total_transactions_fetched: transactions?.length || 0,
        filtered_expenses: expenses.length,
        days_in_range: dayCount,
        days_with_data: daysWithData.length,
        total_expense: totalExpense
      },
      sample_days: dailyArr.slice(0, 3).map(d => ({
        date: d.date,
        amount: d.amount,
        tx_count: d.transactions.length
      })),
      days_with_spending: daysWithData.map(d => ({
        date: d.date,
        amount: d.amount,
        tx_count: d.transactions.length,
        categories: [...new Set(d.transactions.map(t => t.category))]
      }))
    });

  } catch (error) {
    console.error('Debug error:', error);
    return res.status(500).json({ error: error.message });
  }
}
