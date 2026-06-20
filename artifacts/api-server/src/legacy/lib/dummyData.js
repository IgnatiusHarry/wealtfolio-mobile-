// lib/dummyData.js — Realistic demo data for UI visualization
// Used as fallback when API returns empty results (no Supabase connection)

export const DUMMY_ACCOUNTS = [
  { id: 'acc-1', name: 'BCA Savings',      currency: 'IDR', balance: 125000000, balance_idr: 125000000, type: 'savings'   },
  { id: 'acc-2', name: 'Mandiri Checking', currency: 'IDR', balance: 45000000,  balance_idr: 45000000,  type: 'checking'  },
  { id: 'acc-3', name: 'HSBC USD',         currency: 'USD', balance: 12500,     balance_idr: 202500000, type: 'savings'   },
  { id: 'acc-4', name: 'DBS Singapore',    currency: 'SGD', balance: 8200,      balance_idr: 99220000,  type: 'savings'   },
  { id: 'acc-5', name: 'Emergency Fund',   currency: 'IDR', balance: 75000000,  balance_idr: 75000000,  type: 'savings'   },
];

export const DUMMY_ASSETS = [
  { id: 'ast-1',  symbol: 'BBCA.JK', asset_name: 'Bank Central Asia',    asset_type: 'ID Stocks',   currency: 'IDR' },
  { id: 'ast-2',  symbol: 'BBRI.JK', asset_name: 'Bank Rakyat Indonesia', asset_type: 'ID Stocks',  currency: 'IDR' },
  { id: 'ast-3',  symbol: 'TLKM.JK', asset_name: 'Telkom Indonesia',     asset_type: 'ID Stocks',   currency: 'IDR' },
  { id: 'ast-4',  symbol: 'AAPL',    asset_name: 'Apple Inc.',            asset_type: 'US Stocks',   currency: 'USD' },
  { id: 'ast-5',  symbol: 'MSFT',    asset_name: 'Microsoft Corp.',       asset_type: 'US Stocks',   currency: 'USD' },
  { id: 'ast-6',  symbol: 'GOOGL',   asset_name: 'Alphabet Inc.',         asset_type: 'US Stocks',   currency: 'USD' },
  { id: 'ast-7',  symbol: 'BTC',     asset_name: 'Bitcoin',               asset_type: 'Crypto',      currency: 'USD' },
  { id: 'ast-8',  symbol: 'ETH',     asset_name: 'Ethereum',              asset_type: 'Crypto',      currency: 'USD' },
  { id: 'ast-9',  symbol: 'SBN012',  asset_name: 'Savings Bond 012',      asset_type: 'Bonds',       currency: 'IDR' },
  { id: 'ast-10', symbol: 'FR0098',  asset_name: 'Govt Bond FR0098',      asset_type: 'Bonds',       currency: 'IDR' },
  { id: 'ast-11', symbol: 'BNP-AM',  asset_name: 'BNP Paribas Equity',   asset_type: 'Mutual Fund', currency: 'IDR' },
];

export const DUMMY_PORTFOLIO = [
  { asset_id: 'ast-1',  symbol: 'BBCA.JK', asset_name: 'Bank Central Asia',    asset_type: 'ID Stocks',   quantity: 9000,   avg_price: 20000,  current_price: 23900, total_invested_idr: 180000000, current_value_idr: 215000000, unrealized_pnl_idr:  35000000, real_time: true  },
  { asset_id: 'ast-2',  symbol: 'BBRI.JK', asset_name: 'Bank Rakyat Indonesia', asset_type: 'ID Stocks',  quantity: 24000,  avg_price: 5000,   current_price: 5917,  total_invested_idr: 120000000, current_value_idr: 142000000, unrealized_pnl_idr:  22000000, real_time: true  },
  { asset_id: 'ast-3',  symbol: 'TLKM.JK', asset_name: 'Telkom Indonesia',     asset_type: 'ID Stocks',   quantity: 21250,  avg_price: 4000,   current_price: 3671,  total_invested_idr:  85000000, current_value_idr:  78000000, unrealized_pnl_idr:  -7000000, real_time: true  },
  { asset_id: 'ast-4',  symbol: 'AAPL',    asset_name: 'Apple Inc.',            asset_type: 'US Stocks',   quantity: 95,     avg_price: 2635000,current_price: 3284000,total_invested_idr: 250000000, current_value_idr: 312000000, unrealized_pnl_idr:  62000000, real_time: true  },
  { asset_id: 'ast-5',  symbol: 'MSFT',    asset_name: 'Microsoft Corp.',       asset_type: 'US Stocks',   quantity: 50,     avg_price: 3900000,current_price: 4900000,total_invested_idr: 195000000, current_value_idr: 245000000, unrealized_pnl_idr:  50000000, real_time: true  },
  { asset_id: 'ast-6',  symbol: 'GOOGL',   asset_name: 'Alphabet Inc.',         asset_type: 'US Stocks',   quantity: 60,     avg_price: 2500000,current_price: 2967000,total_invested_idr: 150000000, current_value_idr: 178000000, unrealized_pnl_idr:  28000000, real_time: false },
  { asset_id: 'ast-7',  symbol: 'BTC',     asset_name: 'Bitcoin',               asset_type: 'Crypto',      quantity: 0.62,   avg_price: 161000000,current_price:270968000,total_invested_idr:100000000,current_value_idr: 168000000, unrealized_pnl_idr:  68000000, real_time: true  },
  { asset_id: 'ast-8',  symbol: 'ETH',     asset_name: 'Ethereum',              asset_type: 'Crypto',      quantity: 16,     avg_price: 3750000,current_price:3250000, total_invested_idr:  60000000, current_value_idr:  52000000, unrealized_pnl_idr:  -8000000, real_time: true  },
  { asset_id: 'ast-9',  symbol: 'SBN012',  asset_name: 'Savings Bond 012',      asset_type: 'Bonds',       quantity: 200,    avg_price: 1000000,current_price:1040000, total_invested_idr: 200000000, current_value_idr: 208000000, unrealized_pnl_idr:   8000000, real_time: false },
  { asset_id: 'ast-10', symbol: 'FR0098',  asset_name: 'Govt Bond FR0098',      asset_type: 'Bonds',       quantity: 150,    avg_price: 1000000,current_price:1040000, total_invested_idr: 150000000, current_value_idr: 156000000, unrealized_pnl_idr:   6000000, real_time: false },
  { asset_id: 'ast-11', symbol: 'BNP-AM',  asset_name: 'BNP Paribas Equity',   asset_type: 'Mutual Fund', quantity: 8000,   avg_price: 10000,  current_price: 11500, total_invested_idr:  80000000, current_value_idr:  92000000, unrealized_pnl_idr:  12000000, real_time: false },
];

// Transactions — 6 months of realistic data
export const DUMMY_TRANSACTIONS = [
  // April 2026
  { id: 'tx-1',  date: '2026-04-08', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary — April',      amount: 22000000, currency: 'IDR', amount_idr: 22000000 },
  { id: 'tx-2',  date: '2026-04-07', type: 'OUTFLOW', category: 'Food',      description: 'Grocery shopping',            amount: 850000,   currency: 'IDR', amount_idr: 850000   },
  { id: 'tx-3',  date: '2026-04-06', type: 'OUTFLOW', category: 'Transport', description: 'Monthly Gojek top-up',        amount: 500000,   currency: 'IDR', amount_idr: 500000   },
  { id: 'tx-4',  date: '2026-04-05', type: 'INFLOW',  category: 'Freelance', description: 'Design project payment',      amount: 6500000,  currency: 'IDR', amount_idr: 6500000  },
  { id: 'tx-5',  date: '2026-04-04', type: 'OUTFLOW', category: 'Utilities', description: 'Electricity & water bill',    amount: 750000,   currency: 'IDR', amount_idr: 750000   },
  { id: 'tx-6',  date: '2026-04-03', type: 'INFLOW',  category: 'Dividend',  description: 'BBCA dividend payout',        amount: 1800000,  currency: 'IDR', amount_idr: 1800000  },
  { id: 'tx-7',  date: '2026-04-02', type: 'OUTFLOW', category: 'Dining',    description: 'Team lunch',                  amount: 480000,   currency: 'IDR', amount_idr: 480000   },
  { id: 'tx-8',  date: '2026-04-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
  // March 2026
  { id: 'tx-9',  date: '2026-03-31', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary — March',      amount: 22000000, currency: 'IDR', amount_idr: 22000000 },
  { id: 'tx-10', date: '2026-03-28', type: 'OUTFLOW', category: 'Rent',      description: 'Monthly apartment rent',      amount: 4500000,  currency: 'IDR', amount_idr: 4500000  },
  { id: 'tx-11', date: '2026-03-25', type: 'OUTFLOW', category: 'Food',      description: 'Grocery + household items',   amount: 1200000,  currency: 'IDR', amount_idr: 1200000  },
  { id: 'tx-12', date: '2026-03-22', type: 'INFLOW',  category: 'Dividend',  description: 'BBRI dividend payout',        amount: 960000,   currency: 'IDR', amount_idr: 960000   },
  { id: 'tx-13', date: '2026-03-20', type: 'OUTFLOW', category: 'Lifestyle', description: 'Netflix + Spotify sub',       amount: 240000,   currency: 'IDR', amount_idr: 240000   },
  { id: 'tx-14', date: '2026-03-18', type: 'OUTFLOW', category: 'Health',    description: 'Gym membership renewal',      amount: 500000,   currency: 'IDR', amount_idr: 500000   },
  { id: 'tx-15', date: '2026-03-15', type: 'INFLOW',  category: 'Freelance', description: 'Website project payment',     amount: 8000000,  currency: 'IDR', amount_idr: 8000000  },
  { id: 'tx-16', date: '2026-03-10', type: 'FEE',     category: 'Commission','description': 'Stock commission fees',      amount: 89000,    currency: 'IDR', amount_idr: 89000    },
  { id: 'tx-17', date: '2026-03-05', type: 'OUTFLOW', category: 'Shopping',  description: 'Tokopedia — electronics',     amount: 2100000,  currency: 'IDR', amount_idr: 2100000  },
  { id: 'tx-18', date: '2026-03-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
  // February 2026
  { id: 'tx-19', date: '2026-02-28', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary — February',   amount: 22000000, currency: 'IDR', amount_idr: 22000000 },
  { id: 'tx-20', date: '2026-02-25', type: 'OUTFLOW', category: 'Rent',      description: 'Monthly apartment rent',      amount: 4500000,  currency: 'IDR', amount_idr: 4500000  },
  { id: 'tx-21', date: '2026-02-20', type: 'OUTFLOW', category: 'Education', description: 'Udemy course purchase',       amount: 350000,   currency: 'IDR', amount_idr: 350000   },
  { id: 'tx-22', date: '2026-02-15', type: 'INFLOW',  category: 'Dividend',  description: 'SBN012 bond coupon',          amount: 2400000,  currency: 'IDR', amount_idr: 2400000  },
  { id: 'tx-23', date: '2026-02-12', type: 'OUTFLOW', category: 'Food',      description: 'Valentine dinner',            amount: 850000,   currency: 'IDR', amount_idr: 850000   },
  { id: 'tx-24', date: '2026-02-08', type: 'INFLOW',  category: 'Interest',  description: 'BCA savings interest',        amount: 312500,   currency: 'IDR', amount_idr: 312500   },
  { id: 'tx-25', date: '2026-02-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
  // January 2026
  { id: 'tx-26', date: '2026-01-31', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary — January',    amount: 22000000, currency: 'IDR', amount_idr: 22000000 },
  { id: 'tx-27', date: '2026-01-25', type: 'OUTFLOW', category: 'Rent',      description: 'Monthly apartment rent',      amount: 4500000,  currency: 'IDR', amount_idr: 4500000  },
  { id: 'tx-28', date: '2026-01-20', type: 'OUTFLOW', category: 'Shopping',  description: 'New year essentials',         amount: 1500000,  currency: 'IDR', amount_idr: 1500000  },
  { id: 'tx-29', date: '2026-01-15', type: 'INFLOW',  category: 'Freelance', description: 'Branding project payment',    amount: 4500000,  currency: 'IDR', amount_idr: 4500000  },
  { id: 'tx-30', date: '2026-01-10', type: 'FEE',     category: 'Commission','description': 'Stock commission fees',      amount: 74000,    currency: 'IDR', amount_idr: 74000    },
  { id: 'tx-31', date: '2026-01-05', type: 'OUTFLOW', category: 'Utilities', description: 'Internet & phone bills',      amount: 620000,   currency: 'IDR', amount_idr: 620000   },
  { id: 'tx-32', date: '2026-01-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
  // December 2025
  { id: 'tx-33', date: '2025-12-31', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary + bonus',      amount: 35000000, currency: 'IDR', amount_idr: 35000000 },
  { id: 'tx-34', date: '2025-12-25', type: 'OUTFLOW', category: 'Gifts',     description: 'Christmas gifts',             amount: 2500000,  currency: 'IDR', amount_idr: 2500000  },
  { id: 'tx-35', date: '2025-12-20', type: 'OUTFLOW', category: 'Food',      description: 'Holiday dining',              amount: 1800000,  currency: 'IDR', amount_idr: 1800000  },
  { id: 'tx-36', date: '2025-12-15', type: 'INFLOW',  category: 'Dividend',  description: 'AAPL dividend (USD)',          amount: 1215000,  currency: 'IDR', amount_idr: 1215000  },
  { id: 'tx-37', date: '2025-12-10', type: 'FEE',     category: 'FX Fees',   description: 'USD currency conversion',     amount: 162000,   currency: 'IDR', amount_idr: 162000   },
  { id: 'tx-38', date: '2025-12-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
  // November 2025
  { id: 'tx-39', date: '2025-11-30', type: 'INFLOW',  category: 'Salary',    description: 'Monthly salary — November',   amount: 22000000, currency: 'IDR', amount_idr: 22000000 },
  { id: 'tx-40', date: '2025-11-25', type: 'OUTFLOW', category: 'Rent',      description: 'Monthly apartment rent',      amount: 4500000,  currency: 'IDR', amount_idr: 4500000  },
  { id: 'tx-41', date: '2025-11-20', type: 'INFLOW',  category: 'Interest',  description: 'DBS savings interest',        amount: 826000,   currency: 'IDR', amount_idr: 826000   },
  { id: 'tx-42', date: '2025-11-15', type: 'OUTFLOW', category: 'Transport', description: 'SQ flight to Singapore',      amount: 3200000,  currency: 'IDR', amount_idr: 3200000  },
  { id: 'tx-43', date: '2025-11-10', type: 'OUTFLOW', category: 'Health',    description: 'Annual health check-up',      amount: 1100000,  currency: 'IDR', amount_idr: 1100000  },
  { id: 'tx-44', date: '2025-11-01', type: 'FEE',     category: 'Brokerage', description: 'Monthly brokerage fee',       amount: 125000,   currency: 'IDR', amount_idr: 125000   },
];

export const DUMMY_FX_RATES = {
  IDR: 1,
  USD: 16200,
  SGD: 12100,
  NTD: 528,
  HKD: 2080,
  EUR: 17500,
  JPY: 108,
  GBP: 20400,
};

// Helper: check if we should use dummy data (no real data came back)
export function shouldUseDummy(realData) {
  return !realData || (Array.isArray(realData) && realData.length === 0);
}

// ─── Demo mode (no Supabase configured) ──────────────────────────────────────
// The synthetic user attached to demo sessions so the whole dashboard renders
// with realistic numbers even without a real Supabase project.
export const DEMO_USER = { id: 'demo-user', email: 'demo@wealthfolio', isDemo: true };

const NOW_ISO = new Date().toISOString();

// Per-asset daily move (%) — purely for display sparkle on the demo dashboard.
const DAILY_CHANGE_PCT = {
  'BBCA.JK': 1.2, 'BBRI.JK': -0.6, 'TLKM.JK': 0.4, 'AAPL': 0.9, 'MSFT': 1.5,
  'GOOGL': -0.3, 'BTC': 3.2, 'ETH': -1.8, 'SBN012': 0.1, 'FR0098': 0.05, 'BNP-AM': 0.6,
};

// Portfolio rows enriched with currency + daily change (matches v_portfolio_live shape).
export function getDummyPortfolio() {
  const ccyByAssetId = Object.fromEntries(DUMMY_ASSETS.map(a => [a.id, a.currency]));
  return DUMMY_PORTFOLIO.map(p => ({
    ...p,
    currency: ccyByAssetId[p.asset_id] || 'IDR',
    change_pct: DAILY_CHANGE_PCT[p.symbol] ?? 0,
  }));
}

// Transactions with lowercase type (inflow/outflow/fee) — the shape the UI expects.
export function getDummyTransactions() {
  return DUMMY_TRANSACTIONS.map(t => ({
    ...t,
    type: (t.type || '').toLowerCase(),
  }));
}

// Net-worth snapshot history — deterministic 180-day series ending today, so the
// "Total Net Worth Over Time" + Wealth Growth charts have a realistic curve.
function buildSnapshots() {
  const days = 180;
  const investStart = 1_330_000_000, investEnd = 1_846_000_000;
  const cashStart = 472_000_000, cashEnd = 546_720_000;
  const investedStart = 1_410_000_000, investedEnd = 1_570_000_000;
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const out = [];
  for (let i = 0; i < days; i++) {
    const t = i / (days - 1);
    const wave = Math.sin(i / 9) * 26_000_000 + Math.sin(i / 23) * 44_000_000;
    const investment = Math.round(investStart + (investEnd - investStart) * t + wave * (0.3 + t));
    const cash = Math.round(cashStart + (cashEnd - cashStart) * t + Math.sin(i / 15) * 6_000_000);
    const invested = Math.round(investedStart + (investedEnd - investedStart) * t);
    const d = new Date(end.getTime() - (days - 1 - i) * 86400000);
    const diff = investment - invested;
    out.push({
      id: `snap-${i + 1}`,
      date: d.toISOString().slice(0, 10),
      total_value: investment + cash,
      total_invested: invested,
      investment_value: investment,
      cash_value: cash,
      gains: diff > 0 ? diff : 0,
      losses: diff < 0 ? -diff : 0,
      created_at: d.toISOString(),
    });
  }
  // Pin the final point to exact current totals.
  const last = out[out.length - 1];
  last.investment_value = 1_846_000_000;
  last.cash_value = 546_720_000;
  last.total_value = 2_392_720_000;
  last.total_invested = 1_570_000_000;
  last.gains = Math.max(0, last.investment_value - last.total_invested);
  last.losses = 0;
  return out;
}

export const DUMMY_SNAPSHOTS = buildSnapshots();

export const DUMMY_GOALS = [
  { id: 'goal-1', title: 'Emergency Fund (12 months)', description: '12x monthly expenses parked in liquid savings', target_amount: 240000000, current_amount: 195000000, target_date: '2026-12-31', category: 'safety',     color: '#22c55e', icon: '🛡️', status: 'active' },
  { id: 'goal-2', title: 'Rumah DP',                   description: 'Down payment 20% for first home',             target_amount: 600000000, current_amount: 310000000, target_date: '2027-09-30', category: 'property',   color: '#3b82f6', icon: '🏠', status: 'active' },
  { id: 'goal-3', title: 'Portfolio Rp 3 Miliar',      description: 'Total investment portfolio milestone',        target_amount: 3000000000, current_amount: 1846000000, target_date: '2028-06-30', category: 'investing', color: '#a855f7', icon: '📈', status: 'active' },
  { id: 'goal-4', title: 'Liburan Jepang',             description: 'Family trip to Japan, 2 weeks',               target_amount: 80000000,  current_amount: 80000000,  target_date: '2026-04-01', category: 'lifestyle', color: '#f97316', icon: '✈️', status: 'completed' },
];

export const DUMMY_WATCHLIST = [
  { symbol: 'BBCA.JK', price: 9750,   change: 75,    changePct: 1.2,  currency: 'IDR', volume: 48200000, sentiment: { score: 78, label: 'Bullish',          bullish: 6, bearish: 1 }, headlines: ['BBCA cetak laba bersih rekor kuartalan', 'Analis naikkan target price BBCA', 'Kredit korporasi BCA tumbuh dua digit'] },
  { symbol: 'BULL.JK', price: 161,    change: -3,    changePct: -1.8, currency: 'IDR', volume: 95400000, sentiment: { score: 42, label: 'Slightly Bearish',  bullish: 2, bearish: 3 }, headlines: ['Tarif tanker melemah tekan emiten pelayaran', 'BULL ekspansi armada tahun depan'] },
  { symbol: 'XLE',     price: 92.4,   change: 1.1,   changePct: 1.2,  currency: 'USD', volume: 12500000, sentiment: { score: 65, label: 'Slightly Bullish',  bullish: 4, bearish: 2 }, headlines: ['Energy sector rallies on supply concerns', 'Oil majors raise dividends'] },
  { symbol: 'ICLN',    price: 14.8,   change: -0.2,  changePct: -1.3, currency: 'USD', volume: 8200000,  sentiment: { score: 55, label: 'Neutral',          bullish: 3, bearish: 3 }, headlines: ['Clean energy ETFs steady amid rate uncertainty'] },
  { symbol: 'MEDC.JK', price: 1285,   change: 35,    changePct: 2.8,  currency: 'IDR', volume: 61300000, sentiment: { score: 72, label: 'Bullish',          bullish: 5, bearish: 1 }, headlines: ['Harga minyak naik dongkrak emiten energi', 'MEDC umumkan temuan cadangan baru'] },
  { symbol: 'ELSA.JK', price: 466,    change: 6,     changePct: 1.3,  currency: 'IDR', volume: 33800000, sentiment: { score: 60, label: 'Slightly Bullish',  bullish: 3, bearish: 2 }, headlines: ['ELSA raih kontrak jasa migas baru'] },
];

export function getDummyFeeSummary(months = 6) {
  const tx = getDummyTransactions();
  const feeTx = tx.filter(t => {
    const type = (t.type || '').toLowerCase();
    const cat = (t.category || '').toLowerCase();
    return type === 'fee' || cat.includes('fee') || cat.includes('commission') || cat.includes('brokerage');
  });
  const byCategory = {};
  feeTx.forEach(t => {
    const cat = t.category || 'Other Fees';
    if (!byCategory[cat]) byCategory[cat] = { category: cat, total: 0, count: 0 };
    byCategory[cat].total += t.amount_idr || t.amount || 0;
    byCategory[cat].count++;
  });
  const byMonth = {};
  feeTx.forEach(t => {
    const m = t.date ? t.date.substring(0, 7) : null;
    if (!m) return;
    if (!byMonth[m]) byMonth[m] = { month: m, total: 0, count: 0 };
    byMonth[m].total += t.amount_idr || t.amount || 0;
    byMonth[m].count++;
  });
  const trend = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).slice(-parseInt(months));
  const totalFees = feeTx.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
  const monthlyAvg = trend.length > 0 ? trend.reduce((s, m) => s + m.total, 0) / trend.length : 0;
  const totalValue = tx.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
  const feeRatio = totalValue > 0 ? (totalFees / totalValue * 100) : 0;
  return {
    summary: { totalFees, feeRatio: feeRatio.toFixed(3), monthlyAvg: Math.round(monthlyAvg), transactionCount: feeTx.length },
    byCategory: Object.values(byCategory).sort((a, b) => b.total - a.total),
    trend,
    demo: true,
  };
}

export function getDummyPrices() {
  const port = getDummyPortfolio();
  const prices = {};
  port.forEach(p => {
    prices[p.symbol] = { symbol: p.symbol, price: p.current_price, changePct: p.change_pct, source: 'demo', ts: Date.now() };
  });
  return {
    prices,
    portfolio: port.map(p => ({
      asset_id: p.asset_id, symbol: p.symbol, asset_name: p.asset_name, asset_type: p.asset_type,
      quantity: p.quantity, avg_price: p.avg_price, total_invested_idr: p.total_invested_idr,
      current_price: p.current_price, current_value_idr: p.current_value_idr,
      unrealized_pnl_idr: p.unrealized_pnl_idr, change_pct: p.change_pct,
      price_source: 'demo', real_time: true,
    })),
    fxRates: DUMMY_FX_RATES,
    updated: Date.now(),
    symbols: port.map(p => p.symbol),
    demo: true,
  };
}

export function getDummyFxLive() {
  const rates = { IDR: { rate: 1, ratePer1: 1, changePct: 0, trend: 'flat', source: 'demo' } };
  const moves = { USD: 0.18, SGD: -0.07, NTD: 0.12, HKD: 0.03, EUR: 0.22, JPY: -0.31, GBP: 0.15 };
  for (const [ccy, rate] of Object.entries(DUMMY_FX_RATES)) {
    if (ccy === 'IDR') continue;
    const changePct = moves[ccy] ?? 0;
    rates[ccy] = {
      rate, ratePer1: rate, changePct,
      trend: changePct > 0.05 ? 'up' : changePct < -0.05 ? 'down' : 'flat',
      window: '7d', source: 'demo',
    };
  }
  return { rates, updatedAt: NOW_ISO, cached: false, demo: true };
}

export function getDummyInsight() {
  const content = `### 🏢 EXECUTIVE SUMMARY
**Skor Kesehatan Finansial: 82/100** — Status: **Sehat & Bertumbuh**. Net worth menembus **Rp 2,39 Miliar** dengan alokasi investasi **77%** dan kas **23%**.

### 📊 ALLOCATION & RISK
| Kelas Aset | Nilai (IDR) | Porsi | Catatan |
|---|---|---|---|
| ID Stocks | **Rp 435 Jt** | 18% | Konsentrasi perbankan tinggi |
| US Stocks | **Rp 735 Jt** | 31% | AAPL & MSFT pendorong utama |
| Crypto | **Rp 220 Jt** | 9% | Volatilitas tinggi, BTC dominan |
| Bonds | **Rp 364 Jt** | 15% | Stabilizer portofolio |
| Kas | **Rp 547 Jt** | 23% | Likuiditas kuat |

### 📈 PERFORMANCE AUDIT
- Total unrealized P&L: **+Rp 276 Jt (+17,6%)**.
- Pemenang: **AAPL (+Rp 62 Jt)**, **BTC (+Rp 68 Jt)**.
- Pemberat: **TLKM (-Rp 7 Jt)**, **ETH (-Rp 8 Jt)**.

### 🎯 30-DAY ACTION PLAN
1. **Rebalancing:** Trim sebagian **BTC** (take profit di area psikologis) untuk kunci gain.
2. **Diversifikasi:** Kurangi konsentrasi perbankan (BBCA + BBRI = 19% portofolio).
3. **Cashflow:** Surplus bulanan ~**Rp 12 Jt**, arahkan ke DCA reksa dana indeks.

> Data demo — hubungkan Supabase untuk analisa berbasis data riil Anda.`;
  return { cached: true, content, model: 'gpt-5-mini (demo)', generatedAt: NOW_ISO, demo: true };
}

// Canned AI reply for demo mode (no AI provider configured). Emoji-prefixed
// lines feed the Financial Pulse cards; the markdown table renders as a chart
// in the AI Assistant.
export function getDummyChatReply() {
  return `🔴 RISK ALERT: Konsentrasi perbankan tinggi (BBCA + BBRI). Pertimbangkan diversifikasi. [EXPOSURE: 19%]
🟢 PERFORMA: Portofolio naik +17,6% all-time, dimotori AAPL & BTC. [P&L: +Rp 276 Jt]
💡 IDE: Sisihkan surplus bulanan ~Rp 12 Jt untuk DCA reksa dana indeks. [SURPLUS: Rp 12 Jt]
🟡 MAKRO: Pantau arah suku bunga The Fed terhadap saham US Anda. [WATCH: AAPL/MSFT]

### 📊 Ringkasan Alokasi Aset
| Kelas Aset | Nilai (IDR) | Porsi |
|---|---|---|
| US Stocks | 735000000 | 31 |
| Kas | 547000000 | 23 |
| ID Stocks | 435000000 | 18 |
| Bonds | 364000000 | 15 |
| Crypto | 220000000 | 9 |

> Mode demo — hubungkan Supabase & AI provider untuk analisa berbasis data riil Anda.`;
}

// Generic table → dummy rows (matches /api/dashboard-data + /api/data tables).
export function getDummyTable(table) {
  switch (table) {
    case 'accounts': return DUMMY_ACCOUNTS;
    case 'portfolio':
    case 'v_portfolio_live': return getDummyPortfolio();
    case 'investment_assets': return DUMMY_ASSETS;
    case 'transactions':
    case 'v_transactions_idr': return getDummyTransactions();
    case 'portfolio_snapshot': return DUMMY_SNAPSHOTS;
    case 'fx_rates':
      return Object.entries(DUMMY_FX_RATES).map(([ccy, rate], i) => ({
        id: i + 1, base_currency: ccy, quote_currency: 'IDR', rate, source: 'demo', updated_at: NOW_ISO,
      }));
    default: return [];
  }
}

// Realized trade history (FIFO-matched) for the Trading Center in demo mode.
export function getDummyTradeMatches() {
  const matches = [
    { symbol: 'AAPL',    assetName: 'Apple Inc.',             qty: 20,   buyDate: '2025-11-12', sellDate: '2026-02-18', buyPrice: 2480000,   sellPrice: 3120000,   buyAmount: 49600000, sellAmount: 62400000, pnl: 12800000, pnlPct: 25.81, holdingDays: 98,  broker: 'IBKR' },
    { symbol: 'BTC',     assetName: 'Bitcoin',                qty: 0.15, buyDate: '2025-09-20', sellDate: '2026-01-10', buyPrice: 158000000, sellPrice: 245000000, buyAmount: 23700000, sellAmount: 36750000, pnl: 13050000, pnlPct: 55.06, holdingDays: 112, broker: 'Pintu' },
    { symbol: 'BBRI.JK', assetName: 'Bank Rakyat Indonesia',  qty: 5000, buyDate: '2025-10-05', sellDate: '2025-12-15', buyPrice: 4800,      sellPrice: 5600,      buyAmount: 24000000, sellAmount: 28000000, pnl: 4000000,  pnlPct: 16.67, holdingDays: 71,  broker: 'Stockbit' },
    { symbol: 'ETH',     assetName: 'Ethereum',               qty: 4,    buyDate: '2025-12-01', sellDate: '2026-03-02', buyPrice: 3900000,   sellPrice: 3300000,   buyAmount: 15600000, sellAmount: 13200000, pnl: -2400000, pnlPct: -15.38, holdingDays: 91, broker: 'Pintu' },
    { symbol: 'TLKM.JK', assetName: 'Telkom Indonesia',       qty: 8000, buyDate: '2025-08-18', sellDate: '2025-11-22', buyPrice: 3900,      sellPrice: 3650,      buyAmount: 31200000, sellAmount: 29200000, pnl: -2000000, pnlPct: -6.41, holdingDays: 96, broker: 'Stockbit' },
    { symbol: 'GOOGL',   assetName: 'Alphabet Inc.',          qty: 15,   buyDate: '2025-11-28', sellDate: '2026-04-05', buyPrice: 2450000,   sellPrice: 2960000,   buyAmount: 36750000, sellAmount: 44400000, pnl: 7650000,  pnlPct: 20.82, holdingDays: 128, broker: 'IBKR' },
  ];
  const wins = matches.filter(m => m.pnl > 0).length;
  const losses = matches.filter(m => m.pnl < 0).length;
  const totalRealized = matches.reduce((s, m) => s + m.pnl, 0);
  const winRate = matches.length ? (wins / matches.length * 100) : 0;
  const bySymbol = {};
  matches.forEach(m => {
    if (!bySymbol[m.symbol]) bySymbol[m.symbol] = { symbol: m.symbol, totalPnl: 0, winCount: 0, lossCount: 0, totalQty: 0 };
    bySymbol[m.symbol].totalPnl += m.pnl;
    bySymbol[m.symbol].totalQty += m.qty;
    if (m.pnl > 0) bySymbol[m.symbol].winCount++; else if (m.pnl < 0) bySymbol[m.symbol].lossCount++;
  });
  return {
    matches: matches.sort((a, b) => new Date(b.sellDate) - new Date(a.sellDate)),
    stats: {
      total: matches.length, wins, losses,
      winRate: parseFloat(winRate.toFixed(1)),
      totalRealized,
      bySymbol: Object.values(bySymbol).sort((a, b) => b.totalPnl - a.totalPnl),
    },
    unmatched: [],
    demo: true,
  };
}
