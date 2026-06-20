import React, { useEffect, useRef, useState } from 'react';
import { Settings, Plus, X, Search, GripVertical } from 'lucide-react';
import { useTheme } from '../lib/theme';

const DEFAULT_SYMBOLS = [
  { s: "NASDAQ:AAPL", d: "Apple Inc." },
  { s: "NASDAQ:TSLA", d: "Tesla, Inc." },
  { s: "NASDAQ:NVDA", d: "NVIDIA Corporation" },
  { s: "IDX:BBCA", d: "Bank Central Asia" },
  { s: "IDX:JSMR", d: "Jasa Marga (Persero)" },
  { s: "IDX:BNBR", d: "Bakrie & Brothers" },
  { s: "BINANCE:BTCUSDT", d: "Bitcoin" },
  { s: "AMEX:VOO", d: "Vanguard S&P 500" }
];

export default function TradingViewWidget() {
  const container = useRef();
  const { resolvedTheme } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [watchlist, setWatchlist] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const isDark = resolvedTheme === 'dark';

  // Load watchlist from local storage or use defaults
  useEffect(() => {
    const saved = localStorage.getItem('wealthfolio_watchlist');
    if (saved) {
      try { setWatchlist(JSON.parse(saved)); } catch (e) { setWatchlist(DEFAULT_SYMBOLS); }
    } else {
      setWatchlist(DEFAULT_SYMBOLS);
    }
  }, []);

  // Effect to inject TradingView script whenever watchlist changes or theme changes
  useEffect(() => {
    if (watchlist.length === 0 || isEditing) return;

    // Clear previous widget
    if (container.current) container.current.innerHTML = '';

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      "width": "100%",
      "height": "100%",
      "symbolsGroups": [
        {
          "name": "My Stocks",
          "originalName": "Indices",
          "symbols": watchlist.map(item => ({ name: item.s, displayName: item.d }))
        }
      ],
      "showSymbolLogo": true,
      "colorTheme": isDark ? "dark" : "light",
      "isTransparent": false,
      "locale": "en",
      "backgroundColor": isDark ? "#000000" : "#ffffff"
    });
    container.current.appendChild(script);
  }, [watchlist, isEditing, isDark]);

  const saveWatchlist = (newList) => {
    setWatchlist(newList);
    localStorage.setItem('wealthfolio_watchlist', JSON.stringify(newList));
  };

  const addSymbol = () => {
    if (!searchQuery) return;
    const s = searchQuery.trim().toUpperCase();
    const newSymbol = { s, d: s };
    const newList = [...watchlist, newSymbol];
    saveWatchlist(newList);
    setSearchQuery('');
  };

  const removeSymbol = (idx) => {
    const newList = watchlist.filter((_, i) => i !== idx);
    saveWatchlist(newList);
  };

  const moveItem = (idx, direction) => {
    const newList = [...watchlist];
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= newList.length) return;
    const temp = newList[idx];
    newList[idx] = newList[targetIdx];
    newList[targetIdx] = temp;
    saveWatchlist(newList);
  };

  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  return (
    <div style={{ 
      height: '100%', display: 'flex', flexDirection: 'column', 
      background: 'var(--bg-card)', 
      color: 'var(--text-primary)', 
      borderRadius: '1.25rem', overflow: 'hidden',
      border: '1px solid var(--border-color)',
      position: 'relative'
    }}>
      {/* Header - Matching AINotificationWidget style */}
      <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.1)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 10,
            background: 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 15px rgba(14, 165, 233, 0.3)'
          }}>
            <span style={{ fontSize: 16 }}>📈</span>
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.01em' }}>Market Watch</div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{today}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button 
            onClick={() => setIsEditing(!isEditing)}
            style={{ 
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', 
              color: isEditing ? 'var(--accent-red)' : 'var(--text-muted)', 
              borderRadius: 8, padding: 6,
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
            }}
          >
            {isEditing ? <X size={13} /> : <Settings size={13} />}
          </button>
        </div>
      </div>

      {/* Search Bar - only in edit mode */}
      {isEditing && (
        <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ 
            background: 'rgba(255,255,255,0.04)', borderRadius: '10px', padding: '6px 12px',
            display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid rgba(255,255,255,0.08)'
          }}>
            <Search size={14} color="var(--text-muted)" />
            <input 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addSymbol()}
              placeholder="Add sym (e.g. IDX:BBCA)"
              style={{ 
                background: 'none', border: 'none', color: 'var(--text-primary)', fontSize: '11px', 
                outline: 'none', width: '100%', fontWeight: '500'
              }}
            />
          </div>
        </div>
      )}

      {/* Content Area */}
      <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: isEditing ? '10px' : '0' }}>
        {isEditing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingBottom: '20px' }}>
            {watchlist.map((item, idx) => (
              <div key={idx} style={{ 
                background: 'rgba(255,255,255,0.03)', padding: '10px 12px', borderRadius: '12px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                border: '1px solid rgba(255,255,255,0.05)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <button disabled={idx === 0} onClick={() => moveItem(idx, -1)}
                      style={{ background: 'none', border: 'none', padding: 0, opacity: idx === 0 ? 0.1 : 0.6, cursor: 'pointer' }}>
                       <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
                    </button>
                    <button disabled={idx === watchlist.length - 1} onClick={() => moveItem(idx, 1)}
                      style={{ background: 'none', border: 'none', padding: 0, opacity: idx === watchlist.length - 1 ? 0.1 : 0.6, cursor: 'pointer' }}>
                       <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </button>
                  </div>
                  <div>
                    <div style={{ fontWeight: '700', fontSize: '12px', color: 'var(--text-primary)' }}>{item.s}</div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{item.d}</div>
                  </div>
                </div>
                <X size={14} color="var(--accent-red)" style={{ cursor: 'pointer', opacity: 0.8 }} onClick={() => removeSymbol(idx)} />
              </div>
            ))}
            <div style={{ padding: '10px', textAlign: 'center' }}>
               <button onClick={() => setIsEditing(false)}
                style={{ background: 'var(--accent)', border: 'none', color: '#fff', padding: '7px 24px', borderRadius: '20px', fontWeight: '800', fontSize: '11px', cursor: 'pointer' }}>
                 Done
               </button>
            </div>
          </div>
        ) : (
          <div ref={container} style={{ height: '100%', width: '100%' }} />
        )}
      </div>

      {/* Footer - only if not editing */}
      {!isEditing && (
        <div style={{ padding: '8px 14px', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.1)', flexShrink: 0 }}>
          <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: '600' }}>DATA POWERED BY TRADINGVIEW</div>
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
