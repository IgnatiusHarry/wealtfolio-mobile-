// components/AssetAllocationChart.js — Portfolio Breakdown with Donut Chart
import { useState, useEffect } from 'react';
import PrivacyText from './PrivacyText';


const COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#3b82f6', '#ec4899', '#22d3ee'];

function Money({ value }) {
  return <PrivacyText value={`Rp ${Math.round(value).toLocaleString()}`} />;
}

function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  var angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (radius * Math.cos(angleInRadians)),
    y: centerY + (radius * Math.sin(angleInRadians))
  };
}

function describeArc(x, y, innerRadius, outerRadius, startAngle, endAngle) {
  // If segment is 360 deg, draw a full circle
  if (endAngle - startAngle >= 359.9) {
    return [
      "M", x, y - outerRadius,
      "A", outerRadius, outerRadius, 0, 1, 1, x, y + outerRadius,
      "A", outerRadius, outerRadius, 0, 1, 1, x, y - outerRadius,
      "M", x, y - innerRadius,
      "A", innerRadius, innerRadius, 0, 1, 0, x, y + innerRadius,
      "A", innerRadius, innerRadius, 0, 1, 0, x, y - innerRadius,
      "Z"
    ].join(" ");
  }

  var largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  var p1 = polarToCartesian(x, y, outerRadius, startAngle);
  var p2 = polarToCartesian(x, y, outerRadius, endAngle);
  var p3 = polarToCartesian(x, y, innerRadius, endAngle);
  var p4 = polarToCartesian(x, y, innerRadius, startAngle);

  var d = [
    "M", p1.x, p1.y,
    "A", outerRadius, outerRadius, 0, largeArcFlag, 1, p2.x, p2.y,
    "L", p3.x, p3.y,
    "A", innerRadius, innerRadius, 0, largeArcFlag, 0, p4.x, p4.y,
    "Z"
  ].join(" ");
  return d;
}

function PieChart({ segments, size = 260, strokeWidth = 80, hoveredIdx, setHoveredIdx }) {
  const outerRadius = size / 2;
  const innerRadius = Math.max(0, outerRadius - strokeWidth);
  const cx = size / 2;
  const cy = size / 2;

  let currentAngle = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
      {segments.map((seg, i) => {
        const spanAngle = (seg.pct / 100) * 360;
        // Gap of 2.5 degrees between slices, unless it's a tiny slice or full circle
        const gap = (spanAngle > 5 && spanAngle < 355) ? 2.5 : 0;
        const endAngle = currentAngle + spanAngle;

        const visualStart = currentAngle + gap / 2;
        const visualEnd = endAngle - gap / 2;
        const midAngle = currentAngle + spanAngle / 2;

        currentAngle = endAngle;

        if (spanAngle === 0) return null;

        const isHovered = hoveredIdx === i;
        const opacity = hoveredIdx !== null && !isHovered ? 0.3 : 1;

        const midRad = (midAngle - 90) * Math.PI / 180;
        const tx = isHovered ? Math.cos(midRad) * 12 : 0;
        const ty = isHovered ? Math.sin(midRad) * 12 : 0;

        const textRadius = innerRadius + (outerRadius - innerRadius) / 2;
        const textPos = polarToCartesian(cx, cy, textRadius, midAngle);

        let symbolsText = seg.symbols && seg.symbols.length > 0 ? seg.symbols.slice(0, 3).join(', ') : '';
        if (seg.symbols && seg.symbols.length > 3) symbolsText += '...';

        const d = describeArc(cx, cy, innerRadius, outerRadius, visualStart, visualEnd);

        return (
          <path key={i} d={d} fill={seg.color} opacity={opacity}
            style={{
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
              cursor: 'pointer',
              transform: `translate(${tx}px, ${ty}px)`
            }}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
          />
        );
      })}
    </svg>
  );
}

export default function AssetAllocationChart() {
  const [portfolio, setPortfolio] = useState([]);
  const [assets, setAssets] = useState([]);
  const [prices, setPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, aRes] = await Promise.all([
          fetch('/api/prices'),
          fetch('/api/data?table=investment_assets&limit=200'),
        ]);
        const asData = aRes.ok ? (await aRes.json()).data || [] : [];
        setAssets(asData);

        if (pRes.ok) {
          const data = await pRes.json();
          setPortfolio(data.portfolio || []);
          setPrices(data.prices || {});
        }
      } catch (e) {
        console.error('AssetAllocationChart load error:', e);
      }
      finally { setLoading(false); }
    };
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="card"><div className="section-title">PORTFOLIO BREAKDOWN</div><div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Loading...</div></div>;

  const assetMap = Object.fromEntries(assets.map(a => [a.id, a]));
  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);

  // Group by asset type
  const typeGroups = {};
  portfolio.forEach(p => {
    const a = assetMap[p.asset_id] || {};
    const type = a.asset_type || p.asset_type || 'Other';
    const symbol = a.symbol || p.symbol || '?';
    if (!typeGroups[type]) typeGroups[type] = { type, value: 0, pnl: 0, symbols: new Set() };
    typeGroups[type].value += p.current_value_idr || 0;
    typeGroups[type].pnl += p.unrealized_pnl_idr || 0;
    if (symbol !== '?') typeGroups[type].symbols.add(symbol);
  });

  const groups = Object.values(typeGroups)
    .sort((a, b) => b.value - a.value)
    .map((g, i) => ({
      ...g,
      symbols: Array.from(g.symbols),
      pct: totalValue > 0 ? (g.value / totalValue * 100) : 0,
      color: COLORS[i % COLORS.length],
    }));

  // Also show individual holdings
  const holdings = portfolio
    .map(p => {
      const a = assetMap[p.asset_id] || {};
      return {
        symbol: a.symbol || p.symbol || '?',
        name: a.asset_name || p.asset_name || '?',
        type: a.asset_type || p.asset_type || 'stock',
        value: p.current_value_idr || 0,
        pnl: p.unrealized_pnl_idr || 0,
      };
    })
    .sort((a, b) => b.value - a.value);

  const totalInvested = totalValue - portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);

  return (
    <div className="card">
      <div className="section-title">
        Portfolio Breakdown
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>
          Invested: <Money value={totalInvested} />
        </span>
      </div>

      <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>

        {/* Pie chart */}
        <div className="pie-container" style={{
          flexShrink: 0, position: 'relative', padding: '20px', minWidth: '300px',
          background: 'transparent', borderRadius: '24px',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <PieChart segments={groups} size={260} strokeWidth={80} hoveredIdx={hoveredIdx} setHoveredIdx={setHoveredIdx} />

          {/* Consolidated Smart Hover Tooltip (Wide & Clear) */}
          {hoveredIdx !== null && (
            <div style={{
              position: 'absolute',
              zIndex: 9999,
              background: 'var(--bg-card)',
              padding: '12px 16px',
              borderRadius: '10px',
              boxShadow: '0 8px 20px rgba(0,0,0,0.06)',
              border: '1px solid var(--border-color)',
              pointerEvents: 'none',
              minWidth: '180px',
              maxWidth: '220px',
              left: '50%',
              top: '50%',
              // Tight Infographic Tooltip Logic:
              // 1. Anchor point is 12px outside the outer radius edge
              // 2. Alignment pivots on the anchor (Left-side segments pivot to the left)
              transform: (() => {
                const seg = groups[hoveredIdx];
                const spanAngle = (seg.pct / 100) * 360;
                let currentAngle = 0;
                for (let j = 0; j < hoveredIdx; j++) {
                  currentAngle += (groups[j].pct / 100) * 360;
                }
                const midAngle = currentAngle + spanAngle / 2;
                const midRad = (midAngle - 90) * Math.PI / 180;

                const dist = 80;
                const x = Math.cos(midRad) * dist;
                const y = Math.sin(midRad) * dist;

                // Quadrant Mapping:
                // Right half (x > 0) -> Left edge at anchor (tx = 0%)
                // Left half (x < 0) -> Right edge at anchor (tx = -100%)
                // Upper half (y < 0) -> Bottom edge at anchor (ty = -100%)
                // Lower half (y > 0) -> Top edge at anchor (ty = 0%)
                const tx = x > 0 ? '0%' : '-100%';
                const ty = y < 0 ? '-100%' : '0%';

                return `translate(calc(${tx} + ${x}px), calc(${ty} + ${y}px))`;
              })()
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{groups[hoveredIdx].type}</div>
                <div style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>{groups[hoveredIdx].pct.toFixed(1)}%</div>
              </div>
              <div style={{
                marginTop: '6px',
                fontSize: '11px',
                color: 'var(--text-muted)',
                fontWeight: 500,
                lineHeight: '1.5',
                whiteSpace: 'normal',
                wordBreak: 'break-word'
              }}>
                {groups[hoveredIdx].symbols.join(', ')}
              </div>
            </div>
          )}

          <div className="pie-center" style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            textAlign: 'center', pointerEvents: 'none', background: 'var(--bg-card)',
            width: '110px', height: '110px', borderRadius: '50%',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.1)', border: '1px solid var(--border-color)'
          }}>
            {hoveredIdx !== null ? (
              <>
                <div className="pie-center-value" style={{ color: groups[hoveredIdx].color, fontWeight: 800, fontSize: 22 }}>
                  {groups[hoveredIdx].pct.toFixed(0)}%
                </div>
                <div className="pie-center-label" style={{ color: 'var(--text-muted)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                  {groups[hoveredIdx].type}
                </div>
              </>
            ) : (
              <>
                <div className="pie-center-value" style={{ fontWeight: 900, fontSize: 16, color: 'var(--text-primary)' }}>
                  <PrivacyText value={`Rp ${(totalValue / 1000000).toFixed(1)}M`} />
                </div>
                <div className="pie-center-label" style={{ color: 'var(--text-muted)', fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                  Total
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Stats & List — SCROLLABLE */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 260 }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>

            {groups.slice(0, 4).map((g, i) => (
              <div key={i}
                className="asset-quick-card"
                style={{
                  padding: '12px', borderRadius: '16px', border: '1px solid var(--border-color)',
                  background: hoveredIdx === i ? 'var(--bg-root)' : 'transparent',
                  transition: 'all 0.2s ease', cursor: 'default'
                }}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: g.color }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{g.type}</span>
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>{g.pct.toFixed(1)}%</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 500 }}><Money value={g.value} /></div>
              </div>
            ))}
          </div>

          {/* All Holdings */}
          {holdings.length > 0 && (
            <div style={{ padding: '16px', border: '1px solid var(--border-color)', borderRadius: '20px', maxHeight: '600px', overflowY: 'auto' }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12, display: 'flex', justifyContent: 'space-between', position: 'sticky', top: 0, background: 'var(--bg-card)', paddingBottom: '8px', zIndex: 10 }}>
                <span>Holdings ({holdings.length})</span>
                <span>Allocation</span>
              </div>
              {holdings.map((h, i) => {
                const pct = totalValue > 0 ? (h.value / totalValue * 100) : 0;
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 0' }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: '8px', background: 'var(--bg-card)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 700, border: '1px solid var(--border-color)',
                      overflow: 'hidden'
                    }}>
                      <img
                        src={`/logos/${h.symbol}.png`}
                        alt={h.symbol}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.parentElement.innerHTML = h.symbol[0];
                        }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{h.symbol}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        <Money value={h.value} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>{pct.toFixed(1)}%</div>
                      <div style={{ width: '60px', height: '4px', background: 'var(--border-color)', borderRadius: '2px', marginTop: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct * 2}%`, height: '100%', background: 'var(--accent)', borderRadius: '2px' }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>
    </div>
  </div>
  );
}


