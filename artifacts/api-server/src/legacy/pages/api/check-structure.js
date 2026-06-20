// pages/api/check-structure.js — Check database table structure
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const checks = {};

    // Check accounts structure
    try {
      const { data } = await supabase.from('accounts').select('*').limit(1);
      if (data && data.length > 0) {
        checks.accounts = {
          columns: Object.keys(data[0]),
          sample: data[0]
        };
      }
    } catch (e) {
      checks.accounts = { error: e.message };
    }

    // Check portfolio structure
    try {
      const { data } = await supabase.from('portfolio').select('*').limit(1);
      if (data && data.length > 0) {
        checks.portfolio = {
          columns: Object.keys(data[0]),
          sample: data[0]
        };
      }
    } catch (e) {
      checks.portfolio = { error: e.message };
    }

    // Check transactions structure
    try {
      const { data } = await supabase.from('transactions').select('*').limit(1);
      if (data && data.length > 0) {
        checks.transactions = {
          columns: Object.keys(data[0]),
          sample: data[0]
        };
      }
    } catch (e) {
      checks.transactions = { error: e.message };
    }

    // Check portfolio_snapshot structure
    try {
      const { data } = await supabase.from('portfolio_snapshot').select('*').limit(1);
      checks.portfolio_snapshot = {
        exists: true,
        hasSamples: data && data.length > 0,
        count: data?.length || 0,
        columns: data && data.length > 0 ? Object.keys(data[0]) : []
      };
    } catch (e) {
      checks.portfolio_snapshot = { error: e.message };
    }

    return res.status(200).json(checks);

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
