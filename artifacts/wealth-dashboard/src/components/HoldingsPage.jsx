// components/HoldingsPage.js — Holdings view with tab navigation (fixed)
import { useState, useEffect } from 'react';
import { Inbox } from 'lucide-react';
import PrivacyText from './PrivacyText';


const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#a855f7', '#ef4444', '#f59e0b', '#818cf8', '#22d3ee'];

const TABS = [
  { id: 'holdings', label: 'Holdings' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'accounts', label: 'Accounts' },
];

function Money({ value }) {
  return <PrivacyText value={`Rp ${Math.round(value).toLocaleString()}`} />;
}

export default function HoldingsPage() {
  const [activeTab, setActiveTab] = useState('holdings');
  const [portfolio, setPortfolio] = useState([]);
  const [assets, setAssets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, aRes, tRes, accRes] = await Promise.all([
          fetch('/api/prices'),
          fetch('/api/dashboard-data?table=investment_assets&limit=200'),
          fetch('/api/dashboard-data?table=v_transactions_idr&limit=200&order=date&asc=false'),
          fetch('/api/dashboard-data?table=accounts&limit=50'),
        ]);

        const assetData = aRes.ok ? (await aRes.json()).data || [] : [];
        const txData = tRes.ok ? (await tRes.json()).data || [] : [];
        const accData = accRes.ok ? (await accRes.json()).data || [] : [];
        setAssets(assetData);
        setTransactions(txData);
        setAccounts(accData);
        if (pRes.ok) {
          const data = await pRes.json();
          setPortfolio(data.portfolio || []);
        }
      } catch (e) {
        console.error('HoldingsPage load error:', e);
      }
      finally { setLoading(false); }
    };
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  const assetMap = {};
  assets.forEach(a => { if (a.id) assetMap[String(a.id)] = a; });

  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
  const totalPnl = portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);
  const totalPnlPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;
  const totalCash = accounts.reduce((s, a) => s + (a.balance || 0), 0);

  // Calculate Realized P&L from investment transactions (rough estimate)
  const realizedPnl = transactions
    .filter(t => (t.category || '').toUpperCase().includes('INVESTMENT') && (t.type || '').toLowerCase() === 'inflow')
    .reduce((s, t) => s + (Number(t.amount_idr) || 0), 0);

  if (loading) return <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading...</div>;

  return (
    <div>
      {/* Tab Navigation */}
      <div className="tab-nav">
        {TABS.map(tab => (
          <button key={tab.id}
            className={'tab-item' + (activeTab === tab.id ? ' active' : '')}
            onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* ═══ HOLDINGS TAB ═══ */}
      {activeTab === 'holdings' && (
        <>
          <div className="kpi-row">
            <div className="kpi-card" style={{ borderLeftColor: '#818cf8', flex: 1 }}>
              <div className="kpi-label">Total Value</div>
              <div className="kpi-value"><Money value={totalValue} /></div>
              <div className="kpi-sub">{portfolio.length} assets</div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: '#6366f1', flex: 1 }}>
              <div className="kpi-label">Invested</div>
              <div className="kpi-value"><Money value={totalInvested} /></div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: totalPnl >= 0 ? '#10b981' : '#ef4444', flex: 1 }}>
              <div className="kpi-label">Unrealized P&L</div>
              <div className="kpi-value" style={{ color: totalPnl >= 0 ? '#10b981' : '#ef4444' }}>
                <Money value={totalPnl} />
              </div>
              <div className="kpi-sub" style={{ color: totalPnlPct >= 0 ? '#10b981' : '#ef4444' }}>
                {totalPnlPct >= 0 ? '+' : ''}{totalPnlPct.toFixed(2)}%
              </div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: '#f59e0b', flex: 1 }}>
              <div className="kpi-label">Realized P&L</div>
              <div className="kpi-value" style={{ color: '#f59e0b' }}>
                <Money value={realizedPnl} />
              </div>
              <div className="kpi-sub">Total cash secured</div>
            </div>
          </div>

          <div className="card">
            <div className="section-title">Portfolio Holdings</div>
            {portfolio.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                <Inbox size={32} fill="currentColor" strokeWidth={0} style={{ margin: '0 auto 12px' }}/>
                <p style={{ fontSize: 13, fontWeight: 500 }}>No investments recorded yet.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                      {['Asset', 'Qty', 'Avg Price', 'Invested', 'Value', 'P&L'].map(h => (
                        <th key={h} style={{ textAlign: h === 'Asset' ? 'left' : 'right' }}>{h}</th>
                      ))}
                    </tr>

                  </thead>
                  <tbody>
                    {portfolio.sort((a, b) => (b.current_value_idr || 0) - (a.current_value_idr || 0)).map((p, i) => {
                      const asset = assetMap[String(p.asset_id)] || {};
                      const symbol = asset.asset || asset.asset_name || asset.symbol || p.asset || p.symbol || (p.asset_id ? `ID: ${p.asset_id}` : '?');

                      const value = p.current_value_idr || 0;
                      const invested = p.total_invested_idr || 0;
                      const pnl = p.unrealized_pnl_idr || 0;
                      const pnlPct = invested > 0 ? ((value / invested - 1) * 100) : 0;
                      const avgPrice = p.avg_price || 0;
                      return (
                        <tr key={p.asset_id || i}
                            onClick={() => window.open(`https://www.tradingview.com/symbols/${encodeURIComponent(symbol.endsWith('.JK') ? 'IDX:' + symbol.replace('.JK', '') : symbol)}`, '_blank')}
                            style={{ cursor: 'pointer' }}
                            className="hover-bg"
                        >
                          <td style={{ fontWeight: 800, fontFamily: 'Inter, sans-serif', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                            <span style={{ color: COLORS[i % COLORS.length], marginRight: 4 }}>●</span>
                            {symbol}
                          </td>

                          <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>{p.quantity?.toLocaleString()}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                            {avgPrice > 0 ? <Money value={avgPrice} /> : '—'}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}><Money value={invested} /></td>
                          <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}><Money value={value} /></td>
                          <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 11, fontVariantNumeric: 'tabular-nums', color: pnl >= 0 ? '#10b981' : '#ef4444' }}>
                            <PrivacyText value={`${pnl >= 0 ? '+' : ''}Rp ${pnl.toLocaleString()}`} />
                            <div style={{ fontSize: 9, opacity: 0.8 }}>{pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ═══ TRANSACTIONS TAB ═══ */}
      {activeTab === 'transactions' && (
        <div className="card">
          <div className="section-title">Recent Transactions</div>
          {transactions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              <Inbox size={32} fill="currentColor" strokeWidth={0} style={{ margin: '0 auto 12px' }}/>
              <p style={{ fontSize: 13, fontWeight: 500 }}>No transactions yet.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                    {['Date', 'Type', 'Category', 'Description', 'Amount'].map(h => (
                      <th key={h} style={{ textAlign: h === 'Description' || h === 'Date' || h === 'Category' ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 50).map((t, i) => {
                    const isInflow = (t.type || '').toLowerCase() === 'inflow';
                    return (
                      <tr key={t.id || i}>
                        <td style={{ fontFamily: 'Inter, sans-serif', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)' }}>{t.date}</td>
                        <td>
                          <span style={{
                            fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4,
                            background: isInflow ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                            color: isInflow ? '#10b981' : '#ef4444',
                          }}>
                            {isInflow ? '▲ IN' : '▼ OUT'}
                          </span>
                        </td>
                        <td style={{ fontSize: 11 }}>{t.category || '—'}</td>
                        <td style={{ fontSize: 11, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description || '—'}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 11, fontVariantNumeric: 'tabular-nums', color: isInflow ? '#10b981' : '#ef4444' }}>
                          <PrivacyText value={`${isInflow ? '+' : '-'}Rp ${(t.amount_idr || t.amount || 0).toLocaleString()}`} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══ ACCOUNTS TAB ═══ */}
      {activeTab === 'accounts' && (
        <>
          <div className="kpi-row">
            <div className="kpi-card" style={{ borderLeftColor: '#6366f1' }}>
              <div className="kpi-label">Total Cash</div>
              <div className="kpi-value"><Money value={totalCash} /></div>
              <div className="kpi-sub">{accounts.length} accounts</div>
            </div>
          </div>
          <div className="card">
            <div className="section-title">All Accounts</div>
            {accounts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                <Inbox size={32} fill="currentColor" strokeWidth={0} style={{ margin: '0 auto 12px' }}/>
                <p style={{ fontSize: 13, fontWeight: 500 }}>No accounts yet.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                      {['Account', 'Currency', 'Balance', 'Type'].map(h => (
                        <th key={h} style={{ textAlign: h === 'Account' || h === 'Type' ? 'left' : 'right' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.sort((a, b) => (b.balance || 0) - (a.balance || 0)).map((a, i) => (
                      <tr key={a.id || i}>
                        <td style={{ fontWeight: 700, fontSize: 12 }}>
                          <span style={{ color: COLORS[i % COLORS.length], marginRight: 4 }}>●</span>
                          {a.name}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontSize: 11 }}>{a.currency}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'Inter, sans-serif', fontWeight: 700, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                          <PrivacyText value={`${(a.balance || 0).toLocaleString()}`} />
                        </td>
                        <td style={{ fontSize: 10, color: 'var(--text-muted)' }}>{a.type || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
