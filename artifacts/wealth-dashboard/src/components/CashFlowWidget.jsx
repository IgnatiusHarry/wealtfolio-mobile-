// components/CashFlowWidget.js
// Dashboard widget: Waterfall chart (Income vs Expenses) + Top Spending categories
// Data fetched directly from Supabase — transactions table
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from '@/lib/next-shim/router';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine, Legend,
} from 'recharts';
import { X } from 'lucide-react';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';
import supabase from '../lib/supabaseClient';

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmtIDR = (v) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e9)  return s + 'Rp' + (a / 1e9).toFixed(1) + 'M';
  if (a >= 1e6)  return s + 'Rp' + (a / 1e6).toFixed(1) + 'jt';
  if (a >= 1e3)  return s + 'Rp' + (a / 1e3).toFixed(0) + 'rb';
  return s + 'Rp' + Math.round(a).toLocaleString('id-ID');
};



// ─── Top Spending Category Colors ─────────────────────────────────────────────
const SPEND_COLORS = [
  '#f43f5e', '#f97316', '#f59e0b', '#8b5cf6',
  '#06b6d4', '#ec4899', '#6366f1', '#10b981',
];

// ─── Category Icons ───────────────────────────────────────────────────────────
const CATEGORY_ICONS = {
  makanan: '🍽️', food: '🍽️', makan: '🍽️', groceries: '🛒',
  transport: '🚗', transportasi: '🚗', bensin: '⛽',
  belanja: '🛍️', shopping: '🛍️', clothes: '👕',
  entertainment: '🎬', hiburan: '🎬',
  health: '🏥', kesehatan: '🏥', medis: '💊',
  utilities: '💡', listrik: '💡', air: '💧',
  rent: '🏠', sewa: '🏠', kos: '🏠',
  education: '📚', pendidikan: '📚',
  subscription: '📱', langganan: '📱',
  travel: '✈️', liburan: '✈️',
};

const getCategoryIcon = (cat) => {
  const lower = (cat || '').toLowerCase();
  for (const [key, icon] of Object.entries(CATEGORY_ICONS)) {
    if (lower.includes(key)) return icon;
  }
  return '💸';
};

// ─── Classify transaction as income or expense ─────────────────────────────────
const classifyTx = (tx) => {
  const type     = (tx.type || '').toLowerCase();
  const category = (tx.category || '').toUpperCase();

  // Unified exclusion list (transfers and investments are not consumption)
  const isExcluded = 
    tx.transfer_id || 
    ['TRANSFER', 'CURRENCY EXCHANGE', 'MUTASI', 'INVESTMENT'].includes(category) || 
    type === 'transfer';

  if (isExcluded) return 'transfer';

  if (['inflow', 'income'].includes(type)) return 'income';
  if (['outflow', 'expense'].includes(type)) return 'expense';

  // Fallback to type if amount is positive/negative (though usually types are explicit)
  return (Number(tx.amount_idr) || Number(tx.amount) || 0) >= 0 ? 'income' : 'expense';
};

// ─── Build waterfall bar data from transactions (grouped by label) ─────────────
const buildWaterfallBars = (txs, period) => {
  // Group by period bucket (day / week / month)
  const buckets = {};

  txs.forEach(tx => {
    const d = tx.date || '';
    let key;
    if (period === '1D' || period === '1W') {
      key = d; // daily buckets
    } else if (period === '1M' || period === '3M') {
      // weekly buckets: YYYY-W##
      const date = new Date(d + 'T00:00:00');
      const startOfYear = new Date(date.getFullYear(), 0, 1);
      const week = Math.ceil(((date - startOfYear) / 864e5 + startOfYear.getDay() + 1) / 7);
      key = `W${week}`;
    } else {
      // monthly buckets
      key = d.substring(0, 7);
    }
    if (!buckets[key]) buckets[key] = { income: 0, expense: 0, txs: [] };
    const cls = classifyTx(tx);
    if (cls === 'transfer') return; // Ignore transfers for waterfall entirely!
    
    const amt = Math.abs(Number(tx.amount_idr) || Number(tx.amount) || 0);

    if (cls === 'income')  buckets[key].income  += amt;
    else if (cls === 'expense') buckets[key].expense += amt;
    buckets[key].txs.push(tx);
  });

  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, { income, expense, txs }]) => ({
      label: key,
      income,
      expense,
      net: income - expense,
      txs: txs.sort((a,b) => (Number(b.amount_idr) || Number(b.amount) || 0) - (Number(a.amount_idr) || Number(a.amount) || 0)),

    }));
};

// ─── Waterfall Tooltip ─────────────────────────────────────────────────────────
const WaterfallTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload || {};
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-hover)',
      borderRadius: 10, padding: '12px 16px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
      fontSize: 12, minWidth: 180,
    }}>
      <div style={{ fontWeight: 700, color: 'var(--text-muted)', fontSize: 10, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        {label}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 4 }}>
        <span style={{ color: '#10b981', fontWeight: 600 }}>Income</span>
        <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>
          <PrivacyText value={fmtShort(d.income)} />
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 8 }}>
        <span style={{ color: '#f43f5e', fontWeight: 600 }}>Expenses</span>
        <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>
          <PrivacyText value={fmtShort(d.expense)} />
        </span>
      </div>
      <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 6, display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Net</span>
        <span style={{
          fontWeight: 800, fontFamily: 'monospace',
          color: d.net >= 0 ? '#10b981' : '#f43f5e',
        }}>
          <PrivacyText value={(d.net >= 0 ? '+' : '') + fmtShort(d.net)} />
        </span>
      </div>
    </div>
  );
};

// ─── Main Widget ──────────────────────────────────────────────────────────────
export default function CashFlowWidget() {
  const router = useRouter();
  const [txs, setTxs]         = useState([]);
  const [dateRange, setDateRange] = useState({ period: '6M', ...getPeriodDates('6M') });
  const [loading, setLoading] = useState(true);
  const [selectedBucket, setSelectedBucket] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  // ── Fetch transactions from Supabase ────────────────────────────────────────
  const fetchTxs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard-data?table=v_transactions_idr&limit=3000&order=date&asc=true');
      const json = await res.json();
      setTxs(json.data || []);
    } catch (e) {
      console.error('CashFlowWidget fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTxs(); }, [fetchTxs]);

  // ── Filter by period ────────────────────────────────────────────────────────
  const filtered = useMemo(() =>
    txs.filter(tx => tx.date >= dateRange.startDate && tx.date <= dateRange.endDate),
  [txs, dateRange]);

  // ── Aggregate totals ────────────────────────────────────────────────────────
  const { totalIncome, totalExpense, byCategory } = useMemo(() => {
    let totalIncome = 0, totalExpense = 0;
    const byCategory = {};

    filtered.forEach(tx => {
      const cls = classifyTx(tx);
      if (cls === 'transfer') return; // Do not count transfers inside aggregations

      const amt = Math.abs(Number(tx.amount_idr) || Number(tx.amount) || 0);

      if (cls === 'income') {
        totalIncome += amt;
      } else if (cls === 'expense') {
        totalExpense += amt;
        const cat = tx.category || 'Other';
        byCategory[cat] = (byCategory[cat] || 0) + amt;
      }
    });

    return { totalIncome, totalExpense, byCategory };
  }, [filtered]);

  const net = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (net / totalIncome) * 100 : 0;

  // ── Top spending categories ─────────────────────────────────────────────────
  const topCategories = useMemo(() =>
    Object.entries(byCategory)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 6)
      .map(([name, value], i) => ({
        name, value,
        icon: getCategoryIcon(name),
        color: SPEND_COLORS[i % SPEND_COLORS.length],
        pct: totalExpense > 0 ? (value / totalExpense * 100) : 0,
      })),
  [byCategory, totalExpense]);

  // ── Waterfall bar data ──────────────────────────────────────────────────────
  const barData = useMemo(() => buildWaterfallBars(filtered, dateRange.period), [filtered, dateRange]);

  return (
    <div className="widget-split-grid" style={{ marginBottom: 28 }}>

      {/* ════ LEFT: Waterfall Chart ════ */}
      <div className="card" style={{ padding: '24px 24px 20px', position: 'relative' }}>

        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div 
              onClick={() => router.push('/?page=insights')}
              style={{ 
                fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', 
                letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                transition: 'color 0.2s ease', 
              }}
              className="hover-text-primary"
              title="View full cash flow insights"
            >
              Cash Flow <span>→</span>
            </div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Income</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#10b981', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
                  <PrivacyText value={fmtShort(totalIncome)} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Expenses</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#f43f5e', fontFamily: 'monospace', letterSpacing: '-0.02em' }}>
                  <PrivacyText value={fmtShort(totalExpense)} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Net</div>
                <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', fontFamily: 'monospace', color: net >= 0 ? '#10b981' : '#f43f5e' }}>
                  <PrivacyText value={(net >= 0 ? '+' : '') + fmtShort(net)} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Savings Rate</div>
                <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em', color: savingsRate >= 30 ? '#10b981' : savingsRate >= 10 ? '#f59e0b' : '#f43f5e' }}>
                  {savingsRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          {/* Period buttons */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <DateFilter 
              period={dateRange.period} 
              onChange={setDateRange} 
              periods={['1D', '1W', '1M', '3M', '1Y', 'ALL']} 
            />
          </div>
        </div>

        {/* Chart */}
        {loading ? (
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, gap: 10 }}>
            <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
            Loading transactions...
          </div>
        ) : barData.length === 0 ? (
          <div style={{ height: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, gap: 8 }}>
            <div style={{ fontSize: 32 }}>💸</div>
            <div style={{ fontWeight: 600 }}>No transaction data for this period</div>
          </div>
        ) : (
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={3} barCategoryGap="30%" onClick={(state) => {
                if (state && state.activePayload && state.activePayload.length > 0) {
                  setSelectedBucket(state.activePayload[0].payload);
                }
              }} style={{ cursor: 'pointer' }}>
                <CartesianGrid strokeDasharray="0" vertical={false} stroke="var(--border-color)" strokeOpacity={0.7} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'Inter' }}
                  axisLine={false} tickLine={false}
                  interval={barData.length > 12 ? Math.ceil(barData.length / 8) : 0}
                  dy={6}
                />
                <YAxis
                  tickFormatter={fmtShort}
                  tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'Inter' }}
                  axisLine={false} tickLine={false}
                  width={58}
                />
                <ReferenceLine y={0} stroke="var(--border-color)" strokeWidth={1.5} />
                <Tooltip content={<WaterfallTooltip />} cursor={{ fill: 'var(--accent-glow)' }} />
                <Legend
                  wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                  iconType="circle" iconSize={8}
                />
                <Bar dataKey="income"  name="Income"   fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 10, color: 'var(--text-muted)', opacity: 0.6 }}>
            {filtered.length} transactions · {barData.length} buckets · Supabase real-time
            <span style={{ marginLeft: 8, color: 'var(--accent)', cursor: 'pointer', opacity: 0.8 }} title="Click columns on the chart to see details">
              (Click a bar to see details)
            </span>
          </div>
        )}

        {/* Overlay Modal for Drill-down */}
        {selectedBucket && (
          <div style={{
            position: 'absolute', inset: 0, background: 'var(--bg-card)', zIndex: 10,
            borderRadius: 16, display: 'flex', flexDirection: 'column', 
            overflow: 'hidden', animation: 'fade-in 0.2s ease-out'
          }}>
            <div style={{ 
              padding: '16px 24px', borderBottom: '1px solid var(--border-color)', 
              display: 'flex', justifyContent: 'space-between', alignItems: 'center' 
            }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Transactions for {selectedBucket.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  <span style={{ color: '#10b981', fontWeight: 600 }}>Income: <PrivacyText value={fmtShort(selectedBucket.income)}/></span>
                  <span style={{ margin: '0 8px' }}>•</span>
                  <span style={{ color: '#f43f5e', fontWeight: 600 }}>Expenses: <PrivacyText value={fmtShort(selectedBucket.expense)}/></span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedBucket(null)}
                style={{ 
                  background: 'var(--bg-main)', border: 'none', color: 'var(--text-secondary)',
                  width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', 
                  justifyContent: 'center', cursor: 'pointer' 
                }}
              >
                <X size={16} />
              </button>
            </div>
            
            <div style={{ padding: '0px', flex: 1, overflowY: 'auto' }}>
              {selectedBucket.txs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 12 }}>
                  No transaction details found for this period.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {selectedBucket.txs.map((tx, idx) => {
                    const cls = classifyTx(tx);
                    const isForeign = tx.currency && tx.currency !== 'IDR';
                    return (
                      <div key={idx} style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                        padding: '12px 24px', borderBottom: '1px solid var(--border-color)',
                        background: idx % 2 === 0 ? 'transparent' : 'var(--bg-main)'
                      }}>
                        <div style={{ flex: 1, minWidth: 0, paddingRight: 16 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {tx.description || tx.category || 'Transaction'}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, display: 'flex', gap: 8 }}>
                            <span style={{ background: 'var(--border-color)', padding: '2px 6px', borderRadius: 4, color: 'var(--text-secondary)' }}>
                              {tx.category || 'Other'}
                            </span>
                            {tx.account_name && <span>• {tx.account_name}</span>}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ 
                            fontSize: 13, fontWeight: 700, fontFamily: 'monospace',
                            color: cls === 'income' ? '#10b981' : '#f43f5e'
                          }}>
                            {cls === 'income' ? '+' : ''}
                            {isForeign ? `${tx.currency} ${Math.abs(tx.amount).toLocaleString('id-ID')}` : fmtIDR(tx.amount_idr)}
                          </div>
                          {isForeign && (
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500, marginTop: 2 }}>
                              (~{fmtIDR(tx.amount_idr)})
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ════ RIGHT: Top Spending ════ */}
      <div className="card" style={{ padding: '24px 20px 20px', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 16 }}>
          Top Spending
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12, padding: '40px 0' }}>
            Loading...
          </div>
        ) : topCategories.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, padding: '40px 0' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>🎉</div>
            No expenses this period
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflowY: 'auto', paddingRight: 4 }}>
            {topCategories.map((cat, i) => (
              <div 
                key={cat.name + i} 
                onClick={() => setSelectedCategory(cat.name)}
                style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}
                className="hover-card-bg"
              >
                {/* Icon */}
                <div style={{
                  width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                  background: cat.color + '18',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 17,
                }}>
                  {cat.icon}
                </div>

                {/* Name + bar */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {cat.name}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: cat.color, fontFamily: 'monospace', flexShrink: 0, marginLeft: 8 }}>
                      <PrivacyText value={'-' + fmtShort(cat.value)} />
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div style={{ height: 4, borderRadius: 4, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 4,
                      width: `${cat.pct}%`,
                      background: cat.color,
                      transition: 'width 0.5s ease',
                    }} />
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                    {cat.pct.toFixed(1)}% of total expenses
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Total expenses footer */}
        {!loading && totalExpense > 0 && (
          <div style={{
            marginTop: 20, paddingTop: 14,
            borderTop: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>Total Expenses</span>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#f43f5e', fontFamily: 'monospace' }}>
              <PrivacyText value={'-' + fmtShort(totalExpense)} />
            </span>
          </div>
        )}

        {/* Category Drill-down Overlay */}
        {selectedCategory && (
          <div style={{
            position: 'absolute', inset: 0, background: 'var(--bg-card)', zIndex: 10,
            display: 'flex', flexDirection: 'column', 
            overflow: 'hidden', animation: 'fade-in 0.2s ease-out'
          }}>
            <div style={{ 
              padding: '16px 20px', borderBottom: '1px solid var(--border-color)', 
              display: 'flex', justifyContent: 'space-between', alignItems: 'center' 
            }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {selectedCategory} Details
                </div>
                <div style={{ fontSize: 11, color: '#f43f5e', fontWeight: 600, marginTop: 2 }}>
                  Total: <PrivacyText value={fmtShort(byCategory[selectedCategory] || 0)}/>
                </div>
              </div>
              <button 
                onClick={() => setSelectedCategory(null)}
                style={{ 
                  background: 'var(--bg-main)', border: 'none', color: 'var(--text-secondary)',
                  width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', 
                  justifyContent: 'center', cursor: 'pointer' 
                }}
              >
                <X size={14} />
              </button>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {filtered.filter(t => t.category === selectedCategory).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 12 }}>
                  No details found.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {filtered
                    .filter(t => t.category === selectedCategory)
                    .sort((a,b) => b.date.localeCompare(a.date))
                    .map((tx, idx) => {
                      const isForeign = tx.currency && tx.currency !== 'IDR';
                      return (
                        <div key={idx} style={{ 
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                          padding: '12px 20px', borderBottom: '1px solid var(--border-color)',
                          background: idx % 2 === 0 ? 'transparent' : 'var(--bg-main)'
                        }}>
                          <div style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {tx.description || 'Transaction'}
                            </div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                              {tx.date} {tx.account_name && `• ${tx.account_name}`}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ 
                              fontSize: 12, fontWeight: 700, fontFamily: 'monospace',
                              color: '#f43f5e'
                            }}>
                              -{isForeign ? `${tx.currency} ${Math.abs(tx.amount).toLocaleString('id-ID')}` : fmtShort(Math.abs(tx.amount_idr || 0))}
                            </div>
                            {isForeign && (
                              <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 500, marginTop: 1 }}>
                                (~{fmtShort(Math.abs(tx.amount_idr || 0))})
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  }
                </div>
              )}
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
