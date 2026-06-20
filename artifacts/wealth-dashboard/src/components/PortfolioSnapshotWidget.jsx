// components/PortfolioSnapshotWidget.js
// Portfolio Snapshot Widget — Shows daily portfolio value history with line chart + asset breakdown
// Data fetched DIRECTLY from Supabase (no intermediate API routes)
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

const fmtAmount = (val, currency) => {
  const sym = { IDR: 'Rp', USD: '$', SGD: 'S$', NTD: 'NT$', HKD: 'HK$' }[currency] || currency || 'Rp';
  const isIDR = currency === 'IDR' || currency === 'NTD';
  const formatted = isIDR 
    ? Math.round(val || 0).toLocaleString('id-ID')
    : Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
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



// ─── Asset Colors ──────────────────────────────────────────────────────────────
const ASSET_COLORS = [
  '#8b5cf6', '#3b82f6', '#06b6d4', '#f59e0b', '#94a3b8',
  '#f43f5e', '#ec4899', '#10b981', '#84cc16', '#a78bfa',
];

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
      <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
        {privacyActive ? '●●●' : fmtShort(val)}
      </div>
    </div>
  );
};

// ─── Main Component ────────────────────────────────────────────────────────────
export default function PortfolioSnapshotWidget() {
  const router = useRouter();
  const [snapshots, setSnapshots] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [assetMeta, setAssetMeta] = useState({});
  const [dateRange, setDateRange] = useState({ period: 'ALL', ...getPeriodDates('ALL') });
  const [loading, setLoading] = useState(true);
  const [hoveredValue, setHoveredValue] = useState(null);
  const { settings } = useSettings();
  const privacyActive = settings.privacyMode;

  // ── Fetch directly from Supabase ────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [snapRes, portRes, assetRes] = await Promise.all([
        fetch('/api/dashboard-data?table=portfolio_snapshot&limit=1000&order=date&asc=true'),
        fetch('/api/dashboard-data?table=v_portfolio_live&limit=500'),
        fetch('/api/dashboard-data?table=investment_assets&limit=500')
      ]);

      const [snapJson, portJson, assetJson] = await Promise.all([
        snapRes.json(), portRes.json(), assetRes.json()
      ]);

      const snapData = snapJson.data;
      const portData = portJson.data;
      const assetData = assetJson.data;

      setSnapshots(
        (snapData || []).map(s => ({
          date: s.date,
          value: Number(s.investment_value) || 0,
        }))
      );

      setPortfolio(portData || []);

      const metaMap = {};
      (assetData || []).forEach(a => { metaMap[a.id] = a; });
      setAssetMeta(metaMap);

    } catch (e) {
      console.error('PortfolioSnapshotWidget fetchAll error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Filter chart data by selected period ────────────────────────────────────
  const chartData = useMemo(() => {
    return snapshots.filter(s => s.date >= dateRange.startDate && s.date <= dateRange.endDate);
  }, [snapshots, dateRange]);

  // ── Build enriched asset breakdown ─────────────────────────────────────────
  const enrichedPortfolio = useMemo(() => {
    const sorted = portfolio
      .map(p => {
        const meta = assetMeta[p.asset_id] || {};
        const investedIdr     = Number(p.total_invested_idr || 0);
        const currentValueIdr = Number(p.current_value_idr || 0);
        const pnlIdr          = Number(p.unrealized_pnl_idr || (currentValueIdr - investedIdr));
        const gainPct         = investedIdr > 0 ? (pnlIdr / investedIdr) * 100 : 0;

        return {
          symbol:   meta.symbol   || p.symbol   || p.asset_id || '—',
          name:     meta.asset_name || '—',
          category: meta.asset_type || meta.category || '',
          value:    currentValueIdr || investedIdr,
          currentPrice: Number(p.current_price || 0),
          currency: p.currency || 'IDR',
          gainPct,
        };
      })
      .filter(p => p.value > 0)
      .sort((a, b) => b.value - a.value);

    const totalVal = sorted.reduce((s, p) => s + p.value, 0);
    return sorted.map((p, i) => ({
      ...p,
      color: ASSET_COLORS[i % ASSET_COLORS.length],
      alloc: totalVal > 0 ? (p.value / totalVal * 100) : 0,
    }));
  }, [portfolio, assetMeta]);

  const totalPortfolioValue = enrichedPortfolio.reduce((s, a) => s + a.value, 0);

  // ── KPIs ────────────────────────────────────────────────────────────────────
  const lastSnap  = chartData[chartData.length - 1];
  const firstSnap = chartData[0];
  // Prioritize live value over snapshot for the primary KPI
  const displayValue = hoveredValue ?? totalPortfolioValue ?? lastSnap?.value ?? 0;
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

  const gradId = 'psw-area-grad';

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="card" style={{
      padding: 0,
      overflow: 'hidden',
      height: '100%'
    }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', height: '100%', overflow: 'hidden' }}>

        {/* ════ LEFT: Chart Panel ════ */}
        <div style={{ padding: '24px 28px 20px', borderRight: '1px solid var(--border-color)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>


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
            title="View full portfolio analysis"
          >
            Total Portfolio Value <span>→</span>
          </div>

          {/* Big value */}
          <div style={{
            fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em',
            color: 'var(--text-primary)', fontFamily: 'Space Grotesk, Inter, sans-serif',
            lineHeight: 1.15, marginBottom: 4,
          }}>
            <PrivacyText value={fmtIDR(displayValue || totalPortfolioValue)} />
          </div>

          {/* Change badge */}
          {startValue > 0 && chartData.length > 1 && (
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: 13, fontWeight: 700, marginBottom: 18,
              color: isPositive ? 'var(--accent-green)' : 'var(--accent-red)',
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
              <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
              Loading from Supabase...
            </div>
          ) : chartData.length === 0 ? (
            <div style={{ height: 185, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13, gap: 8 }}>
              <div style={{ fontSize: 32 }}>📊</div>
              <div style={{ fontWeight: 600 }}>No snapshot data for this period</div>
              <div style={{ fontSize: 11, opacity: 0.7 }}>Snapshot data is recorded daily. Try a longer period.</div>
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
                      <stop offset="0%"   stopColor="#10b981" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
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
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill={`url(#${gradId})`}
                    dot={false}
                    activeDot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: 'var(--bg-card)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {!loading && chartData.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 10, color: 'var(--text-muted)', opacity: 0.6 }}>
              {chartData.length} snapshot{chartData.length !== 1 ? 's' : ''} · Supabase real-time · Updated daily
            </div>
          )}
        </div>

        {/* ════ RIGHT: Asset Breakdown Panel ════ */}
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Column header */}
          <div style={{
            padding: '18px 20px 12px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', flex: 1 }}>Asset</div>
            <div style={{ display: 'flex', gap: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', width: 80, textAlign: 'right' }}>Price/Gain</div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', width: 80, textAlign: 'right' }}>Value/Alloc</div>
            </div>
          </div>

          {/* Asset rows */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            {loading ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                Loading assets...
              </div>
            ) : enrichedPortfolio.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                No holdings found in Supabase
              </div>
            ) : (
              enrichedPortfolio.map((asset, i) => (
                <div
                  key={asset.symbol + i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 20px',
                    borderBottom: i < enrichedPortfolio.length - 1 ? '1px solid var(--border-color)' : 'none',
                    transition: 'background 0.15s',
                    gap: 8,
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  {/* Dot + symbol + category */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: '50%',
                      background: asset.color, flexShrink: 0,
                      boxShadow: `0 0 6px ${asset.color}55`,
                    }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {asset.symbol}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>
                        {asset.category || '—'}
                      </div>
                    </div>
                  </div>

                  {/* Right side data container */}
                  <div style={{ display: 'flex', gap: 16 }}>
                    {/* Price & Gain */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, width: 80 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                        <PrivacyText value={fmtAmount(asset.currentPrice, asset.currency)} />
                      </div>
                      <div style={{ 
                        fontSize: 10, 
                        color: asset.gainPct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)', 
                        marginTop: 1, fontWeight: 600 
                      }}>
                        {asset.gainPct >= 0 ? '+' : ''}{asset.gainPct.toFixed(2)}%
                      </div>
                    </div>

                    {/* Value + allocation */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, width: 80 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                        <PrivacyText value={fmtShort(asset.value)} />
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1, fontWeight: 600 }}>
                        {asset.alloc.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Total footer */}
          {!loading && enrichedPortfolio.length > 0 && (
            <div style={{
              padding: '11px 20px',
              borderTop: '1px solid var(--border-color)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: 'var(--bg-elevated)',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                Total · {enrichedPortfolio.length} assets
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                <PrivacyText value={fmtShort(totalPortfolioValue)} />
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
