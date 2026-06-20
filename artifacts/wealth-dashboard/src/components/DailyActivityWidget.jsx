import React, { useState, useEffect, useCallback, useRef } from 'react';
import PrivacyText from './PrivacyText';
import { Clock, Tag, ShoppingBag, Plus, Minus, ArrowRightLeft, DollarSign } from 'lucide-react';
import supabase from '../lib/supabaseClient';

const CATEGORY_ICONS = {
  makanan: { icon: <ShoppingBag size={14} />, color: '#f43f5e' },
  belanja: { icon: <ShoppingBag size={14} />, color: '#ec4899' },
  transport: { icon: <Clock size={14} />, color: '#06b6d4' },
  salary: { icon: <DollarSign size={14} />, color: '#10b981' },
  gaji: { icon: <DollarSign size={14} />, color: '#10b981' },
  investment: { icon: <ArrowRightLeft size={14} />, color: '#6366f1' },
  transfer: { icon: <ArrowRightLeft size={14} />, color: '#94a3b8' },
  default: { icon: <Tag size={14} />, color: '#8b5cf6' }
};

const getIcon = (cat) => {
  const lower = (cat || '').toLowerCase();
  for (const key in CATEGORY_ICONS) {
    if (lower.includes(key)) return CATEGORY_ICONS[key];
  }
  return CATEGORY_ICONS.default;
};

export default function DailyActivityWidget() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef(null);

  // Get today's date in Asia/Taipei time (user is in Taiwan)
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' }); // gives YYYY-MM-DD
  const todayDate = new Date().toLocaleDateString('en-GB', { 
    timeZone: 'Asia/Taipei', day: '2-digit', month: '2-digit', year: 'numeric' 
  });

  const fetchToday = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/dashboard-data?table=v_transactions_idr&limit=100&order=date&asc=false&select=id,date,type,category,description,amount,currency,amount_idr,created_at`
      );
      if (!res.ok) throw new Error('Failed to fetch');
      const json = await res.json();
      setActivities(json.data || []);
    } catch (e) {
      console.error('DailyActivityWidget error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch
    fetchToday();

    // Subscribe to Supabase Realtime for instant updates
    if (supabase) {
      channelRef.current = supabase
        .channel('daily-activity-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, (payload) => {
          console.log('[DailyActivity] Realtime event:', payload.eventType);
          // Re-fetch all data to get accurate view (v_transactions_idr) data
          fetchToday();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'accounts' }, (payload) => {
          console.log('[DailyActivity] Account change:', payload.eventType);
          fetchToday();
        })
        .subscribe((status) => {
          console.log('[DailyActivity] Realtime status:', status);
        });
    }

    return () => {
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [fetchToday]);

  // Calculate total for "Today" in NTD (if that's the common currency) or based on first non-IDR currency found
  const todayTxs = activities.filter(a => a.date === todayStr);
  const totalByCurrency = todayTxs.reduce((acc, tx) => {
    // Check if it's an income (inflow)
    const type = (tx.type || '').toLowerCase();
    const isIncome = type.includes('inflow') || type.includes('income');
    
    const curr = tx.currency || 'IDR';
    const val = Number(tx.amount) || 0;
    
    if (!acc[curr]) acc[curr] = 0;
    // Expenses (outflows) should be subtracted
    acc[curr] += isIncome ? val : -Math.abs(val);
    return acc;
  }, {});

  return (
    <div className="card timeline-card" style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden', borderRadius: '1.25rem' }}>
      <div style={{ 
        padding: '18px 24px', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        borderBottom: '1px solid var(--border-color)', 
        background: 'rgba(0,0,0,0.1)',
        minHeight: '80px'
      }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div style={{ 
            width: '40px', height: '40px', borderRadius: '12px', 
            background: 'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(16, 185, 129, 0.2)',
            border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <span style={{ fontSize: '20px' }}>⚡</span>
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: '800', color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>Daily Activity</div>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{todayDate}</div>
          </div>
        </div>
      </div>

      <div className="custom-scrollbar" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', padding: '24px 24px 24px 36px', position: 'relative' }}>
        {loading ? (
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
            <div className="shimmer" style={{ width: '100%', height: '100px', borderRadius: '12px' }}></div>
          </div>
        ) : todayTxs.length === 0 ? (
          <div style={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', gap: '10px' }}>
            <div style={{ fontSize: '32px', filter: 'grayscale(0.5)' }}>✨</div>
            <div style={{ fontSize: '13px', fontWeight: '500' }}>Clear for today!</div>
          </div>
        ) : (
          <div style={{ position: 'relative', flex: 1 }}>
            <div style={{ 
              position: 'absolute', left: '-16px', top: '4px', bottom: '4px', 
              width: '2px', background: 'linear-gradient(to bottom, var(--accent), var(--border-color))', 
              opacity: 0.3 
            }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {todayTxs.map((tx, idx) => {
                const { icon, color } = getIcon(tx.category);
                const type = (tx.type || '').toLowerCase();
                const isIncome = type.includes('inflow') || type.includes('income');
                const amt = Math.abs(tx.amount || 0);
                const amtIdr = Math.abs(tx.amount_idr || 0);
                const currency = tx.currency || 'IDR';

                return (
                  <div key={idx} style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <div style={{ 
                      position: 'absolute', left: '-20.5px', width: '7px', height: '7px', 
                      borderRadius: '50%', background: isIncome ? '#10b981' : '#f43f5e', 
                      border: '2px solid var(--bg-card)', zIndex: 1, marginTop: '14px',
                      boxShadow: `0 0 0 2px ${isIncome ? '#10b98120' : '#f43f5e20'}`
                    }} />

                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', minWidth: 0, paddingRight: '12px' }}>
                      <div style={{ 
                        width: '32px', height: '32px', borderRadius: '8px', 
                        background: `${color}15`, color: color,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0, marginTop: '2px'
                      }}>
                        {icon}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ 
                          fontSize: '13px', fontWeight: '700', color: 'var(--text-primary)', 
                          wordBreak: 'break-word', overflowWrap: 'anywhere'
                        }}>
                          {tx.description || tx.category}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '500' }}>
                          {tx.date === todayStr ? (tx.created_at ? new Date(tx.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today') : tx.date}
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ 
                        fontSize: '14px', fontWeight: '800', 
                        color: isIncome ? '#10b981' : '#f43f5e',
                        fontFamily: 'var(--font-mono)',
                      }}>
                        <PrivacyText value={`${isIncome ? '+' : '-'}${currency} ${Math.round(amt).toLocaleString()}`} />
                      </div>
                      {currency !== 'IDR' && (
                        <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '600', marginTop: '-2px' }}>
                          ≈ <PrivacyText value={`Rp ${Math.round(amtIdr).toLocaleString()}`} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Summary Footer */}
      {!loading && todayTxs.length > 0 && (
        <div style={{ 
          padding: '12px 24px', 
          background: 'rgba(255,255,255,0.02)', 
          borderTop: '1px solid rgba(255,255,255,0.05)',
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center' 
        }}>
          <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)' }}>TODAY'S SUMMARY</div>
          <div style={{ textAlign: 'right' }}>
            {Object.entries(totalByCurrency).map(([curr, val]) => (
              <div key={curr} style={{ fontSize: '13px', fontWeight: '800', color: val >= 0 ? '#10b981' : '#f43f5e' }}>
                <PrivacyText value={`${val >= 0 ? '+' : '-'}${curr} ${Math.round(Math.abs(val)).toLocaleString()}`} />
              </div>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 10px; }
      `}</style>
    </div>
  );
}
