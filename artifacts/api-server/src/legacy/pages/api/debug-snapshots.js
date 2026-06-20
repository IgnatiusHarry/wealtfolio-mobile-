// pages/api/debug-snapshots.js — Debug endpoint to check snapshot data
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    if (!supabase) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    // Check portfolio_snapshot table
    const { data: snapshots, count: snapsCount, error: snapsError } = await supabase
      .from('portfolio_snapshot')
      .select('*', { count: 'exact' })
      .limit(10);

    // Check transactions
    const { data: txs, count: txCount, error: txError } = await supabase
      .from('transactions')
      .select('date, type, amount_idr', { count: 'exact' })
      .limit(5);

    // Check accounts  
    const { data: accts, error: acctError } = await supabase
      .from('accounts')
      .select('*', { count: 'exact' })
      .limit(1);

    // Check portfolio
    const { data: portfolio, count: portCount, error: portError } = await supabase
      .from('portfolio')
      .select('*', { count: 'exact' });

    return res.status(200).json({
      portfolio_snapshot: {
        total: snapsCount,
        error: snapsError?.message,
        samples: snapshots || []
      },
      transactions: {
        total: txCount,
        error: txError?.message,
        samples: txs || []
      },
      accounts: {
        total: accts?.length || 0,
        error: acctError?.message,
        data: accts || []
      },
      portfolio: {
        total: portCount,
        error: portError?.message,
        samples: portfolio || []
      }
    });

  } catch (error) {
    console.error('Debug error:', error);
    return res.status(500).json({ 
      error: error.message,
      details: error.toString()
    });
  }
}
