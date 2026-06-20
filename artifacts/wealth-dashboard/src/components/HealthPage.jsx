// components/HealthPage.js — Portfolio Health Score & Diagnostics
import { useState, useEffect, useMemo } from 'react';

function scoreStatus(score) {
  if (score >= 70) return 'good';
  if (score >= 40) return 'warning';
  return 'danger';
}

export default function HealthPage() {
  const [portfolio, setPortfolio] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, aRes, tRes] = await Promise.all([
          fetch('/api/prices'),
          fetch('/api/data?table=accounts&limit=100'),
          fetch('/api/data?table=transactions&limit=500&order=date&asc=false'),
        ]);

        const accData = aRes.ok ? (await aRes.json()).data || [] : [];
        const txData = tRes.ok ? (await tRes.json()).data || [] : [];
        setAccounts(accData);
        setTransactions(txData);

        if (pRes.ok) {
          const data = await pRes.json();
          setPortfolio(data.portfolio || []);
        }
      } catch (e) {
        console.error('HealthPage load error:', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const checks = useMemo(() => {
    const items = [];

    const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
    const maxHoldingPct = totalValue > 0
      ? Math.max(...portfolio.map((p) => ((p.current_value_idr || 0) / totalValue) * 100))
      : 0;

    items.push({
      name: 'Diversification',
      status: maxHoldingPct < 30 ? 'good' : maxHoldingPct < 50 ? 'warning' : 'danger',
      score: maxHoldingPct < 30 ? 100 : maxHoldingPct < 50 ? 60 : 30,
      detail: `Largest position: ${maxHoldingPct.toFixed(1)}%`,
      advice: maxHoldingPct >= 50
        ? 'Portfolio is highly concentrated. Rebalance across more assets.'
        : maxHoldingPct >= 30
          ? 'Diversification is acceptable but can be improved.'
          : 'Diversification is healthy.',
    });

    const cashValue = accounts
      .filter((a) => (a.type || '').toLowerCase() !== 'investment')
      .reduce((s, a) => s + (a.balance || 0), 0);

    const expenseTx = transactions.filter((t) => {
      const type = (t.type || '').toLowerCase();
      const direction = (t.direction || '').toLowerCase();
      return type === 'outflow' || type === 'expense' || direction === 'out';
    });

    const totalExpense = expenseTx.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
    const monthlyExpense = totalExpense / 6;
    const emergencyMonths = monthlyExpense > 0 ? (cashValue / monthlyExpense) : 0;

    items.push({
      name: 'Emergency Fund',
      status: emergencyMonths >= 6 ? 'good' : emergencyMonths >= 3 ? 'warning' : 'danger',
      score: Math.min((emergencyMonths / 6) * 100, 100),
      detail: `${emergencyMonths.toFixed(1)} months of expenses covered`,
      advice: emergencyMonths >= 6
        ? 'Emergency cash coverage is strong.'
        : emergencyMonths >= 3
          ? 'Coverage is moderate. Target at least 6 months.'
          : 'Emergency cash is low. Prioritize reserve buildup.',
    });

    const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || (p.quantity * p.avg_price) || 0), 0);
    const pnlPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;

    items.push({
      name: 'Portfolio Return',
      status: pnlPct >= 0 ? 'good' : pnlPct >= -10 ? 'warning' : 'danger',
      score: Math.max(0, Math.min(100, 50 + pnlPct * 2)),
      detail: `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}% unrealized return`,
      advice: pnlPct >= 10
        ? 'Return profile is strong.'
        : pnlPct >= 0
          ? 'Return profile is positive.'
          : pnlPct >= -10
            ? 'Mild drawdown detected. Review allocations.'
            : 'Significant drawdown detected. Reassess strategy.',
    });

    const emptyAccounts = accounts.filter((a) => (a.balance || 0) <= 0).length;
    items.push({
      name: 'Account Utilization',
      status: emptyAccounts <= 1 ? 'good' : emptyAccounts <= 3 ? 'warning' : 'danger',
      score: Math.max(0, 100 - (emptyAccounts * 20)),
      detail: `${accounts.length} accounts, ${emptyAccounts} with zero balance`,
      advice: emptyAccounts <= 1
        ? 'Account usage is efficient.'
        : 'Several accounts are inactive. Consolidate where possible.',
    });

    const recentTx = transactions.filter((t) => {
      if (!t.date) return false;
      const d = new Date(t.date);
      return (Date.now() - d.getTime()) < (30 * 86400000);
    });

    items.push({
      name: 'Tracking Activity',
      status: recentTx.length >= 2 ? 'good' : recentTx.length >= 1 ? 'warning' : 'danger',
      score: Math.min(100, recentTx.length * 15),
      detail: `${recentTx.length} transactions in last 30 days`,
      advice: recentTx.length >= 2
        ? 'Transaction tracking is current.'
        : 'Low recent activity. Ensure entries are up to date.',
    });

    return items;
  }, [portfolio, accounts, transactions]);

  const overallScore = checks.length > 0 ? checks.reduce((s, c) => s + c.score, 0) / checks.length : 0;
  const overallStatus = scoreStatus(overallScore);

  const statusColors = {
    good: 'var(--accent-green)',
    warning: 'var(--accent-orange)',
    danger: 'var(--accent-red)',
  };

  const statusLabels = {
    good: 'Healthy',
    warning: 'Needs Attention',
    danger: 'Critical',
  };

  if (loading) {
    return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Loading health check...</div>;
  }

  return (
    <div>
      <div className="kpi-row mb-3">
        <div className="kpi-card" style={{ textAlign: 'center' }}>
          <div className="kpi-label">Portfolio Health Score</div>
          <div
            style={{
              width: 104,
              height: 104,
              borderRadius: '50%',
              margin: '12px auto',
              background: `conic-gradient(${statusColors[overallStatus]} ${overallScore * 3.6}deg, var(--bg-primary) 0deg)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: 78,
                height: 78,
                borderRadius: '50%',
                background: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 900, fontFamily: 'monospace', color: statusColors[overallStatus] }}>
                {overallScore.toFixed(0)}
              </div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>SCORE</div>
            </div>
          </div>
          <div className="kpi-sub" style={{ color: statusColors[overallStatus], fontWeight: 700, fontSize: 12 }}>
            {statusLabels[overallStatus]}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Breakdown</div>
          {checks.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7, fontSize: 11 }}>
              <span style={{ flex: 1, fontWeight: 600 }}>{c.name}</span>
              <span
                style={{
                  padding: '2px 6px',
                  borderRadius: 4,
                  fontSize: 9,
                  fontWeight: 700,
                  background: `${statusColors[c.status]}20`,
                  color: statusColors[c.status],
                }}
              >
                {c.score.toFixed(0)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="section-title">Detailed Health Checks</div>
        {checks.map((c, i) => (
          <div
            key={i}
            style={{
              padding: 12,
              marginBottom: 8,
              borderRadius: 10,
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{c.name}</div>
              <div
                style={{
                  padding: '2px 8px',
                  borderRadius: 6,
                  fontSize: 10,
                  fontWeight: 700,
                  background: `${statusColors[c.status]}20`,
                  color: statusColors[c.status],
                }}
              >
                {c.score.toFixed(0)}/100
              </div>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{c.detail}</div>
            <div style={{ fontSize: 12, fontWeight: 500, color: statusColors[c.status] }}>{c.advice}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
