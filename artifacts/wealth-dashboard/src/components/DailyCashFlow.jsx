import { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { useSettings } from '../lib/settings';
import { BarChart2, Inbox } from 'lucide-react';
import useRealtime from '../lib/useRealtime';
import { SkeletonChart } from './SkeletonLoader';
import DateFilter, { getPeriodDates } from './DateFilter';

const fmtIDR = (v) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0);
const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  const s = v < 0 ? '-' : '';
  if (a >= 1e9) return s + 'Rp' + (a / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return s + 'Rp' + (a / 1e6).toFixed(0) + 'M';
  if (a >= 1e3) return s + 'Rp' + (a / 1e3).toFixed(0) + 'K';
  return s + 'Rp' + a;
};

const ChartTip = ({ active, payload, label, privacyActive }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-hover)', borderRadius: 10, padding: '10px 14px', fontSize: 12 }}>
      <p style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-primary)' }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, marginBottom: 2 }}>
          {p.name}: <span style={{ fontWeight: 700 }}>{privacyActive ? '●●●' : fmtIDR(p.value)}</span>
        </p>
      ))}
    </div>
  );
};

export default function DailyCashFlow() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('1M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('1M'));
  const { settings } = useSettings();
  const privacyActive = settings.privacyMode;

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/data?table=v_transactions_idr&select=date,amount_idr,type&order=date&asc=true&limit=1000');
    const json = await res.json();
    const txs = Array.isArray(json) ? json : (json.data || []);
    console.log('📝 Raw transactions fetched:', txs.length);

    const periodStart = new Date(filterDates.startDate);
    const periodEnd = new Date(filterDates.endDate);
    console.log(`📅 Filter period: ${filterDates.startDate} to ${filterDates.endDate}`);

    const byDate = {};
    (txs || []).forEach(tx => {
      if (!tx.date) return;
      const txDate = new Date(tx.date);
      if (txDate >= periodStart && txDate <= periodEnd) {
        if (!byDate[tx.date]) byDate[tx.date] = { date: tx.date, income: 0, expense: 0 };
        if (tx.type === 'inflow') byDate[tx.date].income += (tx.amount_idr || 0);
        if (tx.type === 'outflow') byDate[tx.date].expense += (tx.amount_idr || 0);
      }
    });

    const sorted = Object.values(byDate)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(d => ({ ...d, net: d.income - d.expense, label: d.date.slice(5) }));

    console.log(`💰 Transactions in period: ${sorted.length}`);
    if (sorted.length > 0) {
      console.log('  First:', sorted[0]);
      console.log('  Last:', sorted[sorted.length - 1]);
    }
    setData(sorted);
    setLoading(false);
  }, [filterDates]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useRealtime(['transactions'], fetchData);

  const totalIncome  = data.reduce((s, d) => s + d.income, 0);
  const totalExpense = data.reduce((s, d) => s + d.expense, 0);
  const netFlow      = totalIncome - totalExpense;

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">
          <div className="card-icon" style={{ background: 'var(--accent-glow)', color: 'var(--accent-indigo)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <BarChart2 size={16} fill="currentColor" strokeWidth={0} />
          </div>
          Daily Cash Flow
        </div>
      </div>

      <DateFilter period={filterPeriod} onChange={({ period, startDate, endDate }) => {
        setFilterPeriod(period);
        setFilterDates({ startDate, endDate });
      }} periods={['1W','1M','3M','6M']} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { l: 'INCOME', v: privacyActive ? '●●●' : fmtShort(totalIncome), c: 'var(--accent-green)' },
          { l: 'EXPENSES', v: privacyActive ? '●●●' : fmtShort(totalExpense), c: 'var(--accent-red-light)' },
          { l: 'NET FLOW', v: privacyActive ? '●●●' : (netFlow >= 0 ? '+' : '') + fmtShort(netFlow), c: netFlow >= 0 ? 'var(--accent-green)' : 'var(--accent-red-light)' },
        ].map((k, i) => (
          <div key={i} style={{ background: 'var(--bg-elevated)', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '1px', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>{k.l}</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: k.c, fontFamily: 'Inter, sans-serif', fontVariantNumeric: 'tabular-nums' }}>{k.v}</div>
          </div>
        ))}
      </div>

      {loading ? <SkeletonChart height={220} /> : data.length === 0 ? (
        <div className="empty" style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
          <div style={{ display: 'inline-flex', marginBottom: 12 }}><Inbox size={32} fill="currentColor" strokeWidth={0} /></div>
          <p style={{ fontSize: 13, fontWeight: 500 }}>No transactions in this period.</p>
        </div>
      ) : (
        <div style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart key={privacyActive} data={data} barGap={1} barSize={data.length > 30 ? 4 : 8}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={Math.floor(data.length / 8)} />
              <YAxis tickFormatter={(v) => privacyActive ? '●●●' : fmtShort(v)} tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={56} />
              <Tooltip content={<ChartTip privacyActive={privacyActive} />} />
              <ReferenceLine y={0} stroke="var(--border-color)" />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
