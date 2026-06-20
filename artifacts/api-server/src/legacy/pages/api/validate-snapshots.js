import { withAuth } from '../../lib/authMiddleware';

async function handler(req, res) {
  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  try {
    // Get all snapshots for the current user (RLS handles it)
    const { data: snapshots, error } = await db
      .from('portfolio_snapshot')
      .select('*')
      .order('date', { ascending: true });

    if (error) throw error;

    if (!snapshots || snapshots.length === 0) {
      return res.status(200).json({
        message: 'No snapshots found',
        count: 0
      });
    }

    // Validate formula for each snapshot
    const validation = snapshots.map(s => {
      const calculated = (s.investment_value || 0) + (s.cash_value || 0);
      const diff = Math.abs((s.total_value || 0) - calculated);
      const isValid = diff < 2; // Allow small IDR rounding error

      return {
        date: s.date,
        total_value: s.total_value,
        investment_value: s.investment_value,
        cash_value: s.cash_value,
        calculated_total: calculated,
        diff,
        valid: isValid,
        formula: `${(s.investment_value || 0).toLocaleString()} + ${(s.cash_value || 0).toLocaleString()} = ${calculated.toLocaleString()}`
      };
    });

    const allValid = validation.every(v => v.valid);
    const summary = {
      total_snapshots: snapshots.length,
      all_valid: allValid,
      formula: 'total_value = investment_value + cash_value',
      first: validation[0],
      last: validation[validation.length - 1],
      invalid_samples: validation.filter(v => !v.valid).slice(0, 3)
    };

    console.log(`📊 Snapshot validation: ${allValid ? '✅ ALL VALID' : '❌ ERRORS FOUND'}`);
    
    return res.status(200).json(summary);

  } catch (error) {
    console.error('Validation error:', error);
    return res.status(500).json({ error: error.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['GET'] });
