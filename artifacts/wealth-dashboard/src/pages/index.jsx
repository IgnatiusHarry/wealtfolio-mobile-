import { useState, useEffect } from 'react';
import { useRouter } from '@/lib/next-shim/router';
import Head from '@/lib/next-shim/head';
import toast from 'react-hot-toast';
import supabase from '../lib/supabaseClient';
import { useTheme } from '../lib/theme';
import {
  LayoutDashboard, Lightbulb, Briefcase, TrendingUp,
  Coins, HeartPulse, Target, Sparkles, ArrowRightLeft,
  Receipt, Database, PlusCircle, DownloadCloud, Settings, LogOut, ChevronDown,
  Sun, Moon
} from 'lucide-react';
import NetWorthSummary from '../components/NetWorthSummary';
import AssetAllocationChart from '../components/AssetAllocationChart';
import CashByAccount from '../components/CashByAccount';
import PortfolioBreakdownWidget from '../components/PortfolioBreakdownWidget';
import PortfolioSnapshotWidget from '../components/PortfolioSnapshotWidget';
import CashFlowWidget from '../components/CashFlowWidget';
import dynamic from '@/lib/next-shim/dynamic';
import PortfolioDetail from '../components/PortfolioDetail';
import { useSettings } from '../lib/settings';
import { disableDemo } from '../lib/demoMode';

const DashboardGrid = dynamic(() => import('../components/DashboardGrid'), { ssr: false });

import AIChat from '../components/AIChat';
import AIChatPage from '../components/AIChatPage';
import StockRecommendation from '../components/StockRecommendation';
import SqlEditor from '../components/SqlEditor';
import TransactionForm from '../components/TransactionForm';
import ActivitiesPage from '../components/ActivitiesPage';
import GoalsPage from '../components/GoalsPage';
import InsightsPage from '../components/InsightsPage';
import HealthPage from '../components/HealthPage';
import IncomePage from '../components/IncomePage';
import SettingsPage from '../components/SettingsPage';
import ImportExportPage from '../components/ImportExportPage';
import FeesTrackerPage from '../components/FeesTrackerPage';
import TradingPage from '../components/TradingPage';

const SIDEBAR_GROUPS = [
  {
    title: 'General',
    items: [
      { id: 'dashboard', icon: <LayoutDashboard size={18} strokeWidth={2} />, label: 'Dashboard' },
      { id: 'insights', icon: <Lightbulb size={18} strokeWidth={2} />, label: 'Insights' },
      { id: 'activities', icon: <ArrowRightLeft size={18} strokeWidth={2} />, label: 'Activities' },
    ]
  },
  {
    title: 'Portfolio',
    items: [
      { id: 'portfolio', icon: <TrendingUp size={18} strokeWidth={2} />, label: 'Wealth Growth' },
      { id: 'income', icon: <Coins size={18} strokeWidth={2} />, label: 'Income & Yield' },
      { id: 'health', icon: <HeartPulse size={18} strokeWidth={2} />, label: 'Health Score' },
      { id: 'goals', icon: <Target size={18} strokeWidth={2} />, label: 'My Goals' },
    ]
  },
  {
    title: 'Analysis & Tools',
    items: [
      { id: 'assistant', icon: <Sparkles size={18} strokeWidth={2} />, label: 'AI Assistant' },
      { id: 'vibeTrading', icon: <TrendingUp size={18} strokeWidth={2} />, label: 'Vibe Agent' },
      { id: 'trading', icon: <Receipt size={18} strokeWidth={2} />, label: 'Trading Center' },
      { id: 'fees', icon: <Receipt size={18} strokeWidth={2} />, label: 'Fees Tracker' },
      { id: 'sql', icon: <Database size={18} strokeWidth={2} />, label: 'SQL Editor' },
    ]
  },
  {
    title: 'Data Management',
    items: [
      { id: 'transaction', icon: <PlusCircle size={18} strokeWidth={2} />, label: 'Add Transaction' },
      { id: 'import', icon: <DownloadCloud size={18} strokeWidth={2} />, label: 'Import / Export' },
    ]
  }
];

export default function Home() {
  const { theme, resolvedTheme, toggle } = useTheme();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [section, setSection] = useState('dashboard');
  const [rtCount, setRtCount] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [telegramAlert, setTelegramAlert] = useState({ hasIssue: false, detail: '' });
  const { settings, patchSetting } = useSettings();
  const privacyMode = settings.privacyMode;
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Removed redundant listener... handled by useSettings hook in other components
  // and by settings context here.

  useEffect(() => {
    if (privacyMode) document.body.classList.add('privacy-active');
    else document.body.classList.remove('privacy-active');
  }, [privacyMode]);

  useEffect(() => {
    const init = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      // A real signed-in account should never carry the demo flag; clear it so
      // their cookie never triggers demo data on the API.
      if (user) disableDemo();
      setUser(user);
      // Connectivity check — non-fatal, dashboard still loads if this fails
      try {
        const r = await fetch('/api/data?table=accounts&action=count');
        if (!r.ok) console.warn('DB connectivity check failed:', (await r.json()).error);
      } catch (e) {
        console.warn('DB connectivity check error:', e.message);
      }

      // Auto-calculate portfolio snapshots
      if (user?.id) {
        try {
          // First, backfill historical snapshots (only creates missing ones)
          await fetch('/api/portfolio-snapshot-backfill', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ days: 30 })
          }).catch(e => console.error('Backfill failed:', e));

          // Then calculate today's snapshot
          await fetch('/api/portfolio-snapshot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
          }).catch(e => console.error('Daily snapshot failed:', e));
        } catch (e) {
          console.error('Snapshot calculation failed:', e);
        }
      }

      setLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const ch = supabase.channel('global-rt')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        setRtCount(c => c + 1);
        toast.success('Data updated', { duration: 1800, id: 'rt' });
      })
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, []);

  useEffect(() => {
    if (!router.query.page) return;
    const p = String(router.query.page);
    if (p === 'holdings' || p === 'performance') {
      setSection('portfolio');
      return;
    }
    setSection(p);
  }, [router.query.page]);

  useEffect(() => {
    const deriveTelegramIssue = (statusJson) => {
      const diagnostics = statusJson?.diagnostics || {};
      const lastError = diagnostics.lastErrorReason || null;
      const lastHit = diagnostics.webhookLastHitAt ? new Date(diagnostics.webhookLastHitAt) : null;

      if (lastError) {
        return { hasIssue: true, detail: `Telegram webhook error: ${String(lastError).slice(0, 120)}` };
      }

      if (!lastHit || Number.isNaN(lastHit.getTime())) {
        return { hasIssue: false, detail: '' };
      }

      const minutesAgo = Math.max(0, Math.round((Date.now() - lastHit.getTime()) / 60000));
      if (minutesAgo > 30) {
        return { hasIssue: true, detail: `Telegram webhook stale (${minutesAgo}m since last hit)` };
      }

      return { hasIssue: false, detail: '' };
    };

    const fetchTelegramHealth = async () => {
      try {
        const res = await fetch('/api/telegram/status');
        if (!res.ok) return;
        const json = await res.json();
        setTelegramAlert(deriveTelegramIssue(json));
      } catch {
      }
    };

    fetchTelegramHealth();
    const id = setInterval(fetchTelegramHealth, 45000);
    return () => clearInterval(id);
  }, []);

  const navigateTo = (id) => {
    setSection(id);
    router.push('/?page=' + id, undefined, { shallow: true });
  };

  const handleLogout = async () => {
    const id = toast.loading('Logging out...');
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.clear(); // Ensure all cached data (goals, chat history, etc) is purged for the next user
    document.cookie = 'sb-dev-auth-token=; path=/; max-age=0';
    toast.success('See you later', { id });
    setTimeout(() => { window.location.href = '/login'; }, 800);
  };

  const userName = user?.email?.split('@')[0] || 'User';
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const curLabel = {
    dashboard: 'Dashboard', insights: 'Insights', activities: 'Transactions', assistant: 'AI Assistant',
    portfolio: 'Portfolio', goals: 'Goals', health: 'Health', income: 'Income',
    stocks: 'AI Analysis', transaction: 'Add Transaction', sql: 'SQL Editor', settings: 'Settings',
    trading: 'Trading', fees: 'Fees Tracker', import: 'Import / Export', vibeTrading: 'Vibe Agent'
  };

  const greeting = new Date().getHours() < 12 ? 'Good Morning' : new Date().getHours() < 17 ? 'Good Afternoon' : 'Good Evening';
  return (
    <>
      <Head>
        <title>WealthFolio — {curLabel[section] || 'Dashboard'}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <div className="app-layout">
        {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
        <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
          <div className="sidebar-brand">
            <div className="brand-icon">W</div>
            <div className="brand-text">WealthFolio</div>
            {rtCount > 0 && <div className="realtime-dot" title="Real-time syncing" />}
          </div>

          <nav className="sidebar-nav">
            {SIDEBAR_GROUPS.map((group, gIdx) => {
              const isCollapsed = collapsedGroups[group.title];
              return (
                <div key={gIdx} style={{ marginBottom: 8 }}>
                  <button
                    className="sidebar-category"
                    style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', paddingBottom: 12 }}
                    onClick={() => setCollapsedGroups(p => ({ ...p, [group.title]: !p[group.title] }))}
                  >
                    {group.title}
                    <ChevronDown size={14} className="opacity-50" style={{ transform: isCollapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 0.2s' }} />
                  </button>
                  <div style={{
                    display: 'flex', flexDirection: 'column', gap: 4,
                    overflow: 'hidden', transition: 'all 0.3s ease',
                    maxHeight: isCollapsed ? 0 : 500, opacity: isCollapsed ? 0 : 1
                  }}>
                    {group.items.map(item => (
                      <button key={item.id}
                        className={'nav-item' + (section === item.id ? ' active' : '')}
                        onClick={() => { navigateTo(item.id); setSidebarOpen(false); }}
                        title={item.label}>
                        <span className="nav-icon">{item.icon}</span>
                        <span className="nav-label">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </nav>

          <div className="sidebar-footer">
            <button className={'nav-item' + (section === 'settings' ? ' active' : '')}
              onClick={() => navigateTo('settings')} style={{ marginBottom: 8 }}
              title={telegramAlert.hasIssue ? telegramAlert.detail : 'Settings'}>
              <span className="nav-icon"><Settings size={18} strokeWidth={2} /></span>
              <span className="nav-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                Settings
                {telegramAlert.hasIssue ? (
                  <span style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#ef4444',
                    boxShadow: '0 0 0 3px rgba(239,68,68,0.18)',
                  }} />
                ) : null}
              </span>
            </button>
            <div className="user-profile">
              <div className="user-avatar">
                {(userName?.[0] || 'Q').toUpperCase()}
              </div>
              <div className="user-info">
                <div className="user-name">{userName}</div>
                <div className="user-email">{user?.email || 'WealthFolio@email.com'}</div>
              </div>
              <button className="btn-logout" onClick={handleLogout} title="Logout" style={{ width: 'auto', padding: '6px' }}>
                <LogOut size={18} strokeWidth={2} />
              </button>
            </div>
            <div style={{ padding: '4px 12px', fontSize: '9px', color: 'var(--text-muted)', textAlign: 'center', opacity: 0.6 }}>
              Logos by <a href="https://www.allinvestview.com/tools/ticker-logos/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>AllInvestView</a>
            </div>
          </div>
        </aside>

        <div className="main-content">
          <div className="topbar">
            <div className="topbar-left">
              <button className="hamburger-btn"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, color: 'var(--text-primary)' }}>
                ☰
              </button>
              <div>
                <div className="topbar-title">{curLabel[section] || 'Dashboard'}</div>
              </div>
            </div>
            <div className="topbar-right">
              <button onClick={() => patchSetting('privacyMode', !privacyMode)}
                title={privacyMode ? 'Show amounts' : 'Hide amounts'}
                style={{
                  height: 34, borderRadius: 17, padding: '0 12px',
                  background: privacyMode ? 'var(--accent-glow)' : 'var(--bg-card)',
                  border: `1px solid ${privacyMode ? 'transparent' : 'var(--border-color)'}`,
                  color: privacyMode ? 'var(--accent)' : 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                }}>
                {privacyMode ? 'Hidden' : 'Visible'}
              </button>

              {/* Theme Toggle */}
              <button onClick={toggle}
                title={`Theme: ${theme.toUpperCase()}`}
                style={{
                  width: 34, height: 34, borderRadius: 17,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                  transition: 'all 0.2s ease'
                }}>
                {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <div className="topbar-pill">{today}</div>
              <div className="topbar-pill" style={{
                background: 'var(--accent-green-soft)',
                borderColor: 'var(--accent-green)',
                color: 'var(--accent-green)',
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '4px 10px', fontSize: '11px', fontWeight: 600
              }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent-green)' }}></span>
                Live {rtCount > 0 && `(${rtCount})`}
              </div>
            </div>
          </div>

          <div className={`page-content ${privacyMode ? 'privacy-blur' : ''}`}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Loading WealthFolio...</div>
                <div style={{ fontSize: 11 }}>Connecting to Supabase</div>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '60px 0' }}>
                <div style={{ color: 'var(--accent-red)', fontWeight: 600, marginBottom: 14, fontSize: 13 }}>{error}</div>
                <button onClick={() => window.location.reload()} className="btn-indigo">
                  Retry
                </button>
              </div>
            ) : (
              <>
                {section === 'dashboard' && (
                  <>
                    <div className="welcome-header" style={{ marginBottom: '16px' }}>
                      <h1 className="welcome-title">{greeting}, Harry</h1>
                      <p className="welcome-subtitle">{today}</p>
                    </div>

                    <DashboardGrid />

                    <div className="quick-actions-grid">
                      {[
                        { icon: <PlusCircle size={24} />, label: 'Add Transaction', id: 'transaction' },
                        { icon: <Sparkles size={24} />, label: 'AI Assistant', id: 'assistant' },
                        { icon: <DownloadCloud size={24} />, label: 'Import Assets', id: 'import' },
                        { icon: <Database size={24} />, label: 'SQL Editor', id: 'sql' },
                      ].map(q => (
                        <button key={q.id} className="quick-action-card" onClick={() => navigateTo(q.id)}>
                          <div className="action-icon">{q.icon}</div>
                          <div className="action-label">{q.label}</div>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {section === 'portfolio' && <PortfolioDetail />}
                {section === 'goals' && <GoalsPage />}
                {section === 'insights' && <InsightsPage />}
                {section === 'health' && <HealthPage />}
                {section === 'trading' && <TradingPage />}
                {section === 'fees' && <FeesTrackerPage />}
                {section === 'import' && <ImportExportPage />}
                {section === 'income' && <IncomePage />}
                {section === 'activities' && <ActivitiesPage />}
                {section === 'stocks' && <StockRecommendation />}
                {section === 'assistant' && <AIChatPage />}
                {section === 'transaction' && <TransactionForm />}
                {section === 'sql' && <SqlEditor />}
                {section === 'vibeTrading' && (
                  <div style={{ height: 'calc(100vh - 120px)', margin: '-24px', position: 'relative' }}>
                    <iframe 
                      src="https://trading.ignatiusharry.my.id"
                      width="100%"
                      height="100%"
                      style={{ border: 'none' }}
                      title="Vibe-Trading"
                      allow="clipboard-read; clipboard-write; microphone; camera"
                    />
                  </div>
                )}
                {section === 'settings' && <SettingsPage />}
              </>
            )}
          </div>
        </div>
      </div>
      <AIChat />
      {/* Mobile Bottom Navigation */}
      <div className="mobile-nav">
        <div className="mobile-nav-items">
          {[
            { id: 'dashboard', icon: <LayoutDashboard size={20} strokeWidth={2} />, label: 'Home' },
            { id: 'insights', icon: <Lightbulb size={20} strokeWidth={2} />, label: 'Insights' },
            { id: 'portfolio', icon: <TrendingUp size={20} strokeWidth={2} />, label: 'Wealth' },
            { id: 'activities', icon: <ArrowRightLeft size={20} strokeWidth={2} />, label: 'Activity' },
            { id: 'more', icon: <ChevronDown size={20} strokeWidth={2} />, label: 'More' },
          ].map(item => (
            <button key={item.id}
              className={'mobile-nav-item' + (section === item.id ? ' active' : '')}
              onClick={() => {
                if (item.id === 'more') setShowMoreMenu(!showMoreMenu);
                else { navigateTo(item.id); setShowMoreMenu(false); }
              }}>
              <span className="nav-icon">{item.icon}</span>
              <span className="mobile-nav-label">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {showMoreMenu && (
        <>
          <div onClick={() => setShowMoreMenu(false)} style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            zIndex: 250, backdropFilter: 'blur(4px)',
          }} />
          <div style={{
            position: 'fixed', left: 0, right: 0, bottom: 52, zIndex: 1100,
            background: 'rgba(255,255,255,0.95)',
            backdropFilter: 'blur(24px)',
            borderTop: '1px solid var(--border-color)',
            borderRadius: '24px 24px 0 0', padding: '16px 12px 24px',
            maxHeight: '75vh', overflowY: 'auto',
          }}>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--border-color)', margin: '0 auto' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {[
                { id: 'assistant', icon: <Sparkles size={24} strokeWidth={2} />, label: 'Analysis' },
                { id: 'portfolio', icon: <Briefcase size={24} strokeWidth={2} />, label: 'Portfolio' },
                { id: 'trading', icon: <ArrowRightLeft size={24} strokeWidth={2} />, label: 'Trading' },
                { id: 'goals', icon: <Target size={24} strokeWidth={2} />, label: 'Goals' },
                { id: 'health', icon: <HeartPulse size={24} strokeWidth={2} />, label: 'Health' },
                { id: 'income', icon: <Coins size={24} strokeWidth={2} />, label: 'Income' },
                { id: 'fees', icon: <Receipt size={24} strokeWidth={2} />, label: 'Fees' },
                { id: 'transaction', icon: <PlusCircle size={24} strokeWidth={2} />, label: 'Add Tx' },
                { id: 'import', icon: <DownloadCloud size={24} strokeWidth={2} />, label: 'Import' },
                { id: 'sql', icon: <Database size={24} strokeWidth={2} />, label: 'SQL' },
                { id: 'settings', icon: <Settings size={24} strokeWidth={2} />, label: 'Settings' },
              ].map(item => (
                <button key={item.id}
                  onClick={() => { navigateTo(item.id); setShowMoreMenu(false); }}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                    padding: '16px 8px', borderRadius: '16px', border: '1px solid var(--border-color)',
                    background: section === item.id ? 'var(--accent-glow)' : 'var(--bg-card)',
                    cursor: 'pointer',
                  }}>
                  <span style={{ color: section === item.id ? 'var(--accent)' : 'var(--text-muted)' }}>{item.icon}</span>
                  <span style={{
                    fontSize: 10, fontWeight: 600, fontFamily: 'Inter',
                    color: section === item.id ? 'var(--accent)' : 'var(--text-secondary)',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                  }}>
                    {item.label}
                    {item.id === 'settings' && telegramAlert.hasIssue ? (
                      <span style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: '#ef4444',
                      }} />
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
