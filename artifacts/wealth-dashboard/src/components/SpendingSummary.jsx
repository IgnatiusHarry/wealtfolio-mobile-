import { useState, useEffect, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { Inbox } from 'lucide-react';
import { SkeletonChart } from './SkeletonLoader';
import DateFilter, { getPeriodDates } from './DateFilter';
import { useSettings } from '../lib/settings';

const CATEGORY_COLORS = [
  '#6366f1','#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444','#ec4899','#f97316'
];

const CustomTooltip = ({ active, payload, label, privacyActive }) => {
  if (!active || !payload || !payload.length) return null;
  const fmt = (v) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v);
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ fontWeight: 700, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: {privacyActive ? '●●●' : fmt(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function SpendingSummary() {
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showChart, setShowChart] = useState('bar');
  const [filterPeriod, setFilterPeriod] = useState('1M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('1M'));
  const { settings } = useSettings();
  const privacyActive = settings.privacyMode;

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const res = await fetch(`/api/data?table=v_transactions_idr&limit=1000&order=date&asc=false&t=${Date.now()}`);
        const json = await res.json();
        const data = Array.isArray(json) ? json : (json.data || []);
        if (!res.ok) throw new Error(json.error || 'Failed to fetch');
        setTxs(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchTransactions();
    const interval = setInterval(fetchTransactions, 30000);
    return () => clearInterval(interval);
  }, []);

  const fmt = (v) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(v || 0);

  const fmtShort = (v) => {
    if (v >= 1e9) return 'Rp' + (v / 1e9).toFixed(1) + 'B';
    if (v >= 1e6) return 'Rp' + (v / 1e6).toFixed(0) + 'M';
    return 'Rp' + (v / 1e3).toFixed(0) + 'K';
  };

  const data = useMemo(() => {
    const { startDate, endDate } = filterDates;
    const result = { income: 0, expense: 0, txs: [], byCategory: {}, byMonth: {} };

    txs.forEach(tx => {
      if (!tx.date || tx.date < startDate || tx.date > endDate) return;

      const amt = Math.abs(tx.amount_idr || 0);
      const type = (tx.type || '').toLowerCase();
      const direction = (tx.direction || '').toLowerCase();
      const category = (tx.category || '').toUpperCase();

      if (
        tx.transfer_id || 
        ['CURRENCY EXCHANGE', 'TRANSFER', 'MUTASI', 'INVESTMENT'].includes(category) || 
        type === 'transfer'
      ) return;

      let isIn = false, isOut = false;
      if (category === 'GAJI' || category === 'SALARY' || category === 'INCOME' ||
          category === 'DIVIDEND' || category === 'BONUS' || category === 'INTEREST') {
        isIn = true;
      } else if (type === 'inflow' || type === 'income' || type === 'gaji' || type === 'salary' ||
                 type === 'dividend' || type === 'bonus' || type === 'interest' || type === 'refund' ||
                 direction === 'in') {
        isIn = true;
      } else if (type === 'transfer' && amt > 0 && (category?.includes('GAJI') || category?.includes('SALARY'))) {
        isIn = true;
      } else if (type === 'outflow' || type === 'expense' || type === 'spending' ||
                 direction === 'out' || (tx.amount_idr || 0) < 0) {
        isOut = true;
      } else if (amt > 0) {
        isIn = true;
      }

      const cat = tx.category || 'Other';
      const month = tx.date.substring(0, 7);
      if (!result.byMonth[month]) result.byMonth[month] = { income: 0, expense: 0 };

      if (isIn) {
        result.income += amt;
        result.byMonth[month].income += amt;
      }
      if (isOut) {
        result.expense += amt;
        result.byCategory[cat] = (result.byCategory[cat] || 0) + amt;
        result.byMonth[month].expense += amt;
      }
      result.txs.push(tx);
    });

    return result;
  }, [txs, filterDates]);

  if (loading) {
    return (
      <div className="card col-12">
        <div className="card-header">
          <div className="card-title"><span className="icon" style={{ background: 'rgba(239,68,68,0.1)' }}>💸</span>Spending Summary</div>
        </div>
        <SkeletonChart />
      </div>
    );
  }

  const netFlow = data.income - data.expense;
  const savingsRate = data.income > 0 ? ((netFlow / data.income) * 100) : 0;

  const categoryChartData = Object.entries(data.byCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }));

  const monthlyBarData = Object.entries(data.byMonth)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, { income, expense }]) => ({
      month: month.slice(5) + '/' + month.slice(2, 4),
      income,
      expenses: expense,
    }));

  return (
    <div className="card col-12">
      <div className="card-header">
        <div className="card-title">
          <span className="icon" style={{ background: 'rgba(239,68,68,0.1)' }}>💸</span>
          Spending Summary
        </div>
        <div className="tab-group">
          <button className={`tab-btn ${showChart === 'bar' ? 'active' : ''}`} onClick={() => setShowChart('bar')}>📊 Bar</button>
          <button className={`tab-btn ${showChart === 'pie' ? 'active' : ''}`} onClick={() => setShowChart('pie')}>🥧 Pie</button>
        </div>
      </div>

      <DateFilter period={filterPeriod} onChange={({ period, startDate, endDate }) => {
        setFilterPeriod(period);
        setFilterDates({ startDate, endDate });
      }} />

      {/* KPIs */}
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        {[
          { label: 'INCOME', value: fmt(data.income), color: 'var(--accent-green)', icon: '⬆️' },
          { label: 'EXPENSES', value: fmt(data.expense), color: 'var(--accent-red)', icon: '⬇️' },
          { label: 'NET FLOW', value: `${netFlow >= 0 ? '+' : ''}${fmt(netFlow)}`, color: netFlow >= 0 ? 'var(--accent-green)' : 'var(--accent-red)', icon: netFlow >= 0 ? '💚' : '🔴' },
          { label: 'SAVINGS RATE', value: `${savingsRate.toFixed(1)}%`, color: savingsRate >= 30 ? 'var(--accent-green)' : savingsRate >= 10 ? 'var(--accent-yellow)' : 'var(--accent-red)', icon: '🏦', progress: Math.max(0, savingsRate) },
        ].map((k, i) => (
          <div key={i} className="kpi-card" style={{ '--kpi-color': k.color }}>
            <span className="kpi-icon">{k.icon}</span>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value sm" style={{ color: k.color }}>{privacyActive ? (k.label === 'SAVINGS RATE' ? k.value : '●●●') : k.value}</div>
            {k.progress != null && (
              <div className="kpi-progress-bar">
                <div className="kpi-progress-fill" style={{ width: `${Math.min(k.progress, 100)}%` }} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Monthly Income vs Expenses chart */}
      {monthlyBarData.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.8px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            MONTHLY INCOME VS EXPENSES
          </h3>
          <div className="chart-container" style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart key={privacyActive} data={monthlyBarData} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => privacyActive ? '●●●' : fmtShort(v)} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={64} />
                <Tooltip content={<CustomTooltip privacyActive={privacyActive} />} />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Category Chart */}
      {categoryChartData.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.8px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            EXPENSES BY CATEGORY
          </h3>
          {showChart === 'pie' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'center' }}>
              <div style={{ height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryChartData} cx="50%" cy="50%" outerRadius={90} dataKey="value" nameKey="name">
                      {categoryChartData.map((_, i) => (
                        <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => privacyActive ? '●●●' : fmt(v)} contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div>
                {categoryChartData.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--border-color)', fontSize: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: CATEGORY_COLORS[i % CATEGORY_COLORS.length], flexShrink: 0 }} />
                      <span style={{ color: 'var(--text-secondary)' }}>{item.name}</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{privacyActive ? '●●●' : fmt(item.value)}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        {data.expense > 0 ? ((item.value / data.expense) * 100).toFixed(1) : 0}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="chart-container" style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart key={privacyActive} data={categoryChartData} layout="vertical" barSize={14}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => privacyActive ? '●●●' : fmtShort(v)} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} width={90} />
                  <Tooltip content={<CustomTooltip privacyActive={privacyActive} />} />
                  <Bar dataKey="value" name="Amount" radius={[0, 4, 4, 0]}>
                    {categoryChartData.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Recent Transactions */}
      {data.txs.length > 0 ? (
        <div>
          <div className="divider" />
          <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.8px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12 }}>
            TRANSACTIONS ({data.txs.length})
          </h3>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>DESCRIPTION</th>
                  <th>CATEGORY</th>
                  <th className="text-right">AMOUNT</th>
                  <th>TYPE</th>
                </tr>
              </thead>
              <tbody>
                {data.txs.slice(0, 20).map((tx) => (
                  <tr key={tx.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{tx.date}</td>
                    <td>{tx.description || '—'}</td>
                    <td>
                      <span className="badge badge-gray">{tx.category || '—'}</span>
                    </td>
                    <td
                      className="text-right"
                      style={{
                        color: tx.type === 'inflow' ? 'var(--accent-green)' : tx.type === 'outflow' ? 'var(--accent-red)' : 'var(--text-secondary)',
                        fontWeight: 700,
                      }}
                    >
                      {tx.type === 'inflow' ? '+' : tx.type === 'outflow' ? '-' : ''}{privacyActive ? '●●●' : fmt(Math.abs(tx.amount_idr))}
                    </td>
                    <td>
                      <span className={`badge ${tx.type === 'inflow' ? 'badge-green' : tx.type === 'outflow' ? 'badge-red' : 'badge-gray'}`}>
                        {tx.type}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <div className="icon" style={{ display: 'inline-flex', marginBottom: 12 }}><Inbox size={32} fill="currentColor" strokeWidth={0} /></div>
          <p>No transactions for this period.</p>
        </div>
      )}
    </div>
  );
}
