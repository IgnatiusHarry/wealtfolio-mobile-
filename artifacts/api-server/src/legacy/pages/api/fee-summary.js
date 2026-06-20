import { withAuth } from '../../lib/authMiddleware';
import { getDummyFeeSummary } from '../../lib/dummyData';

async function handler(req, res) {
  if (req.isDemo) {
    return res.json(getDummyFeeSummary(req.query.months || 6));
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { months = '6' } = req.query;

  try {
    // Get all transactions. RLS handles user scoping.
    const { data: tx, error } = await db.from('transactions').select('*').limit(2000);
    if (error) return res.status(500).json({ error: error.message });

    // Filter fee transactions
    const feeTx = (tx || []).filter(t => {
      const type = (t.type || '').toLowerCase();
      const cat = (t.category || '').toLowerCase();
      return type === 'fee' || type === 'expense' || cat.includes('fee') || cat.includes('commission') || cat.includes('brokerage');
    });

    // Aggregate by category
    const byCategory = {};
    feeTx.forEach(t => {
      const cat = t.category || 'Other Fees';
      if (!byCategory[cat]) byCategory[cat] = { category: cat, total: 0, count: 0 };
      byCategory[cat].total += t.amount_idr || t.amount || 0;
      byCategory[cat].count++;
    });

    // Aggregate by month
    const byMonth = {};
    feeTx.forEach(t => {
      const m = t.date ? t.date.substring(0, 7) : null;
      if (!m) return;
      if (!byMonth[m]) byMonth[m] = { month: m, total: 0, count: 0 };
      byMonth[m].total += t.amount_idr || t.amount || 0;
      byMonth[m].count++;
    });

    // Monthly trend (last N months)
    const trend = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).slice(-parseInt(months));

    // Summary stats
    const totalFees = feeTx.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
    const monthlyAvg = trend.length > 0 ? trend.reduce((s, m) => s + m.total, 0) / trend.length : 0;

    // Fee ratio (total fees / total transactions value)
    const totalValue = (tx || []).reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
    const feeRatio = totalValue > 0 ? (totalFees / totalValue * 100) : 0;

    return res.json({
      summary: { totalFees, feeRatio: feeRatio.toFixed(3), monthlyAvg: Math.round(monthlyAvg), transactionCount: feeTx.length },
      byCategory: Object.values(byCategory).sort((a, b) => b.total - a.total),
      trend,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });
