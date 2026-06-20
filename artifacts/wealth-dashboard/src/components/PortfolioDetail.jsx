import { useState, useEffect, useMemo } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import PrivacyText from './PrivacyText';
import { Inbox } from 'lucide-react';
import DateFilter, { getPeriodDates } from './DateFilter';
import { useSettings, formatMoney, FALLBACK_RATES_IDR, isTransferOrExchange } from '../lib/settings';
import PerformancePage from './PerformancePage';

const CURRENCY_SYMBOLS = { IDR: 'Rp', USD: '$', NTD: 'NT$', SGD: 'S$', HKD: 'HK$' };
function formatAmount(amount, currency) {
  const sym = CURRENCY_SYMBOLS[currency] || currency || 'Rp';
  const formatted = ['IDR', 'NTD'].includes(currency)
    ? Math.round(amount).toLocaleString()
    : Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
}

const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#a855f7', '#ef4444', '#f59e0b', '#818cf8', '#22d3ee', '#ec4899', '#f97316'];

function Money({ value }) {
  return <PrivacyText value={`Rp ${Math.round(value).toLocaleString()}`} />;
}

export default function PortfolioDetail() {
  const [activeTab, setActiveTab] = useState('holdings');
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [portfolio, setPortfolio] = useState([]);
  const [assets, setAssets] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('ALL');
  const [filterDates, setFilterDates] = useState(getPeriodDates('ALL'));
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [timeGranularity, setTimeGranularity] = useState('auto'); // 'daily', 'weekly', 'monthly', 'auto'

  const [editingHoldingId, setEditingHoldingId] = useState(null);
  const [holdingDraft, setHoldingDraft] = useState({});
  const [holdingSaving, setHoldingSaving] = useState(false);
  const [holdingError, setHoldingError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/prices').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/dashboard-data?table=investment_assets&limit=500').then(r => r.json()).catch(() => ({ data: [] })),
      fetch('/api/dashboard-data?table=accounts&select=id,name,type,balance,currency&limit=200&t=' + Date.now()).then(r => r.json()).catch(() => ({ data: [] })),
      fetch('/api/snapshots?limit=500&order=date&asc=true').then(r => r.json()).catch(() => ({ data: [] })),
    ]).then(([priceData, a, accts, snaps]) => {
      const portfolioData = priceData?.portfolio || [];
      setPortfolio(portfolioData);
      const assetData = a.data || [];
      setAssets(assetData);
      const accountData = accts.data || [];
      setAccounts(accountData);

      const snapshotData = snaps.data || [];
      setSnapshots(snapshotData);

      // Get FX rates from prices API
      if (priceData?.fxRates) {
        setFxRates({ IDR: 1, ...priceData.fxRates });
      }
    }).catch(err => {
      console.error('PortfolioDetail load error:', err);
    }).finally(() => setLoading(false));
  }, []);

  const assetMap = {};
  (assets || []).forEach(a => { if (a.id) assetMap[String(a.id)] = a; });

  const investmentValue = portfolio.reduce((s, p) => s + (p.current_value_idr || (p.quantity * (p.current_price || p.avg_price)) || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || (p.quantity * p.avg_price) || 0), 0);
  const cashValue = accounts.reduce((sum, acc) => {
    const rate = fxRates[acc.currency] || 1;
    return sum + (acc.balance || 0) * rate;
  }, 0);
  const totalWealthNow = investmentValue + cashValue;
  const totalPnl = investmentValue - totalInvested;
  const totalPnlPct = totalInvested > 0 ? ((investmentValue / totalInvested - 1) * 100) : 0;

  // Build chart data from real portfolio_snapshot rows, filtered by period
  const wealthData = useMemo(() => {
    const { startDate, endDate } = filterDates;

    // Filter snapshots by the selected date range
    const filtered = snapshots.filter(s => s.date && s.date >= startDate && s.date <= endDate);

    if (filtered.length === 0) return [];

    // Auto-detect granularity based on period if set to 'auto'
    let gran = timeGranularity;
    if (gran === 'auto') {
      const daysDiff = Math.floor((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24));
      if (daysDiff <= 14) gran = 'daily';
      else if (daysDiff <= 180) gran = 'weekly';
      else gran = 'monthly';
    }

    // Group by selected granularity
    const grouped = {};
    filtered.forEach(snap => {
      let key;
      if (gran === 'daily') {
        key = snap.date; // YYYY-MM-DD
      } else if (gran === 'weekly') {
        const d = new Date(snap.date);
        const weekStart = new Date(d);
        weekStart.setDate(d.getDate() - d.getDay()); // Start of week (Sunday)
        key = weekStart.toISOString().substring(0, 10);
      } else {
        key = snap.date.substring(0, 7); // YYYY-MM
      }
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(snap);
    });

    // Take latest snapshot from each group
    const chartData = Object.keys(grouped)
      .sort()
      .map(key => {
        const snapsInGroup = grouped[key];
        const snap = snapsInGroup[snapsInGroup.length - 1]; // Latest in group
        const invested = snap.total_invested || 0;
        const investmentVal = snap.investment_value || snap.total_value || 0;
        const cash = snap.cash_value || 0;
        const gains = investmentVal - invested;

        // Format label based on granularity
        let label;
        if (gran === 'daily') {
          const d = new Date(key);
          label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } else if (gran === 'weekly') {
          const d = new Date(key);
          const weekEnd = new Date(d);
          weekEnd.setDate(d.getDate() + 6);
          label = `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        } else {
          label = new Date(key + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        }

        return {
          label,
          'Invested': Math.max(0, invested),
          'Unrealized Gains': gains >= 0 ? gains : 0,
          'Unrealized Loss': gains < 0 ? Math.abs(gains) : 0,
          'Cash': Math.max(0, cash),
          total: (investmentVal || 0) + (cash || 0),
        };
      });

    // Always add current day as live data point if not already present
    const today = new Date().toISOString().substring(0, 10);
    if (gran === 'daily' && !grouped[today]) {
      chartData.push({
        label: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ⭐',
        'Invested': totalInvested,
        'Unrealized Gains': totalPnl >= 0 ? totalPnl : 0,
        'Unrealized Loss': totalPnl < 0 ? Math.abs(totalPnl) : 0,
        'Cash': cashValue,
        total: totalWealthNow,
      });
    }

    return chartData;
  }, [snapshots, filterDates, timeGranularity, totalInvested, totalPnl, cashValue, totalWealthNow]);

  const handleFilterChange = ({ period, startDate, endDate }) => {
    setFilterPeriod(period);
    setFilterDates({ startDate, endDate });
  };

  const allocationByType = useMemo(() => {
    const byType = {};
    // Portfolio assets
    portfolio.forEach((p) => {
      const t = p.asset_type || 'Other';
      const val = p.current_value_idr || (p.quantity * (p.current_price || p.avg_price)) || 0;
      byType[t] = (byType[t] || 0) + val;
    });
    // Add Cash as a type for total wealth perspective (matches Insights)
    if (cashValue > 0) {
      byType['Cash'] = (byType['Cash'] || 0) + cashValue;
    }
    return Object.entries(byType)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [portfolio, cashValue]);

  // Unified Currency Exposure (matches Insights: Cash + Portfolio)
  const currencyExposure = useMemo(() => {
    const byCcy = {};
    // From accounts
    accounts.forEach((a) => {
      const ccy = a.currency || 'IDR';
      if (!byCcy[ccy]) byCcy[ccy] = 0;
      byCcy[ccy] += (a.balance || 0) * (fxRates[ccy] || 1);
    });
    // From holdings
    portfolio.forEach((p) => {
      const asset = assetMap[p.asset_id] || {};
      const ccy = p.currency || asset.currency || 'IDR';
      if (!byCcy[ccy]) byCcy[ccy] = 0;
      byCcy[ccy] += p.current_value_idr || (p.quantity * (p.current_price || p.avg_price)) || 0;
    });

    return Object.entries(byCcy)
      .map(([name, idrValue]) => ({ name, idrValue }))
      .sort((a, b) => b.idrValue - a.idrValue);
  }, [accounts, portfolio, fxRates, assetMap]);

  const totalWealthIDR = currencyExposure.reduce((s, x) => s + x.idrValue, 0);

  // Edit Logic
  const startEdit = (p) => {
    setEditingHoldingId(p.id || p.asset_id);
    setHoldingDraft({
      quantity: p.quantity,
      avg_price: p.avg_price,
      current_price: p.current_price || p.avg_price,
      total_invested_idr: p.total_invested_idr,
      current_value_idr: p.current_value_idr
    });
  };

  const cancelEdit = () => {
    setEditingHoldingId(null);
    setHoldingDraft({});
  };

  const saveEdit = async () => {
    setHoldingSaving(true);
    try {
      const res = await fetch('/api/dashboard-data?table=portfolio', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingHoldingId,
          ...holdingDraft
        })
      });
      if (res.ok) {
        // Refresh local state or just update the row
        setPortfolio(prev => prev.map(p => (p.id || p.asset_id) === editingHoldingId ? { ...p, ...holdingDraft } : p));
        cancelEdit();
      } else {
        setHoldingError('Failed to save changes');
      }
    } catch (e) {
      setHoldingError('Error saving: ' + e.message);
    } finally {
      setHoldingSaving(false);
    }
  };

  const trendStart = wealthData[0]?.total || 0;
  const trendEnd = wealthData[wealthData.length - 1]?.total || totalWealthNow;
  const trendDelta = trendEnd - trendStart;
  const trendPct = trendStart > 0 ? (trendDelta / trendStart) * 100 : 0;

  if (loading) return <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading wealth growth...</div>;

  return (
    <div>
      <div className="card" style={{ marginBottom: 16, border: '1px solid var(--border-hover)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Wealth Performance</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Current trend versus selected date range</div>
          </div>
          <div style={{
            padding: '8px 12px',
            borderRadius: 999,
            border: `1px solid ${trendDelta >= 0 ? '#10b98155' : '#ef444455'}`,
            background: trendDelta >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
            color: trendDelta >= 0 ? '#10b981' : '#ef4444',
            fontSize: 12,
            fontWeight: 700,
          }}>
            Trend {trendDelta >= 0 ? '+' : ''}{trendPct.toFixed(2)}%
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-row" style={{ marginBottom: 16 }}>
        <div className="kpi-card" style={{ borderLeftColor: '#818cf8' }}>
          <div className="kpi-label">Total Wealth</div>
          <div className="kpi-value"><Money value={totalWealthNow} /></div>
          <div className="kpi-sub">Investments + Cash</div>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#06b6d4' }}>
          <div className="kpi-label">Cash</div>
          <div className="kpi-value"><Money value={cashValue} /></div>
          <div className="kpi-sub" style={{ fontSize: 11 }}>{accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} • Total from all accounts</div>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#6366f1' }}>
          <div className="kpi-label">Portfolio Value</div>
          <div className="kpi-value"><Money value={investmentValue} /></div>
          <div className="kpi-sub">{portfolio.length} assets</div>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: totalPnl >= 0 ? '#10b981' : '#ef4444' }}>
          <div className="kpi-label">Unrealized P&L</div>
          <div className="kpi-value" style={{ color: totalPnl >= 0 ? '#10b981' : '#ef4444' }}>
            <Money value={totalPnl} />
          </div>
          <div className="kpi-sub" style={{ color: totalPnlPct >= 0 ? '#10b981' : '#ef4444' }}>
            {totalPnlPct >= 0 ? '+' : ''}{totalPnlPct.toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="tab-nav" style={{ marginBottom: 16 }}>
        {[
          { id: 'holdings', label: 'Holdings' },
          { id: 'allocation', label: 'Allocation' },
          { id: 'performance', label: 'Performance' },
        ].map((t) => (
          <button
            key={t.id}
            className={'tab-item' + (activeTab === t.id ? ' active' : '')}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Wealth Growth Chart */}
      {activeTab === 'allocation' && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>Wealth Growth Trend</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4, borderRadius: 6, border: '1px solid var(--border-color)', padding: 4, background: 'var(--bg-secondary)' }}>
                {['daily', 'weekly', 'monthly', 'auto'].map(g => (
                  <button
                    key={g}
                    onClick={() => setTimeGranularity(g)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 4,
                      border: 'none',
                      fontSize: 11,
                      fontWeight: timeGranularity === g ? 600 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      background: timeGranularity === g ? 'var(--accent-glow)' : 'transparent',
                      color: timeGranularity === g ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                    title={g === 'auto' ? 'Auto-select based on date range' : `View by ${g}`}
                  >
                    {g === 'auto' ? 'Auto' : g.charAt(0).toUpperCase() + g.slice(1)}
                  </button>
                ))}
              </div>
              <DateFilter period={filterPeriod} onChange={handleFilterChange} />
            </div>
          </div>
          <div className="kpi-sub" style={{ marginBottom: 10 }}>
            Date range: {filterDates.startDate} to {filterDates.endDate}
          </div>
          {wealthData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={wealthData} margin={{ top: 8, right: 16, left: 0, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  angle={-40}
                  textAnchor="end"
                  height={70}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 12 }}
                  formatter={(value, name) => [`Rp ${Math.round(value).toLocaleString()}`, name]}
                  labelStyle={{ fontWeight: 700, marginBottom: 4 }}
                  cursor={{ fill: 'rgba(99, 102, 241, 0.06)' }}
                />
                <Legend wrapperStyle={{ paddingTop: 12, fontSize: 11 }} iconType="square" />
                <Bar dataKey="Invested" stackId="w" fill="#6366f1" isAnimationActive radius={[0, 0, 0, 0]} />
                <Bar dataKey="Unrealized Gains" stackId="w" fill="#10b981" isAnimationActive />
                <Bar dataKey="Unrealized Loss" stackId="w" fill="#ef4444" isAnimationActive />
                <Bar dataKey="Cash" stackId="w" fill="#06b6d4" isAnimationActive radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="total" name="Total Equity" stroke="var(--accent)" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
              <Inbox size={32} strokeWidth={1.5} style={{ marginBottom: 12 }} />
              <p style={{ fontWeight: 500 }}>No snapshot data found for this period.</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>Check snapshot backfill or broaden the date filter.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'allocation' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
          <div className="card" style={{ minHeight: 280 }}>
            <div className="section-title" style={{ marginBottom: 10 }}>Allocation by Asset Type (Total Wealth)</div>
            {allocationByType.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>No allocation data available.</div>
            ) : (
              <>
                <div style={{ height: 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={allocationByType} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                        {allocationByType.map((row, idx) => (
                          <Cell key={row.name} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `Rp ${Math.round(v).toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  {allocationByType.slice(0, 6).map((row, idx) => {
                    const pct = totalWealthNow > 0 ? (row.value / totalWealthNow) * 100 : 0;
                    return (
                      <div key={row.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ color: COLORS[idx % COLORS.length] }}>●</span>
                          <span>{row.name}</span>
                        </div>
                        <div style={{ fontWeight: 700 }}>{pct.toFixed(1)}%</div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="card" style={{ minHeight: 280 }}>
            <div className="section-title" style={{ marginBottom: 10 }}>Currency Exposure (Total Wealth)</div>
            {currencyExposure.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>No currency data available.</div>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {currencyExposure.map((row, idx) => {
                  const pct = totalWealthIDR > 0 ? (row.idrValue / totalWealthIDR) * 100 : 0;
                  return (
                    <div key={row.name} style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-secondary)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                        <strong style={{ color: COLORS[idx % COLORS.length] }}>{row.name}</strong>
                        <span>{pct.toFixed(1)}%</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'var(--border-color)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: COLORS[idx % COLORS.length] }} />
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{formatMoney(row.idrValue, 'IDR', fxRates)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Current Holdings */}
      {activeTab === 'holdings' && (
        <div className="card">
          <div className="section-title">Current Holdings</div>
          {portfolio.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              <Inbox size={32} strokeWidth={1.5} style={{ marginBottom: 12 }} />
              <p style={{ fontSize: 13, fontWeight: 500 }}>No investments recorded yet.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                    {['Asset', 'Qty', 'Avg Price', 'Current Price', 'Invested', 'Value', 'P&L', 'Actions'].map((h, i) => (
                      <th key={h} style={{ textAlign: i === 0 ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...portfolio].sort((a, b) => (b.current_value_idr || 0) - (a.current_value_idr || 0)).map((p, i) => {
                    const symbol = p.symbol || (p.asset_id ? `ID: ${p.asset_id}` : '?');
                    const name = p.asset_name || symbol;
                    const isEditing = editingHoldingId === (p.id || p.asset_id);

                    const value = p.current_value_idr || (p.quantity * (p.current_price || p.avg_price)) || 0;
                    const invested = p.total_invested_idr || (p.quantity * p.avg_price) || 0;
                    const pnl = p.unrealized_pnl_idr ?? (value - invested);
                    const pnlPct = invested > 0 ? ((value / invested - 1) * 100) : 0;
                    const currentPrice = p.current_price > 0 ? p.current_price : p.avg_price || 0;

                    return (
                      <tr key={p.id || i} className="hover-bg">
                        <td style={{ fontWeight: 700, fontSize: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ color: COLORS[i % COLORS.length] }}>●</span>
                            <div 
                              onClick={(e) => { e.stopPropagation(); setSelectedAsset(symbol); }}
                              style={{ cursor: 'pointer' }}
                              title="Click to view TradingView chart"
                            >
                              <div style={{ color: 'var(--accent)', textDecoration: 'underline' }}>{name}</div>
                              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}>{symbol}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }}>
                          {isEditing ? (
                            <input value={holdingDraft.quantity} onChange={(e) => setHoldingDraft({ ...holdingDraft, quantity: e.target.value })}
                              style={{ width: 60, padding: 4, background: 'var(--bg-primary)', color: '#fff', border: '1px solid var(--accent)' }} />
                          ) : (p.quantity || 0).toLocaleString()}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: 12 }}>
                          {isEditing ? (
                            <input value={holdingDraft.avg_price} onChange={(e) => setHoldingDraft({ ...holdingDraft, avg_price: e.target.value })}
                              style={{ width: 80, padding: 4, background: 'var(--bg-primary)', color: '#fff', border: '1px solid var(--accent)' }} />
                          ) : (p.avg_price > 0 ? <PrivacyText value={formatAmount(p.avg_price, p.currency || 'IDR')} /> : '—')}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: 12 }}>
                          {isEditing ? (
                            <input value={holdingDraft.current_price} onChange={(e) => setHoldingDraft({ ...holdingDraft, current_price: e.target.value })}
                              style={{ width: 80, padding: 4, background: 'var(--bg-primary)', color: '#fff', border: '1px solid var(--accent)' }} />
                          ) : (currentPrice > 0 ? <PrivacyText value={formatAmount(currentPrice, p.currency || 'IDR')} /> : '—')}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: 12 }}><Money value={invested} /></td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontSize: 12 }}><Money value={value} /></td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontSize: 12, color: pnl >= 0 ? '#10b981' : '#ef4444' }}>
                          <PrivacyText value={`${pnl >= 0 ? '+' : ''}Rp ${Math.round(pnl).toLocaleString()}`} />
                          <div style={{ fontSize: 10, opacity: 0.8 }}>{pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%</div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            {isEditing ? (
                              <>
                                <button onClick={(e) => { e.stopPropagation(); saveEdit(); }} disabled={holdingSaving} style={{ padding: '4px 8px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 10 }}>Save</button>
                                <button onClick={(e) => { e.stopPropagation(); cancelEdit(); }} style={{ padding: '4px 8px', background: 'var(--bg-elevated)', color: '#fff', border: '1px solid var(--border-color)', borderRadius: 4, cursor: 'pointer', fontSize: 10 }}>Cancel</button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={(e) => { e.stopPropagation(); startEdit(p); }}
                                  style={{ padding: '4px 8px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 10 }}
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setSelectedAsset(symbol); }}
                                  style={{ padding: '4px 8px', background: '#131722', color: '#fff', border: '1px solid #363a45', borderRadius: 4, cursor: 'pointer', fontSize: 10 }}
                                >
                                  Trade
                                </button>
                              </>
                            )}
                          </div>
                          {isEditing && holdingError && <div style={{ fontSize: 8, color: '#ef4444' }}>{holdingError}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'performance' && <PerformancePage />}

      {/* TradingView Modal */}
      {selectedAsset && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div style={{ background: '#131722', border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, width: '90%', maxWidth: 1000, height: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, alignItems: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
                📊 {selectedAsset} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)', background: 'var(--bg-elevated)', padding: '2px 8px', borderRadius: 4 }}>TradingView</span>
              </div>
              <button onClick={() => setSelectedAsset(null)} style={{ background: 'var(--bg-elevated)', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 24, width: 32, height: 32, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>&times;</button>
            </div>
            <iframe
              src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_1&symbol=${encodeURIComponent(selectedAsset.endsWith('.JK') ? 'IDX:' + selectedAsset.replace('.JK', '') : selectedAsset)}&interval=D&hidesidetoolbar=1&symboledit=1&saveimage=1&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1`}
              style={{ flex: 1, border: 'none', borderRadius: 8, width: '100%', background: '#131722' }}
              allowTransparency="true"
              scrolling="no"
            ></iframe>
          </div>
        </div>
      )}
    </div>
  );
}

