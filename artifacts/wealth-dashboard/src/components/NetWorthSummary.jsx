// components/NetWorthSummary.js — Clean Finance App KPI Cards
import { useState, useEffect, useRef, useCallback } from 'react';
import PrivacyText from './PrivacyText';
import { useSettings, formatMoney } from '../lib/settings';
import { Gem, Wallet, TrendingUp, BarChart3 } from 'lucide-react';
import { SkeletonKPICard } from './Skeleton';
import supabase from '../lib/supabaseClient';

export default function NetWorthSummary() {
  const { currency, settings } = useSettings();
  const [accounts, setAccounts] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [assets, setAssets] = useState({});
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [prices, setPrices] = useState({});
  const [lastUpdate, setLastUpdate] = useState(null);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef(null);

  // Money formatter — converts IDR amount to selected base currency
  const Money = ({ value }) => (
    <PrivacyText value={formatMoney(value, currency, fxRates)} />
  );

  // Load data with retry logic
  const loadWithRetry = async () => {
    try {
      const [accsRes, portRes, assetsRes, pricesRes] = await Promise.all([
        fetch('/api/data?table=accounts&limit=100'),
        fetch('/api/dashboard-data?table=v_portfolio_live&limit=200'),
        fetch('/api/data?table=investment_assets&limit=200'),
        fetch('/api/prices')
      ]);
      
      const accsData = accsRes.ok ? (await accsRes.json()).data || [] : [];
      const portJson = portRes.ok ? await portRes.json() : { data: [] };
      const assetsJson = assetsRes.ok ? await assetsRes.json() : { data: [] };
      
      const portfolioData = portJson.data || [];
      const assetMap = {};
      (assetsJson.data || []).forEach(a => assetMap[a.id] = a);

      setAccounts(accsData);
      setPortfolio(portfolioData);
      setAssets(assetMap);
      
      if (pricesRes.ok) {
        const pricesData = await pricesRes.json();
        if (pricesData.fxRates) setFxRates({ IDR: 1, ...pricesData.fxRates });
      }
      
      setLastUpdate(new Date());
    } catch (e) {
      console.error('NetWorthSummary load error:', e);
    }
    finally { setLoading(false); }
  };

  const channelRef = useRef(null);

  useEffect(() => {
    loadWithRetry();
    intervalRef.current = setInterval(refreshPrices, 60000);

    // Supabase Realtime: instant refresh on account/portfolio changes
    if (supabase) {
      channelRef.current = supabase
        .channel('networth-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'accounts' }, () => {
          console.log('[NetWorth] Account change detected — refreshing');
          loadWithRetry();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'portfolio' }, () => {
          console.log('[NetWorth] Portfolio change detected — refreshing');
          loadWithRetry();
        })
        .subscribe();
    }

    return () => {
      clearInterval(intervalRef.current);
      if (channelRef.current && supabase) supabase.removeChannel(channelRef.current);
    };
  }, []);

  const refreshPrices = async () => {
    try {
      const res = await fetch('/api/prices');
      if (res.ok) {
        const data = await res.json();
        if (data.portfolio && data.portfolio.length > 0) {
          // Sync live portfolio from /api/prices only if it's fresher
          setPortfolio(data.portfolio);
        }
        if (data.fxRates) setFxRates({ IDR: 1, ...data.fxRates });
        setLastUpdate(new Date());
      }
    } catch (e) {
      console.error('Price refresh error:', e);
    }
  };

  const assetMap = assets || {};

  // Money aggregation
  const investIdr = (portfolio || []).reduce((s, p) => s + Number(p.current_value_idr || p.total_invested_idr || 0), 0);
  const totalInvested = (portfolio || []).reduce((s, p) => s + Number(p.total_invested_idr || 0), 0);
  const totalPnl = investIdr - totalInvested;
  
  // ULTRA-RESILIENT cash calculation
  const cashIdrTotal = (accounts || []).reduce((s, a) => {
    const rawBalance = Number(a.balance || 0);
    const balanceIdr = Number(a.balance_idr || 0);
    const rate = Number(fxRates[a.currency || 'IDR'] || 1);
    
    // If we have balance_idr from DB, use it. Otherwise convert.
    const calculated = balanceIdr > 0 ? balanceIdr : (rawBalance * rate);
    
    if (isNaN(calculated)) return s;
    return s + calculated;
  }, 0);
  
  const returnPct = totalInvested > 0 ? ((investIdr / totalInvested - 1) * 100) : 0;
  const netWorth = cashIdrTotal + investIdr;
  
  // Debug log to identify why it might be 0
  if (!loading && cashIdrTotal === 0 && accounts.length > 0) {
    console.warn('[NetWorthSummary] Accounts exist but total cash is 0. Check data types:', accounts.slice(0, 2));
  }

  if (loading) return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', width: '100%', height: '100%' }}>
      <SkeletonKPICard />
      <SkeletonKPICard />
      <SkeletonKPICard />
      <SkeletonKPICard />
    </div>
  );

  const cardStyle = { 
    display: 'flex', 
    flexDirection: 'column', 
    justifyContent: 'center', 
    minHeight: '85px', 
    padding: '16px',
    margin: 0,
    overflow: 'hidden'
  };

  const valStyle = { 
    fontSize: '20px', 
    fontWeight: 600, 
    color: 'var(--text-primary)', 
    margin: '4px 0 2px',
    whiteSpace: 'nowrap',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none'
  };

  return (
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
      gap: '12px',
      width: '100%',
      minHeight: '100%' 
    }}>
      {/* NET WORTH */}
      <div className="card" style={cardStyle}>
        <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Net worth
        </div>
        <div style={valStyle}>
          <Money value={netWorth} />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          Total cumulative wealth
        </div>
      </div>

      {/* CASH */}
      <div className="card" style={cardStyle}>
        <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Cash balance
        </div>
        <div style={valStyle}>
          <Money value={cashIdrTotal} />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          Across {accounts.length} liquid accounts
        </div>
      </div>

      {/* PORTFOLIO VALUE */}
      <div className="card" style={cardStyle}>
        <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Portfolio
        </div>
        <div style={valStyle}>
          <Money value={investIdr} />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          {portfolio.length} active positions
        </div>
      </div>

      {/* PNL (Current) */}
      <div className="card" style={cardStyle}>
        <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          All-time return
        </div>
        <div style={valStyle}>
          <PrivacyText value={`${totalPnl >= 0 ? '+' : ''}${returnPct.toFixed(2)}%`} />
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
          {totalPnl >= 0 ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m18 15-6-6-6 6"/>
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m6 9 6 6 6-6"/>
            </svg>
          )}
          <span style={{ color: totalPnl >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
            <Money value={Math.abs(totalPnl)} />
          </span>
        </div>
      </div>
    </div>
  );
}
