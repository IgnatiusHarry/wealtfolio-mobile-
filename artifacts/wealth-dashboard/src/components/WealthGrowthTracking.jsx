import { useState, useEffect, useCallback } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ComposedChart, Bar, Legend } from 'recharts';

const fmtIDR = (v) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);
const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e12) return s + 'Rp' + (a / 1e12).toFixed(2) + 'T';
  if (a >= 1e9)  return s + 'Rp' + (a / 1e9).toFixed(2) + 'M';
  if (a >= 1e6)  return s + 'Rp' + (a / 1e6).toFixed(1) + 'M';
  return fmtIDR(v);
};

function getPeriodStart(p, customStart) {
  const now = new Date();
  if (p === 'custom') return customStart || '2000-01-01';
  if (p === '1W') { const d = new Date(now); d.setDate(d.getDate() - 7); return d.toISOString().slice(0, 10); }
  if (p === '1M') { const d = new Date(now); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); }
  if (p === '3M') { const d = new Date(now); d.setMonth(d.getMonth() - 3); return d.toISOString().slice(0, 10); }
  if (p === '6M') { const d = new Date(now); d.setMonth(d.getMonth() - 6); return d.toISOString().slice(0, 10); }
  if (p === 'YTD') return new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
  return '2000-01-01'; // ALL
}

const TipBox = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--bg-elevated)', border: '1px solid var(--border-hover)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12, boxShadow: '0 4px 16px rgba(0,0,0,0.25)'
    }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-primary)' }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, marginBottom: 2 }}>
          <span style={{ opacity: 0.8 }}>{p.name}: </span>
          <strong>{fmtShort(p.value)}</strong>
        </div>
      ))}
    </div>
  );
};

const PERIODS = ['1W', '1M', '3M', '6M', 'YTD', 'ALL'];

export default function WealthGrowthTracking() {
  const [allData, setAllData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('ALL');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const [showCustom, setShowCustom] = useState(false);
  const [showAmounts, setShowAmounts] = useState(true);
  const { settings } = useSettings();
  const privacyActive = settings.privacyMode;
  const effectiveShowAmounts = showAmounts && !privacyActive;

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/snapshots?limit=2000&order=date&asc=true');
      const json = await res.json();
      const snaps = Array.isArray(json) ? json : (json.data || []);
      const mapped = snaps.map(s => ({
        date: s.date,
        label: s.date,
        totalValue: Number(s.total_value) || 0,
        invested: Number(s.total_invested) || 0,
        investment: Number(s.investment_value) || 0,
        cash: Number(s.cash_value) || 0,
        gains: Number(s.gains) || 0,
        losses: Number(s.losses) || 0,
      }));
      setAllData(mapped);
    } catch (e) {
      console.error('WealthGrowth fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Filter data based on period
  const start = getPeriodStart(period, customStart);
  const end = period === 'custom' && customEnd ? customEnd : new Date().toISOString().slice(0, 10);
  const data = allData.filter(s => {
    if (s.date < start) return false;
    if (period === 'custom' && customEnd && s.date > end) return false;
    return true;
  });

  // Thin out labels to avoid crowding
  const tickData = data.length > 30
    ? data.filter((_, i) => i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 8) === 0)
    : data;

  // KPIs
  const first = data[0];
  const last = data[data.length - 1];
  const currentValue = last?.totalValue || 0;
  const startValue = first?.totalValue || 0;
  const change = currentValue - startValue;
  const changePct = startValue > 0 ? (change / startValue) * 100 : 0;
  const currentInvestment = last?.investment || 0;
  const currentCash = last?.cash || 0;
  const totalGains = data.reduce((s, d) => s + d.gains, 0);

  const mask = (v) => effectiveShowAmounts ? fmtShort(v) : '••••••';

  const kpis = [
    { label: 'Total Portfolio', value: mask(currentValue), sub: 'Current value', color: '#6366f1' },
    { label: `Growth (${period})`, value: (change >= 0 ? '+' : '') + mask(change), sub: (changePct >= 0 ? '+' : '') + changePct.toFixed(2) + '%', color: change >= 0 ? '#10b981' : '#ef4444' },
    { label: 'Investments', value: mask(currentInvestment), sub: 'Portfolio holdings', color: '#8b5cf6' },
    { label: 'Cash & Liquid', value: mask(currentCash), sub: 'Across accounts', color: '#06b6d4' },
    { label: 'Realized Gains', value: mask(totalGains), sub: 'Period total', color: '#10b981' },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10, margin: 0 }}>
          📈 Wealth Growth Tracker
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>Track your portfolio value over time</span>
        </h2>
        <button onClick={() => setShowAmounts(v => !v)} style={{
          padding: '5px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600, cursor: 'pointer',
          background: 'var(--bg-card)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)',
        }}>
          {showAmounts ? '👁 Hide Amounts' : '👁 Show Amounts'}
        </button>
      </div>

      {/* Time filter buttons */}
      <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {PERIODS.map(p => (
          <button key={p} onClick={() => { setPeriod(p); setShowCustom(false); }} style={{
            padding: '5px 14px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
            background: period === p ? '#6366f1' : 'var(--bg-card)',
            color: period === p ? '#fff' : 'var(--text-secondary)',
            border: period === p ? 'none' : '1px solid var(--border-color)',
            transition: 'all 0.15s',
          }}>{p}</button>
        ))}
        <button onClick={() => { setPeriod('custom'); setShowCustom(true); }} style={{
          padding: '5px 14px', borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: 'pointer',
          background: period === 'custom' ? '#6366f1' : 'var(--bg-card)',
          color: period === 'custom' ? '#fff' : 'var(--text-secondary)',
          border: period === 'custom' ? 'none' : '1px solid var(--border-color)',
          transition: 'all 0.15s',
        }}>📅 Custom</button>
      </div>

      {/* Custom date range */}
      {showCustom && (
        <div style={{
          display: 'flex', gap: 12, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap',
          background: 'var(--bg-card)', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)',
        }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Date Range:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>From</label>
            <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
              style={{ padding: '5px 10px', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>To</label>
            <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
              style={{ padding: '5px 10px', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }} />
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 18 }}>
        {kpis.map((k, i) => (
          <div key={i} style={{
            padding: '12px 14px', background: 'var(--bg-card)',
            border: '1px solid var(--border-color)', borderRadius: 10,
            borderLeft: `3px solid ${k.color}`,
          }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>{k.label}</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: k.color, fontFamily: 'monospace', letterSpacing: '-0.02em' }}>{k.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 28, marginBottom: 8, animation: 'spin 1s linear infinite' }}>⏳</div>
          Loading snapshot data...
        </div>
      ) : data.length === 0 ? (
        <>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 40, textAlign: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📊</div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Net Worth Over Time</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>No snapshot data available for this period.</div>
            <button onClick={fetchData} style={{ padding: '7px 16px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>
              Refresh
            </button>
          </div>
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>💰</div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Cash vs Investments Breakdown</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No snapshot data available for this period.</div>
          </div>
        </>
      ) : (
        <>
          {/* Net Worth Over Time */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '16px 16px 12px', marginBottom: 14 }}>
            <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 13, color: 'var(--text-primary)' }}>
              Net Worth Over Time
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400, marginLeft: 8 }}>
                {data.length} data points
              </span>
            </div>
            <div style={{ height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart key={effectiveShowAmounts} data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis tickFormatter={effectiveShowAmounts ? fmtShort : () => '•••'} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={68} />
                  <Tooltip content={effectiveShowAmounts ? <TipBox /> : () => null} />
                  {last?.invested > 0 && (
                    <ReferenceLine y={last.invested} stroke="#f59e0b" strokeDasharray="5 3"
                      label={{ value: 'Cost Basis', position: 'insideTopRight', fontSize: 9, fill: '#f59e0b' }} />
                  )}
                  <Area type="monotone" dataKey="totalValue" name="Total Value" stroke="#6366f1" fill="url(#gTotal)" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Cash vs Investments Breakdown */}
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '16px 16px 12px' }}>
            <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 13, color: 'var(--text-primary)' }}>Cash vs Investments Breakdown</div>
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart key={effectiveShowAmounts} data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gInv2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gCash2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis tickFormatter={effectiveShowAmounts ? fmtShort : () => '•••'} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={68} />
                  <Tooltip content={effectiveShowAmounts ? <TipBox /> : () => null} />
                  <Area type="monotone" dataKey="investment" name="Investments" stroke="#8b5cf6" fill="url(#gInv2)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="cash" name="Cash" stroke="#06b6d4" fill="url(#gCash2)" strokeWidth={2} dot={false} />
                  <Legend iconType="plainline" iconSize={14} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
