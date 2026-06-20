// components/PerformancePage.js — Real data, no fake numbers
import { useState, useEffect, useMemo } from 'react';
import { Inbox } from 'lucide-react';
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import PrivacyText from './PrivacyText';
import { useSettings, formatMoney } from '../lib/settings';
import DateFilter, { getPeriodDates } from './DateFilter';

function MetricCard({ label, value, sub, color }) {
  return (
    <div className="kpi-card" style={{ minWidth: 140 }}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value" style={{ color: color || 'var(--text-primary)' }}>{value}</div>
      {sub ? <div className="kpi-sub">{sub}</div> : null}
    </div>
  );
}

export default function PerformancePage() {
  const { currency } = useSettings();
  const [portfolio, setPortfolio] = useState([]);
  const [assets, setAssets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('ALL');
  const [filterDates, setFilterDates] = useState(getPeriodDates('ALL'));

  const fmt = (idr) => formatMoney(idr, currency, fxRates);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [pRes, aRes, tRes, fxRes] = await Promise.all([
          fetch('/api/data?table=v_portfolio_live&limit=500'),
          fetch('/api/data?table=investment_assets&select=id,symbol,asset_name,asset_type,currency&limit=200'),
          fetch('/api/data?table=v_transactions_idr&limit=2000&order=date&asc=false'),
          fetch('/api/prices'),
        ]);

        const pData = pRes.ok ? (await pRes.json()).data || [] : [];
        const aData = aRes.ok ? (await aRes.json()).data || [] : [];
        const tData = tRes.ok ? (await tRes.json()).data || [] : [];

        setPortfolio(pData);
        setAssets(aData);
        setTransactions(tData);

        if (fxRes.ok) {
          const fxData = await fxRes.json();
          if (fxData.fxRates) {
            setFxRates({ IDR: 1, ...fxData.fxRates });
          }
        }
      } catch (e) {
        console.error('PerformancePage load error:', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);

  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || p.total_invested_idr || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
  const unrealizedPnl = totalValue - totalInvested;
  const returnPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;

  const now = new Date();
  const periodStart = new Date(filterDates.startDate);
  const periodEnd = new Date(filterDates.endDate);

  const filteredTx = transactions.filter((t) => {
    if (!t.date) return false;
    return t.date >= filterDates.startDate && t.date <= filterDates.endDate;
  });

  const isTransferOrExchange = (t) => 
    t.transfer_id || 
    ['TRANSFER', 'CURRENCY EXCHANGE', 'MUTASI', 'INVESTMENT'].includes((t.category || '').toUpperCase()) || 
    (t.type || '').toUpperCase() === 'TRANSFER';

  const monthlyData = {};
  filteredTx.forEach((t) => {
    if (isTransferOrExchange(t)) return;
    const month = t.date ? t.date.substring(0, 7) : null;
    if (!month) return;
    if (!monthlyData[month]) {
      monthlyData[month] = { month, label: month.substring(5), inflow: 0, outflow: 0, net: 0 };
    }

    const type = (t.type || '').toLowerCase();
    const amt = t.amount_idr || 0;

    if (type === 'inflow' || type === 'income') {
      monthlyData[month].inflow += amt;
      monthlyData[month].net += amt;
    } else if (type === 'outflow' || type === 'expense') {
      monthlyData[month].outflow += amt;
      monthlyData[month].net -= amt;
    }
  });

  const monthlyChart = Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month));

  const cumulativeData = [];
  let runningNet = 0;
  // Sort chronologically for running total calculation
  const sortedForNet = [...filteredTx].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  sortedForNet.forEach((t) => {
    if (isTransferOrExchange(t)) return;
    const type = (t.type || '').toLowerCase();
    const amt = t.amount_idr || 0;

    if (type === 'inflow' || type === 'income') runningNet += amt;
    if (type === 'outflow' || type === 'expense') runningNet -= amt;

    cumulativeData.push({
      date: t.date,
      label: t.date ? t.date.substring(5) : '',
      cumulativeNet: runningNet,
    });
  });

  const periodIncome = filteredTx
    .filter((t) => {
      if (isTransferOrExchange(t)) return false;
      const type = (t.type || '').toLowerCase();
      return type === 'inflow' || type === 'income';
    })
    .reduce((s, t) => s + (t.amount_idr || 0), 0);

  const periodExpense = filteredTx
    .filter((t) => {
      if (isTransferOrExchange(t)) return false;
      const type = (t.type || '').toLowerCase();
      return type === 'outflow' || type === 'expense';
    })
    .reduce((s, t) => s + (t.amount_idr || 0), 0);

  const savingsRate = periodIncome > 0 ? (((periodIncome - periodExpense) / periodIncome) * 100).toFixed(1) : null;

  const firstTx = transactions[0];
  const daysSince = firstTx ? Math.max(1, Math.round((now - new Date(firstTx.date)) / 86400000)) : 365;
  const annualizedReturn = totalInvested > 0 && daysSince > 7
    ? ((Math.pow(totalValue / totalInvested, 365 / daysSince) - 1) * 100)
    : null;

  const topHoldings = portfolio
    .map((p) => {
      return {
        name: p.symbol || (p.asset_id ? `Asset #${p.asset_id}` : 'Unknown Asset'),
        fullName: p.asset_name || '',
        value: p.current_value_idr || p.total_invested_idr || 0,
        pnl: p.unrealized_pnl_idr || 0,
      };
    })
    .filter((h) => h.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const handleFilterChange = ({ period, startDate, endDate }) => {
    setFilterPeriod(period);
    setFilterDates({ startDate, endDate });
  };

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>
        Loading performance data...
      </div>
    );
  }

  if (portfolio.length === 0 && transactions.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>
        <div style={{ display: 'inline-flex', marginBottom: 12 }}><Inbox size={32} strokeWidth={1.5} /></div>
        <div style={{ fontSize: 14 }}>No data yet. Add transactions and holdings to see performance.</div>
      </div>
    );
  }

  return (
    <div>
      <div className="card mb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="section-title" style={{ marginBottom: 0 }}>Performance Analytics</div>
            <div className="kpi-sub" style={{ marginTop: 4 }}>{daysSince} days tracked</div>
          </div>
          <DateFilter period={filterPeriod} onChange={handleFilterChange} periods={['1M', '3M', '6M', 'YTD', '1Y', 'ALL']} />
        </div>
      </div>

      <div className="kpi-row mb-3">
        {totalInvested > 0 ? (
          <MetricCard
            label="Total Return"
            value={`${returnPct >= 0 ? '+' : ''}${returnPct.toFixed(2)}%`}
            sub={<PrivacyText value={`P&L: ${fmt(unrealizedPnl)}`} />}
            color={returnPct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'}
          />
        ) : null}

        {annualizedReturn !== null ? (
          <MetricCard
            label="Annualized"
            value={`${annualizedReturn >= 0 ? '+' : ''}${annualizedReturn.toFixed(2)}%`}
            sub={`Based on ${daysSince} days`}
            color={annualizedReturn >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'}
          />
        ) : null}

        {savingsRate !== null ? (
          <MetricCard
            label="Savings Rate"
            value={`${savingsRate}%`}
            sub={`${filterPeriod} period`}
            color={parseFloat(savingsRate) >= 20 ? 'var(--accent-green)' : 'var(--accent-orange)'}
          />
        ) : null}

        {periodIncome > 0 ? (
          <MetricCard
            label="Income"
            value={<PrivacyText value={fmt(periodIncome)} />}
            sub={`${filterPeriod} inflows`}
            color="var(--accent-green)"
          />
        ) : null}

        {periodExpense > 0 ? (
          <MetricCard
            label="Expenses"
            value={<PrivacyText value={fmt(periodExpense)} />}
            sub={`${filterPeriod} outflows`}
            color="var(--accent-red)"
          />
        ) : null}
      </div>

      {cumulativeData.length > 0 ? (
        <div className="card mb-3">
          <div className="section-title">Cumulative Net Flow</div>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={cumulativeData} margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickFormatter={(v) => `${Math.round(v / 1000000)}M`} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}
                formatter={(value) => [fmt(value), 'Net Flow']}
                labelFormatter={(label) => `Date: ${label}`}
              />
              <ReferenceLine y={0} stroke="var(--border-color)" strokeDasharray="3 3" />
              <Area type="monotone" dataKey="cumulativeNet" stroke="var(--accent)" fill="var(--accent-glow)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="kpi-sub mt-2">Built from {filteredTx.length} filtered transactions</div>
        </div>
      ) : null}

      {monthlyChart.length > 0 ? (
        <div className="card mb-3">
          <div className="section-title">Monthly Cash Flow</div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyChart} margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickFormatter={(v) => `${Math.round(v / 1000000)}M`} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}
                formatter={(value, name) => [fmt(value), name === 'inflow' ? 'Inflow' : name === 'outflow' ? 'Outflow' : 'Net']}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="inflow" name="Inflow" fill="var(--accent-green)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="outflow" name="Outflow" fill="var(--accent-red)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      {topHoldings.length > 0 ? (
        <div className="card">
          <div className="section-title">Holdings ({topHoldings.length})</div>
          {topHoldings.map((h, i) => {
            const pct = totalValue > 0 ? (h.value / totalValue) * 100 : 0;
            const pnlColorClass = h.pnl > 0 ? 'text-success' : h.pnl < 0 ? 'text-danger' : 'text-muted';
            return (
              <div key={i} className="mb-3">
                <div className="flex justify-between mb-1">
                  <div>
                    <span className="font-bold text-sm text-primary font-mono">{h.name}</span>
                    {h.fullName && h.fullName !== h.name ? (
                      <span className="text-xs text-muted ml-2">{h.fullName}</span>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold font-mono">
                      <PrivacyText value={fmt(h.value)} />
                    </div>
                    {h.pnl !== 0 ? (
                      <div className={`text-xs ${pnlColorClass}`}>
                        {h.pnl > 0 ? '▲' : '▼'} <PrivacyText value={fmt(Math.abs(h.pnl))} />
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 overflow-hidden rounded-sm" style={{ height: 6, background: 'var(--bg-primary)' }}>
                    <div className="h-full rounded-sm" style={{ width: `${pct}%`, background: 'var(--accent)' }} />
                  </div>
                  <div className="text-xs text-muted text-right min-w-8">
                    {pct.toFixed(1)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card text-center text-muted p-6">
          No portfolio holdings found.
        </div>
      )}
    </div>
  );
}
