// components/CashTreemapWidget.js
// Visualizes Cash Balances across accounts using a Pie Chart + List (previously Treemap)
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useRouter } from '@/lib/next-shim/router';
import PrivacyText from './PrivacyText';
import supabase from '../lib/supabaseClient';

const COLORS = [
  'hsl(186, 80%, 50%)',   // cyan
  'hsl(142, 71%, 45%)',   // green
  'hsl(38, 95%, 55%)',    // amber
  'hsl(265, 70%, 60%)',   // purple
  'hsl(0, 80%, 55%)',     // red
  'hsl(186, 80%, 35%)',   // dark cyan
  'hsl(142, 71%, 35%)',   // dark green
  'hsl(200, 85%, 60%)',   // blue
  'hsl(330, 80%, 60%)',   // pink
  'hsl(38, 95%, 40%)',    // dark amber
  'hsl(265, 70%, 40%)',   // dark purple
];

// Formatters
const fmtAmount = (val, currency) => {
  const sym = { IDR: 'Rp', USD: '$', SGD: 'S$', NTD: 'NT$', HKD: 'HK$' }[currency] || currency || 'Rp';
  const isIDR = currency === 'IDR' || currency === 'NTD'; // Assuming NTD user rounds to nearest integer natively
  const formatted = isIDR 
    ? Math.round(val || 0).toLocaleString('id-ID')
    : Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
};

const fmtShort = (val) => {
  if (val >= 1e9) return 'Rp' + (val / 1e9).toFixed(1) + 'm';
  if (val >= 1e6) return 'Rp' + (val / 1e6).toFixed(1) + 'jt';
  if (val >= 1e3) return 'Rp' + (val / 1e3).toFixed(0) + 'rb';
  return 'Rp' + Math.round(val).toLocaleString('id-ID');
};

const fmtIDR = (v) => 
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);

// --- Custom Tooltip ---
const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  
  if (!item) return null;

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-hover)',
      borderRadius: 10,
      padding: '12px 16px',
      fontSize: 12,
      boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
      backdropFilter: 'blur(8px)',
      minWidth: 200
    }}>
      <div style={{ fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)', fontSize: 13, borderBottom: '1px solid var(--border-color)', paddingBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: item.color }} />
        {item.name}
        <span style={{ marginLeft: 'auto', fontSize: 11, padding: '2px 6px', background: 'var(--bg-elevated)', borderRadius: 4, color: 'var(--text-muted)' }}>
          {item.currency}
        </span>
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ color: 'var(--text-muted)' }}>Balance:</span>
        <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>
          <PrivacyText value={item.balanceLabel} />
        </span>
      </div>

      {item.currency !== 'IDR' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ color: 'var(--text-muted)' }}>IDR Eqv:</span>
          <span style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--accent)' }}>
            <PrivacyText value={fmtIDR(item.idrValue)} />
          </span>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, paddingTop: 4, borderTop: '1px dotted var(--border-color)' }}>
        <span style={{ color: 'var(--text-secondary)' }}>Allocation:</span>
        <span style={{ fontWeight: 800 }}>{item.percentage}%</span>
      </div>
    </div>
  );
};

export default function CashTreemapWidget() {
  const router = useRouter();
  const [data, setData] = useState([]);
  const [totalLiquidity, setTotalLiquidity] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    
    try {
      const [accRaw, fxRes] = await Promise.all([
        fetch('/api/dashboard-data?table=accounts&limit=500'),
        fetch('/api/prices')
      ]);

      const accJson = await accRaw.json();
      const accRes = { data: accJson.data };
      
      let fxRates = { IDR: 1 };
      if (fxRes.ok) {
        const fxData = await fxRes.json();
        if (fxData.fxRates) fxRates = { ...fxRates, ...fxData.fxRates };
      }

      // Convert all balances to IDR
      let total = 0;
      const accounts = (accRes.data || []).map((acc) => {
        const rate = fxRates[acc.currency] || 1;
        const bal = parseFloat(acc.balance) || 0;
        const idrVal = bal * rate;
        total += idrVal;

        return {
          name: acc.name || 'Unknown',
          balanceNative: bal,
          currency: acc.currency || 'IDR',
          idrValue: idrVal,
        };
      });

      // Map to pie data
      const pieData = accounts.map((acc, i) => ({
        ...acc,
        // Ensure even empty accounts have slightly non-zero visual value just for hovering, or let Recharts handle size 0
        value: acc.idrValue,
        percentage: total > 0 ? ((acc.idrValue / total) * 100).toFixed(1) : 0,
        balanceLabel: fmtAmount(acc.balanceNative, acc.currency),
      })).sort((a,b) => b.value - a.value).map((acc, i) => ({
        ...acc,
        color: COLORS[i % COLORS.length]
      }));

      setData(pieData);
      setTotalLiquidity(total);

    } catch (e) {
      console.error("CashWidget error:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 28 }}>
      <div className="widget-split-grid">
        
        {/* ════ LEFT: Pie Chart Panel ════ */}
        <div style={{ padding: '24px 28px 20px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
          <div>
            <div 
              onClick={() => router.push('/?page=activities')}
              style={{ 
                fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', 
                letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                transition: 'color 0.2s ease',
              }}
              className="hover-text-primary"
              title="View all accounts"
            >
              Cash Balance Across Accounts <span>→</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'Space Grotesk, Inter, sans-serif', lineHeight: 1.15 }}>
              <PrivacyText value={fmtIDR(totalLiquidity)} />
            </div>
            
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 12, color: 'var(--accent)' }}>
              {data.length} Liquid Accounts
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 185, marginTop: 10 }}>
            {loading ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite', marginRight: 10 }} />
                Calculating...
              </div>
            ) : data.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                <div style={{ fontSize: 32 }}>🏦</div>
                <div style={{ fontWeight: 600, marginTop: 8 }}>No accounts found</div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <Pie
                    data={data.filter(d => d.value > 0)}
                    cx="50%" cy="50%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {data.filter(d => d.value > 0).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ════ RIGHT: Account Breakdown List ════ */}
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          
          <div style={{
            padding: '18px 20px 12px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', flex: 1 }}>Account</div>
            <div style={{ display: 'flex', gap: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', width: 80, textAlign: 'right' }}>Balance</div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', width: 80, textAlign: 'right' }}>Eqv / Alloc</div>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, maxHeight: 310 }}>
            {data.map((acc, i) => (
              <div
                key={acc.name + i}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '9px 20px',
                  borderBottom: i < data.length - 1 ? '1px solid var(--border-color)' : 'none',
                  transition: 'background 0.15s',
                  gap: 8,
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                {/* Name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: acc.color, flexShrink: 0,
                    boxShadow: `0 0 6px ${acc.color}55`,
                  }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {acc.name}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1 }}>
                      {acc.currency}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16 }}>
                  {/* Balance Native */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, width: 80 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                      <PrivacyText value={acc.balanceLabel} />
                    </div>
                  </div>

                  {/* Value IDR + allocation */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, width: 80 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>
                      <PrivacyText value={fmtShort(acc.idrValue)} />
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1, fontWeight: 600 }}>
                      {acc.percentage}%
                    </div>
                  </div>
                </div>

              </div>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
