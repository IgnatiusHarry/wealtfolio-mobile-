// components/CashByAccount.js — Clean Finance App cash panel
import { useState, useEffect } from 'react';
import PrivacyText from './PrivacyText';

const COLORS = ['#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#3b82f6', '#ec4899'];

function Money({ value }) {
  return <PrivacyText value={`Rp ${Math.round(value).toLocaleString()}`} />;
}

export default function CashByAccount() {
  const [accounts, setAccounts] = useState([]);
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [accRes, fxRes] = await Promise.all([
          fetch('/api/dashboard-data?table=accounts&limit=100'),
          fetch('/api/prices'),
        ]);
        const accData = accRes.ok ? (await accRes.json()).data || [] : [];
        setAccounts(accData);
        if (fxRes.ok) {
          const fxData = await fxRes.json();
          if (fxData.fxRates) setFxRates({ IDR: 1, ...fxData.fxRates });
        }
      } catch (e) {
        console.error('CashByAccount load error:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const cash = accounts.filter(a => (a.balance || 0) > 0);
  const total = cash.reduce((s, a) => s + (a.balance || 0) * (fxRates[a.currency] || 1), 0);
  
  const sortedAccounts = [...cash].sort((a, b) => {
    const aIdr = (a.balance || 0) * (fxRates[a.currency] || 1);
    const bIdr = (b.balance || 0) * (fxRates[b.currency] || 1);
    return bIdr - aIdr;
  });

  if (loading) return <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 12 }}>Loading cash balances...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header — FIXED */}
      <div style={{ padding: '20px 24px 12px', borderBottom: '1px solid var(--border-color)' }}>
         <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>
           Cash balance across accounts →
         </div>
         <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <div style={{ fontSize: 24, fontWeight: 800 }}>
               <Money value={total} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
               {cash.length} Liquid Accounts
            </div>
         </div>
      </div>

      {/* Main Content — SPLIT */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        
        {/* Left: Mini Map/Chart — FIXED */}
        <div style={{ width: '40%', padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid var(--border-color)' }}>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
               {/* Simplified Donut SVG */}
               <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%' }}>
                  {(() => {
                    let lastAngle = 0;
                    return sortedAccounts.map((a, i) => {
                        const val = (a.balance || 0) * (fxRates[a.currency] || 1);
                        const pct = total > 0 ? (val / total) : 0;
                        const angle = pct * 360;
                        const x1 = 50 + 40 * Math.cos((Math.PI * (lastAngle - 1)) / 180);
                        const y1 = 50 + 40 * Math.sin((Math.PI * (lastAngle - 1)) / 180);
                        const x2 = 50 + 40 * Math.cos((Math.PI * (lastAngle + angle + 1)) / 180);
                        const y2 = 50 + 40 * Math.sin((Math.PI * (lastAngle + angle + 1)) / 180);
                        const large = angle > 180 ? 1 : 0;
                        const path = `M 50 50 L ${x1} ${y1} A 40 40 0 ${large} 1 ${x2} ${y2} Z`;
                        const color = COLORS[i % COLORS.length];
                        lastAngle += angle;
                        return <path key={i} d={path} fill={color} stroke="var(--bg-card)" strokeWidth="1" />;
                    });
                  })()}
                  <circle cx="50" cy="50" r="22" fill="var(--bg-card)" />
               </svg>
            </div>
        </div>

        {/* Right: List — SCROLLABLE */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
           {sortedAccounts.map((a, i) => {
              const val = (a.balance || 0) * (fxRates[a.currency] || 1);
              const pct = total > 0 ? (val / total * 100) : 0;
              return (
                <div key={a.id || i} style={{ 
                  display: 'flex', justifyContent: 'space-between', padding: '10px 20px',
                  borderBottom: i === sortedAccounts.length - 1 ? 'none' : '1px solid var(--border-color)'
                }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: COLORS[i % COLORS.length] }} />
                      <div>
                         <div style={{ fontSize: 11, fontWeight: 700 }}>{a.name}</div>
                         <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{a.currency}</div>
                      </div>
                   </div>
                   <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, fontWeight: 700 }}><PrivacyText value={a.currency !== 'IDR' ? a.balance?.toLocaleString() : `Rp${Math.round(a.balance/1000).toLocaleString()}rb`} /></div>
                      <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{pct.toFixed(1)}%</div>
                   </div>
                </div>
              );
           })}
        </div>
      </div>
    </div>
  );
}

