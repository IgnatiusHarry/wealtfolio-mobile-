// components/TradingPage.js — Open positions and trade matching
import { useState, useEffect } from 'react';
import PrivacyText from './PrivacyText';

export default function TradingPage() {
  const [portfolio, setPortfolio] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [assets, setAssets] = useState([]);
  const [tradeMatch, setTradeMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('pnl');
  const [view, setView] = useState('open');

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, tRes, aRes, mRes] = await Promise.all([
          fetch('/api/data?table=v_portfolio_live&limit=300'),
          fetch('/api/data?table=investment_transactions&limit=1000&order=created_at&asc=false&select=*,investment_assets(symbol,asset_name)'),
          fetch('/api/data?table=investment_assets&limit=300'),
          fetch('/api/trade-matches'),
        ]);

        setPortfolio(pRes.ok ? (await pRes.json()).data || [] : []);
        setTransactions(tRes.ok ? (await tRes.json()).data || [] : []);
        setAssets(aRes.ok ? (await aRes.json()).data || [] : []);
        if (mRes.ok) setTradeMatch(await mRes.json());
      } catch (e) {
        console.error('TradingPage load error:', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));

  const openTrades = portfolio
    .map((p) => {
      const asset = assetMap[p.asset_id] || {};
      const symbol = asset.symbol || p.symbol || 'N/A';
      const entryPrice = p.avg_price || 0;
      const currentPrice = p.current_price || entryPrice;
      const qty = p.quantity || 0;
      const invested = p.total_invested_idr || (qty * entryPrice) || 0;
      const currentValue = p.current_value_idr || (qty * currentPrice) || 0;
      const pnl = p.unrealized_pnl_idr || (currentValue - invested) || 0;
      const pnlPct = invested > 0 ? ((currentValue / invested - 1) * 100) : 0;

      const buyTx = transactions.find((t) => {
        const tSym = (t.investment_assets?.symbol || t.symbol || '').toUpperCase();
        return tSym === symbol.toUpperCase() && (t.type || '').toLowerCase() === 'buy';
      });
      const daysHeld = buyTx?.created_at
        ? Math.max(0, Math.floor((Date.now() - new Date(buyTx.created_at).getTime()) / 86400000))
        : null;

      return {
        id: p.id,
        symbol,
        name: asset.asset_name || p.asset_name || symbol,
        qty,
        entryPrice,
        currentPrice,
        invested,
        currentValue,
        pnl,
        pnlPct,
        currency: p.currency || asset.currency || 'IDR',
        daysHeld,
      };
    })
    .sort((a, b) => {
      if (sortBy === 'pnl') return b.pnl - a.pnl;
      if (sortBy === 'pnlPct') return b.pnlPct - a.pnlPct;
      return b.currentValue - a.currentValue;
    });

  const matches = tradeMatch?.matches || [];
  const stats = tradeMatch?.stats || {};
  const totalUnrealized = openTrades.reduce((s, t) => s + t.pnl, 0);
  const totalValue = openTrades.reduce((s, t) => s + t.currentValue, 0);

  if (loading) {
    return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Loading trading data...</div>;
  }

  return (
    <div>
      <div className="kpi-row mb-3">
        <div className="kpi-card">
          <div className="kpi-label">Open Positions</div>
          <div className="kpi-value">{openTrades.length}</div>
          <div className="kpi-sub"><PrivacyText value={`Rp ${Math.round(totalValue).toLocaleString()}`} /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Unrealized P&L</div>
          <div className={`kpi-value ${totalUnrealized >= 0 ? 'text-success' : 'text-danger'}`}>
            {totalUnrealized >= 0 ? '+' : ''}<PrivacyText value={`Rp ${Math.round(totalUnrealized).toLocaleString()}`} />
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Win Rate</div>
          <div className="kpi-value" style={{ color: (stats.winRate || 0) >= 50 ? 'var(--accent-green)' : 'var(--accent-orange)' }}>
            {(stats.winRate || 0).toFixed(0)}%
          </div>
          <div className="kpi-sub">{stats.wins || 0}/{stats.total || 0} trades</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Realized P&L</div>
          <div className={`kpi-value ${(stats.totalRealized || 0) >= 0 ? 'text-success' : 'text-danger'}`}>
            {(stats.totalRealized || 0) >= 0 ? '+' : ''}<PrivacyText value={`Rp ${Math.round(stats.totalRealized || 0).toLocaleString()}`} />
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="tab-group" style={{ marginBottom: 0 }}>
            {[
              { id: 'open', label: 'Open Positions' },
              { id: 'history', label: 'Trade History' },
              { id: 'matched', label: 'Matched Trades' },
            ].map((v) => (
              <button key={v.id} onClick={() => setView(v.id)} className={`tab-btn ${view === v.id ? 'active' : ''}`}>
                {v.label}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <option value="pnl">Sort: P&L</option>
            <option value="pnlPct">Sort: P&L %</option>
            <option value="value">Sort: Position Value</option>
          </select>
        </div>
      </div>

      {view === 'open' ? (
        <div className="card">
          <div className="section-title">Open Positions</div>
          {openTrades.length === 0 ? (
            <div className="text-center text-muted p-6">No open positions available.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ minWidth: '800px' }}>
                <thead>
                  <tr>
                    {['Asset', 'Qty', 'Entry', 'Current', 'Value', 'P&L', 'P&L %', 'Days Held'].map((h, i) => (
                      <th key={h} style={{ textAlign: i === 0 ? 'left' : 'right', padding: '12px 8px' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {openTrades.map((t, i) => (
                    <tr key={t.id || i}>
                      <td style={{ padding: '12px 8px' }}>
                        <div className="font-bold" style={{ fontSize: '13px' }}>{t.name}</div>
                        <div className="text-xs text-muted font-mono" style={{ opacity: 0.7 }}>{t.symbol}</div>
                      </td>
                      <td className="font-mono text-right" style={{ padding: '12px 8px' }}>{t.qty.toLocaleString()}</td>
                      <td className="font-mono text-right" style={{ padding: '12px 8px' }}>{Math.round(t.entryPrice).toLocaleString()}</td>
                      <td className="font-mono text-right" style={{ padding: '12px 8px' }}>{Math.round(t.currentPrice).toLocaleString()}</td>
                      <td className="font-mono font-bold text-right" style={{ padding: '12px 8px' }}>
                        <PrivacyText value={`Rp ${Math.round(t.currentValue).toLocaleString()}`} />
                      </td>
                      <td className={`font-mono font-bold text-right ${t.pnl >= 0 ? 'text-success' : 'text-danger'}`} style={{ padding: '12px 8px' }}>
                        {t.pnl >= 0 ? '+' : ''}<PrivacyText value={`Rp ${Math.round(t.pnl).toLocaleString()}`} />
                      </td>
                      <td className="text-right" style={{ padding: '12px 8px' }}>
                        <span className="badge" style={{
                          background: t.pnlPct >= 0 ? 'var(--accent-green-soft)' : 'var(--accent-red-soft)',
                          color: t.pnlPct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                          padding: '2px 8px', borderRadius: '4px', fontSize: '11px'
                        }}>
                          {t.pnlPct >= 0 ? '+' : ''}{t.pnlPct.toFixed(2)}%
                        </span>
                      </td>
                      <td className="text-xs text-muted text-right font-mono" style={{ padding: '12px 8px' }}>
                        {t.daysHeld === null ? '-' : `${t.daysHeld}d`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {view === 'history' ? (
        <div className="card">
          <div className="section-title">Trade History</div>
          {transactions.filter((t) => ['buy', 'sell'].includes((t.type || '').toLowerCase())).length === 0 ? (
            <div className="text-center text-muted p-6">No trade history found.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    {['Date', 'Type', 'Emiten', 'Qty', 'Price', 'Broker', 'Total'].map((h, i) => (
                      <th key={h} style={{ textAlign: i === 0 || i === 2 || i === 5 ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions
                    .filter((t) => ['buy', 'sell'].includes((t.type || '').toLowerCase()))
                    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                    .slice(0, 100)
                    .map((t, i) => {
                      const asset = t.investment_assets || {};
                      const emitenName = asset.asset_name || asset.symbol || '-';
                      const isBuy = (t.type || '').toLowerCase() === 'buy';
                      return (
                        <tr key={t.id || i}>
                          <td className="font-mono text-xs" style={{ whiteSpace: 'nowrap' }}>
                            {t.created_at ? new Date(t.created_at).toLocaleDateString('id-ID') : '-'}
                          </td>
                          <td>
                            <span className="badge" style={{
                              background: isBuy ? 'var(--accent-green-soft)' : 'var(--accent-red-soft)',
                              color: isBuy ? 'var(--accent-green)' : 'var(--accent-red)',
                              fontSize: '9px', padding: '2px 6px'
                            }}>
                              {(t.type || '').toUpperCase()}
                            </span>
                          </td>
                          <td className="font-bold">{emitenName}</td>
                          <td className="font-mono text-right">{Number(t.quantity || 0).toLocaleString()}</td>
                          <td className="font-mono text-right">{Number(t.price || 0).toLocaleString()}</td>
                          <td className="text-xs text-muted">{t.broker || '-'}</td>
                          <td className="font-mono font-bold text-right">
                            <PrivacyText value={`Rp ${Math.round(t.total_idr || t.total || 0).toLocaleString()}`} />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {view === 'matched' ? (
        <div className="card">
          <div className="section-title">Matched Trades (FIFO)</div>
          {matches.length === 0 ? (
            <div className="text-center text-muted p-6">No matched trades yet. Matching requires both buy and sell transactions for the same symbol.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    {['Symbol', 'Buy Date', 'Sell Date', 'Qty', 'P&L', 'P&L %'].map((h) => (
                      <th key={h} style={{ textAlign: h === 'Symbol' ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matches.map((t, i) => (
                    <tr key={i}>
                      <td>
                        <div className="font-bold">{t.assetName || t.symbol}</div>
                        <div className="text-xs text-muted font-mono" style={{ opacity: 0.7 }}>{t.symbol} • {t.broker}</div>
                      </td>
                      <td className="font-mono text-xs">{t.buyDate ? new Date(t.buyDate).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="font-mono text-xs">{t.sellDate ? new Date(t.sellDate).toLocaleDateString('id-ID') : '-'}</td>
                      <td className="font-mono text-right">{t.qty.toLocaleString()}</td>
                      <td className={`font-mono font-bold text-right ${t.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                        {t.pnl >= 0 ? '+' : ''}<PrivacyText value={`Rp ${Math.round(t.pnl).toLocaleString()}`} />
                      </td>
                      <td className="text-right">
                        <span className="badge" style={{
                          background: t.pnl >= 0 ? 'var(--accent-green-soft)' : 'var(--accent-red-soft)',
                          color: t.pnl >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                        }}>
                          {t.pnlPct >= 0 ? '+' : ''}{t.pnlPct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(stats.bySymbol || []).length > 0 ? (
            <div className="mt-4">
              <div className="section-title">By Symbol</div>
              {(stats.bySymbol || []).map((s, i) => (
                <div key={i} className="flex justify-between items-center text-xs" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span className="font-bold font-mono">{s.symbol}</span>
                  <div className="flex gap-3 items-center" style={{ flexWrap: 'wrap' }}>
                    <span className="text-muted">{s.totalQty} qty</span>
                    <span className="text-success">Wins: {s.winCount}</span>
                    <span className="text-danger">Losses: {s.lossCount}</span>
                    <span className={`font-bold font-mono ${s.totalPnl >= 0 ? 'text-success' : 'text-danger'}`}>
                      {s.totalPnl >= 0 ? '+' : ''}<PrivacyText value={`Rp ${Math.round(s.totalPnl).toLocaleString()}`} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
