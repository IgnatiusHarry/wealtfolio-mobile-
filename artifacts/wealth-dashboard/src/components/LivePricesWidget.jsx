// components/LivePricesWidget.jsx — Live prices for the user's own holdings + watchlist
import { useState, useEffect, useRef } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import PrivacyText from './PrivacyText';

const fmtIdr = (v) => `Rp ${Math.round(v || 0).toLocaleString('id-ID')}`;
const fmtIdrShort = (v) => {
  const a = Math.abs(v || 0);
  const s = (v || 0) < 0 ? '-' : '';
  if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toFixed(2) + ' M';
  if (a >= 1e6) return s + 'Rp ' + (a / 1e6).toFixed(1) + ' jt';
  if (a >= 1e3) return s + 'Rp ' + (a / 1e3).toFixed(0) + ' rb';
  return s + 'Rp ' + Math.round(a).toLocaleString('id-ID');
};
const fmtNative = (v, ccy) => {
  if (!ccy || ccy === 'IDR') return fmtIdrShort(v);
  return `${ccy} ${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
};

function Pct({ value }) {
  const up = (value || 0) >= 0;
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color: up ? 'var(--accent-green)' : 'var(--accent-red)' }}>
      {up ? '▲' : '▼'} {Math.abs(value || 0).toFixed(2)}%
    </span>
  );
}

const ASSET_DOT = {
  'US Stocks': '#6366f1', 'ID Stocks': '#06b6d4', 'Crypto': '#f59e0b',
  'Bonds': '#10b981', 'Mutual Fund': '#a855f7',
};

export default function LivePricesWidget() {
  const [tab, setTab] = useState('holdings');
  const [holdings, setHoldings] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState(null);

  const reqRef = useRef(0);

  const load = async () => {
    const myReq = ++reqRef.current;
    setLoading(true);
    try {
      const [pRes, wRes] = await Promise.all([
        fetch('/api/prices'),
        fetch('/api/stocks?action=watchlist'),
      ]);
      if (myReq !== reqRef.current) return; // superseded by a newer request / unmounted
      if (pRes.ok) {
        const p = await pRes.json();
        if (myReq !== reqRef.current) return;
        const rows = (p.portfolio || [])
          .map((r) => ({
            symbol: r.symbol,
            name: r.asset_name,
            type: r.asset_type,
            qty: r.quantity,
            value: r.current_value_idr,
            changePct: r.change_pct ?? 0,
            pnl: r.unrealized_pnl_idr,
          }))
          .sort((a, b) => (b.value || 0) - (a.value || 0));
        setHoldings(rows);
        if (p.updated) setUpdated(new Date(p.updated));
      }
      if (wRes.ok) {
        const w = await wRes.json();
        if (myReq !== reqRef.current) return;
        setWatchlist(w.watchlist || []);
      }
    } catch (e) {
      if (myReq === reqRef.current) console.error('LivePricesWidget load error:', e);
    } finally {
      if (myReq === reqRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => { reqRef.current++; clearInterval(id); };
  }, []);

  const updatedLabel = updated
    ? updated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-card)', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 10,
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 15px rgba(16, 185, 129, 0.3)',
          }}>
            <Activity size={16} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)' }}>Harga Live</div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>Diperbarui {updatedLabel}</div>
          </div>
        </div>
        <button
          onClick={load}
          title="Refresh"
          style={{
            background: 'var(--bg-main)', border: '1px solid var(--border-color)',
            color: 'var(--text-muted)', borderRadius: 8, padding: 6, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <RefreshCw size={13} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, padding: '10px 14px 0', flexShrink: 0 }}>
        {[
          { id: 'holdings', label: `Portofolio (${holdings.length})` },
          { id: 'watchlist', label: `Watchlist (${watchlist.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              flex: 1, padding: '7px 10px', borderRadius: 10, fontSize: 11, fontWeight: 700, cursor: 'pointer',
              border: `1px solid ${tab === t.id ? 'transparent' : 'var(--border-color)'}`,
              background: tab === t.id ? 'var(--accent-glow)' : 'var(--bg-main)',
              color: tab === t.id ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="lp-scroll" style={{ flex: 1, overflowY: 'auto', padding: '10px 14px 14px' }}>
        {loading && holdings.length === 0 && watchlist.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Memuat harga...</div>
        ) : tab === 'holdings' ? (
          holdings.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Belum ada aset di portofolio.</div>
          ) : (
            holdings.map((h) => (
              <div key={h.symbol} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: ASSET_DOT[h.type] || 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{h.symbol}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
                      {Number(h.qty || 0).toLocaleString('id-ID')} unit · {h.type}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}><PrivacyText value={fmtIdrShort(h.value)} /></div>
                  <Pct value={h.changePct} />
                </div>
              </div>
            ))
          )
        ) : watchlist.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Watchlist masih kosong.</div>
        ) : (
          watchlist.map((w) => (
            <div key={w.symbol} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{w.symbol}</div>
                {w.sentiment?.label ? (
                  <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>{w.sentiment.label}</div>
                ) : null}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{fmtNative(w.price, w.currency)}</div>
                <Pct value={w.changePct} />
              </div>
            </div>
          ))
        )}
      </div>

      <style jsx>{`
        .lp-scroll::-webkit-scrollbar { width: 4px; }
        .lp-scroll::-webkit-scrollbar-track { background: transparent; }
        .lp-scroll::-webkit-scrollbar-thumb { background: var(--border-color); border-radius: 10px; }
        :global(.spin) { animation: lp-spin 0.8s linear infinite; }
        @keyframes lp-spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
