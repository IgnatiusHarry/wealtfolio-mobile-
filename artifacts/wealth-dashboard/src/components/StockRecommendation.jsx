// components/StockRecommendation.js — Comprehensive AI Analysis (not just stocks)
import { useState, useEffect } from 'react';

const ANALYSIS_TYPES = [
  { id: 'portfolio', label: '🏗️ Portfolio', desc: 'Full portfolio analysis with allocation advice' },
  { id: 'stocks', label: '📈 Stocks', desc: 'Individual stock recommendations' },
  { id: 'market', label: '🌍 Market', desc: 'Global & local market outlook' },
  { id: 'strategy', label: '🎯 Strategy', desc: 'Investment strategy & timing' },
  { id: 'income', label: '💰 Income', desc: 'Passive income & dividend analysis' },
  { id: 'risk', label: '🛡️ Risk', desc: 'Risk assessment & hedging' },
];

export default function StockRecommendation() {
  const [portfolio, setPortfolio] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('portfolio');
  const [symbol, setSymbol] = useState('');
  const [result, setResult] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [pRes, tRes, aRes, asRes] = await Promise.all([
        fetch('/api/data?table=portfolio&limit=200'),
        fetch('/api/data?table=transactions&limit=500&order=date&asc=false'),
        fetch('/api/data?table=accounts&limit=50'),
        fetch('/api/data?table=investment_assets&limit=200'),
      ]);
      setPortfolio(pRes.ok ? (await pRes.json()).data || [] : []);
      setTransactions(tRes.ok ? (await tRes.json()).data || [] : []);
      setAccounts(aRes.ok ? (await aRes.json()).data || [] : []);
      setAssets(asRes.ok ? (await asRes.json()).data || [] : []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const assetMap = Object.fromEntries(assets.map(a => [a.id, a]));
  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
  const totalCash = accounts.reduce((s, a) => s + (a.balance || 0), 0);

  const buildPrompt = () => {
    const holdings = portfolio.map(p => {
      const a = assetMap[p.asset_id] || {};
      return `${a.symbol || p.symbol} (${a.asset_name || '?'}): qty=${p.quantity}, invested=Rp ${(p.total_invested_idr||0).toLocaleString()}, value=Rp ${(p.current_value_idr||0).toLocaleString()}, P&L=Rp ${(p.unrealized_pnl_idr||0).toLocaleString()}`;
    }).join('\n');

    const expense = transactions.filter(t => (t.type||'').toLowerCase()==='expense').reduce((s,t)=>s+(t.amount_idr||t.amount||0),0);
    const income = transactions.filter(t => (t.type||'').toLowerCase()==='income').reduce((s,t)=>s+(t.amount_idr||t.amount||0),0);

    const baseContext = `Harry's Wealth Profile:
Net Worth: Rp ${(totalValue+totalCash).toLocaleString()}
Investments: Rp ${totalValue.toLocaleString()} (${portfolio.length} positions)
Cash: Rp ${totalCash.toLocaleString()} (${accounts.length} accounts)
Return: ${totalInvested>0 ? ((totalValue/totalInvested-1)*100).toFixed(1) : 0}%
Income: Rp ${income.toLocaleString()}, Expenses: Rp ${expense.toLocaleString()}

Holdings:
${holdings || 'No holdings yet'}`;

    switch (type) {
      case 'portfolio':
        return `${baseContext}

Provide a COMPREHENSIVE portfolio analysis for Harry:
1. Portfolio Health Score (1-10) with justification
2. Allocation breakdown & what it means
3. Diversification gaps (missing asset types)
4. Top 3 strengths of this portfolio
5. Top 3 weaknesses or risks
6. Specific rebalancing actions with target allocations
7. Tax optimization opportunities (if any)
8. Recommended next purchases based on current allocation
Be specific with numbers and actionable steps. Use English.`;

      case 'stocks':
        const sym = symbol.trim();
        if (!sym) {
          return `${baseContext}

Analyze Harry's current holdings:
${holdings}

For each holding provide:
1. Current assessment (overvalued/fair/undervalued based on position metrics)
2. Hold/Buy/Sell recommendation with reasoning
3. Target price or exit strategy
4. Risk level (1-10)
5. Suggested position sizing adjustment

Then suggest 3-5 stocks Harry should consider adding (diversification, growth, or income stocks relevant to Indonesian/US markets).
Be specific. Use English.`;
        }
        return `${baseContext}

Deep analysis of ${sym}:
1. Company overview and recent performance
2. Fundamental analysis (earnings, revenue trends)
3. Technical indicators to watch
4. Risk factors specific to this stock
5. Buy/Hold/Sell recommendation with entry/exit levels
6. How ${sym} fits in Harry's current portfolio
7. Position sizing recommendation
Be detailed and specific. Use English.`;

      case 'market':
        return `${baseContext}

Provide a market outlook analysis:
1. Current global market conditions (US, Asia, Indonesia)
2. Key macro factors affecting Harry's portfolio
3. Sector rotation opportunities
4. Currency impact on Harry's holdings (IDR/USD exposure)
5. Bond vs equity market comparison
6. Emerging market trends Harry should watch
7. Specific market events this week/month to monitor
Be forward-looking and actionable. Use English.`;

      case 'strategy':
        return `${baseContext}

Design an investment strategy for Harry:
1. Short-term (1-3 months): What to do now
2. Medium-term (3-12 months): Growth targets
3. Long-term (1-5 years): Wealth building plan
4. Dollar-cost averaging schedule
5. Rebalancing triggers and frequency
6. Dividend reinvestment strategy
7. Tax-loss harvesting opportunities
8. Emergency fund adequacy check
Be practical and tailored to Harry's profile. Use English.`;

      case 'income':
        return `${baseContext}

Analyze Harry's income from investments:
1. Current dividend yield across portfolio
2. Projected annual dividend income
3. Interest income from cash/deposits
4. Strategies to boost passive income to Rp 10M/month
5. High-yield dividend stocks to consider (IDR & US markets)
6. Bond allocation for steady income
7. REITs and income ETFs recommendation
8. Monthly vs quarterly income optimization
Be specific with numbers and targets. Use English.`;

      case 'risk':
        return `${baseContext}

Comprehensive risk analysis:
1. Portfolio beta and volatility assessment
2. Concentration risk (top 5 holdings %)
3. Currency exposure risk
4. Sector/industry correlation
5. Liquidity risk for each holding
6. Stop-loss recommendations for each position
7. Hedging strategies (options, inverse ETFs)
8. Black swan scenario: what if market drops 30%?
9. Maximum drawdown potential
10. Risk-adjusted return (Sharpe ratio estimate)
Be specific and quantitative. Use English.`;

      default:
        return baseContext + '\n\nProvide general portfolio advice.';
    }
  };

  const analyze = async () => {
    setAnalyzing(true);
    setResult('');
    try {
      const prompt = buildPrompt();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      });
      if (!res.ok) {
        const text = await res.text();
        setResult(`Server error (${res.status}): ${text.substring(0, 200)}`);
        return;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        setResult(`Unexpected response: ${text.substring(0, 200)}`);
        return;
      }
      const data = await res.json();
      const content = data.content || data.error || 'Analysis unavailable';
      setResult(content);
      setHistory(h => [{ type, symbol: symbol || null, timestamp: new Date().toLocaleTimeString(), preview: content.substring(0, 80) + '...', content }, ...h.slice(0, 9)]);
    } catch (err) {
      setResult('Connection error: ' + err.message + '. Please try again.');
    } finally { setAnalyzing(false); }
  };

  if (loading) return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>⏳ Loading...</div>;

  return (
    <div>
      {/* Analysis type selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6, marginBottom: 16 }}>
        {ANALYSIS_TYPES.map(t => (
          <button key={t.id} onClick={() => setType(t.id)} style={{
            padding: '10px 12px', borderRadius: 10, textAlign: 'left',
            background: type === t.id ? 'var(--accent-indigo-soft)' : 'var(--bg-card)',
            border: `1px solid ${type === t.id ? 'var(--accent-indigo)' : 'var(--border-color)'}`,
            cursor: 'pointer', transition: 'all 0.15s',
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2, color: type === t.id ? 'var(--accent-indigo)' : 'var(--text-primary)' }}>{t.label}</div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{t.desc}</div>
          </button>
        ))}
      </div>

      {/* Symbol input (stocks only) */}
      {type === 'stocks' && (
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>STOCK SYMBOL (OPTIONAL)</label>
          <input value={symbol} onChange={e => setSymbol(e.target.value)}
            placeholder="e.g. BBCA, XLE, ICLN — leave blank to analyze all holdings"
            style={{ width: '100%' }} />
        </div>
      )}

      {/* Analyze button */}
      <button onClick={analyze} disabled={analyzing} style={{
        width: '100%', padding: '11px 20px', borderRadius: 12, fontSize: 14, fontWeight: 700,
        background: analyzing ? 'rgba(255,255,255,0.04)' : 'rgba(99,102,241,0.2)',
        backdropFilter: 'blur(12px)',
        color: analyzing ? 'var(--text-muted)' : '#818cf8',
        border: analyzing ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(99,102,241,0.3)',
        cursor: 'pointer', marginBottom: 16,
      }}>
        {analyzing ? '⏳ Analyzing your portfolio...' : `✨ ${ANALYSIS_TYPES.find(t => t.id === type)?.label || 'Analyze'}`}
      </button>

      {/* Result */}
      {result && (
        <div className="card" style={{ marginBottom: 16, border: '1px solid rgba(99,102,241,0.2)' }}>
          <div className="section-title">📊 ANALYSIS RESULT</div>
          <div style={{ fontSize: 12, lineHeight: 1.8, whiteSpace: 'pre-wrap', color: 'var(--text-secondary)' }}>
            {result}
          </div>
        </div>
      )}

      {/* Analysis History */}
      {history.length > 0 && (
        <div className="card">
          <div className="section-title">📋 RECENT ANALYSES</div>
          {history.map((h, i) => (
            <div key={i} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '8px 0', borderBottom: '1px solid var(--border-color)', cursor: 'pointer',
              fontSize: 11,
            }}
              onClick={() => setResult(h.content)}
            >
              <div>
                <span style={{ fontWeight: 700 }}>
                  {ANALYSIS_TYPES.find(t => t.id === h.type)?.label || h.type}
                  {h.symbol && ` — ${h.symbol}`}
                </span>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{h.preview}</div>
              </div>
              <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{h.timestamp}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
