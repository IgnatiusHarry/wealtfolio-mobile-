// components/NetWorthSnapshotWidget.js
// Net Worth Widget — Shows daily Net Worth value history and current breakdown (Investments vs Cash)
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from '@/lib/next-shim/router';
import {
  XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Area, AreaChart,
} from 'recharts';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';
import { useSettings } from '../lib/settings';

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmtIDR = (v) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e12) return s + 'Rp' + (a / 1e12).toFixed(2) + 'T';
  if (a >= 1e9)  return s + 'Rp' + (a / 1e9).toFixed(1) + 'M';
  if (a >= 1e6)  return s + 'Rp' + (a / 1e6).toFixed(1) + 'jt';
  if (a >= 1e3)  return s + 'Rp' + (a / 1e3).toFixed(0) + 'rb';
  return s + 'Rp' + Math.round(a).toLocaleString('id-ID');
};

const fmtAxisDate = (dateStr, period) => {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  if (period === '1D') return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  if (period === '1W') return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  if (period === '1M') return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  if (period === '3M') return d.toLocaleDateString('id-ID', { month: 'short', day: 'numeric' });
  if (period === '1Y') return d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
  return d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
};

const fmtTooltipDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
};



// ─── Custom Tooltip ────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label, privacyActive }) => {
  if (!active || !payload?.length) return null;
  const val = payload[0]?.value;
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-hover)',
      borderRadius: 10,
      padding: '10px 16px',
      fontSize: 12,
      boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
      backdropFilter: 'blur(8px)',
    }}>
      <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--text-muted)', fontSize: 10 }}>
        {fmtTooltipDate(label)}
      </div>
      <div style={{ fontWeight: 800, fontSize: 15, color: '#3b82f6', fontFamily: 'monospace' }}>
        {privacyActive ? '●●●' : fmtShort(val)}
      </div>
    </div>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────
export default function NetWorthSnapshotWidget() {
  const router = useRouter();
  const { settings } = useSettings();
  const privacyActive = settings.privacyMode;
  const [snapshots, setSnapshots] = useState([]);
  const [totalInvestmentValue, setTotalInvestmentValue] = useState(0);
  const [totalCashValue, setTotalCashValue] = useState(0);
  const [dateRange, setDateRange] = useState({ period: 'ALL', ...getPeriodDates('ALL') });
  const [loading, setLoading] = useState(true);
  const [hoveredValue, setHoveredValue] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [snapRes, portRes, fxRes, accRes] = await Promise.all([
        fetch('/api/dashboard-data?table=portfolio_snapshot&limit=1000&order=date&asc=true'),
        fetch('/api/dashboard-data?table=v_portfolio_live&limit=500'),
        fetch('/api/prices'),
        fetch('/api/dashboard-data?table=accounts&limit=500')
      ]);

      const [snapJson, portJson, accJson] = await Promise.all([
        snapRes.json(), portRes.json(), accRes.json()
      ]);

      const snapData = snapJson.data;
      const portData = portJson.data;
      const accData = accJson.data;

      setSnapshots(
        (snapData || []).map(s => ({
          date: s.date,
          value: Number(s.total_value) || 0,
        }))
      );

      const invValue = (portData || []).reduce((sum, p) => sum + Number(p.current_value_idr || p.total_invested_idr || 0), 0);
      setTotalInvestmentValue(invValue);

      let fxRates = { IDR: 1 };
      if (fxRes.ok) {
        const fxJson = await fxRes.json();
        if (fxJson.fxRates) fxRates = { ...fxRates, ...fxJson.fxRates };
      }

      const cashValue = (accData || []).reduce((sum, acc) => {
        const rawBalance = Number(acc.balance || 0);
        const balanceIdr = Number(acc.balance_idr || 0);
        const rate = fxRates[acc.currency] || 1;
        // Match NetWorthSummary.js logic: use balance_idr if > 0, else convert
        const calculated = balanceIdr > 0 ? balanceIdr : (rawBalance * rate);
        return sum + (isNaN(calculated) ? 0 : calculated);
      }, 0);
      
      setTotalCashValue(cashValue);

    } catch (e) {
      console.error('NetWorthSnapshotWidget fetchAll error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Filter chart data by selected period ────────────────────────────────────
  const chartData = useMemo(() => {
    return snapshots.filter(s => s.date >= dateRange.startDate && s.date <= dateRange.endDate);
  }, [snapshots, dateRange]);

  // ── KPIs ────────────────────────────────────────────────────────────────────
  const lastSnap  = chartData[chartData.length - 1];
  const firstSnap = chartData[0];
  const liveNetWorth = totalInvestmentValue + totalCashValue;
  // Prioritize Live Net Worth for the big display to match KPI widget
  const displayValue = hoveredValue ?? liveNetWorth ?? lastSnap?.value ?? 0;
  const startValue   = firstSnap?.value ?? 0;
  const change       = displayValue - startValue;
  const changePct    = startValue > 0 ? (change / startValue) * 100 : 0;
  const isPositive   = change >= 0;

  // ── Chart Y domain ──────────────────────────────────────────────────────────
  const yValues = chartData.map(d => d.value).filter(Boolean);
  const yMin = yValues.length > 0 ? Math.min(...yValues) * 0.998 : 0;
  const yMax = yValues.length > 0 ? Math.max(...yValues) * 1.002 : 1;

  // ── Tick interval to avoid crowded X axis ───────────────────────────────────
  const getTickInterval = () => {
    const len = chartData.length;
    if (len <= 7)  return 0;
    if (len <= 31) return Math.ceil(len / 7);
    if (len <= 90) return Math.ceil(len / 8);
    return Math.ceil(len / 10);
  };

  const gradId = 'nww-area-grad';

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="card" style={{
      padding: 0,
      overflow: 'hidden',
      marginBottom: 28,
    }}>
      <div className="widget-split-grid">

        {/* ════ LEFT: Chart Panel ════ */}
        <div style={{ padding: '24px 28px 20px', borderRight: '1px solid var(--border-color)' }}>

          {/* Label */}
          <div 
            onClick={() => router.push('/?page=portfolio')}
            style={{ 
              fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', 
              letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              transition: 'color 0.2s ease', 
            }}
            className="hover-text-primary"
            title="View full wealth growth analysis"
          >
            Total Net Worth Over Time <span>→</span>
          </div>

          {/* Big value */}
          <div style={{
            fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em',
            color: 'var(--text-primary)', fontFamily: 'Space Grotesk, Inter, sans-serif',
            lineHeight: 1.15, marginBottom: 4,
          }}>
            <PrivacyText value={fmtIDR(displayValue)} />
          </div>

          {/* Change badge */}
          {startValue > 0 && chartData.length > 1 && (
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: 13, fontWeight: 700, marginBottom: 18,
              color: isPositive ? '#3b82f6' : 'var(--accent-red)',
            }}>
              <span>{isPositive ? '+' : ''}</span>
              <PrivacyText value={fmtShort(change)} />
              <span style={{ fontWeight: 600, opacity: 0.8 }}>
                &nbsp;{isPositive ? '+' : ''}{changePct.toFixed(2)}% this period
              </span>
            </div>
          )}

          {/* Period filter pills */}
          <div style={{ marginBottom: 16 }}>
            <DateFilter 
              period={dateRange.period} 
              onChange={setDateRange} 
              periods={['1D', '1W', '1M', '3M', '1Y', 'ALL']} 
            />
          </div>

          {/* Chart body */}
          {loading ? (
            <div style={{ height: 185, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, gap: 10 }}>
              <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #3b82f6', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
              Loading Net Worth data...
            </div>
          ) : chartData.length === 0 ? (
            <div style={{ height: 185, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, gap: 8 }}>
              <div style={{ fontSize: 32 }}>📈</div>
              <div style={{ fontWeight: 600 }}>No net worth data for this period</div>
            </div>
          ) : (
            <div style={{ height: 185, marginLeft: -8 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  key={privacyActive}
                  data={chartData}
                  margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
                  onMouseMove={(e) => {
                    if (e?.activePayload?.[0]) setHoveredValue(e.activePayload[0].value);
                  }}
                  onMouseLeave={() => setHoveredValue(null)}
                >
                  <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%"   stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="0"
                    vertical={false}
                    stroke="var(--border-color)"
                    strokeOpacity={0.7}
                  />

                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'Inter' }}
                    axisLine={false}
                    tickLine={false}
                    interval={getTickInterval()}
                    tickFormatter={(v) => fmtAxisDate(v, dateRange.period)}
                    dy={6}
                  />

                  <YAxis 
                    domain={[yMin, yMax]}
                    tickFormatter={(v) => privacyActive ? '●●●' : fmtShort(v)}
                    tick={{ fontSize: 10, fill: 'var(--text-muted)', fontFamily: 'Inter' }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                    tickCount={5}
                  />

                  <Tooltip
                    content={<CustomTooltip privacyActive={privacyActive} />}
                    cursor={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '4 3' }}
                  />

                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    fill={`url(#${gradId})`}
                    dot={false}
                    activeDot={{ r: 5, fill: '#3b82f6', strokeWidth: 2, stroke: 'var(--bg-card)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* ════ RIGHT: Breakdown Panel ════ */}
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          <div style={{
            padding: '18px 20px 12px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Current Breakdown</div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            {loading ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                Loading breakdown...
              </div>
            ) : (
              <div style={{ padding: '0 20px', marginTop: 16 }}>
                
                {/* Investment Row */}
                <div style={{ marginBottom: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#8b5cf6', boxShadow: '0 0 6px rgba(139, 92, 246, 0.5)' }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Total Investments</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>
                      <PrivacyText value={fmtShort(totalInvestmentValue)} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
                    <span>Portfolio assets</span>
                    <span style={{ fontWeight: 600 }}>{liveNetWorth > 0 ? ((totalInvestmentValue / liveNetWorth) * 100).toFixed(1) : 0}%</span>
                  </div>
                </div>

                {/* Cash Row */}
                <div style={{ marginBottom: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px rgba(16, 185, 129, 0.5)' }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Cash Balances</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>
                      <PrivacyText value={fmtShort(totalCashValue)} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
                    <span>Across all liquid accounts</span>
                    <span style={{ fontWeight: 600 }}>{liveNetWorth > 0 ? ((totalCashValue / liveNetWorth) * 100).toFixed(1) : 0}%</span>
                  </div>
                </div>

                {/* Combined Progress Bar */}
                {liveNetWorth > 0 && (
                  <div style={{ width: '100%', height: 8, background: 'var(--bg-elevated)', borderRadius: 4, display: 'flex', overflow: 'hidden' }}>
                    <div style={{ width: `${(totalInvestmentValue / liveNetWorth) * 100}%`, background: '#8b5cf6' }} />
                    <div style={{ width: `${(totalCashValue / liveNetWorth) * 100}%`, background: '#10b981' }} />
                  </div>
                )}
                
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
