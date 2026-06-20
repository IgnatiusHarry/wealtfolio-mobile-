// components/IncomePage.js — Income Tracking & Sources
import { useState, useEffect } from 'react';
import { Inbox } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';

const INCOME_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899'];

export default function IncomePage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('6M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('6M'));

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`/api/dashboard-data?table=v_transactions_idr&limit=1500&order=date&asc=false&t=${Date.now()}`);

        const d = await response.json();
        setTransactions(d.data || []);
      } catch (error) {
        console.error('Error loading transactions:', error);
      } finally {
        setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  const incomeTx = transactions.filter((t) => {
    if (!t.date || t.date < filterDates.startDate || t.date > filterDates.endDate) return false;

    if (t.transfer_id) return false;
    const type = (t.type || '').toUpperCase();
    const category = (t.category || '').toUpperCase();
    if (['CURRENCY EXCHANGE', 'TRANSFER', 'MUTASI', 'INVESTMENT'].includes(category) || type === 'TRANSFER') return false;

    const description = (t.description || '').toUpperCase();
    const amount = Number(t.amount_idr) || Number(t.amount) || 0;

    if (['GAJI', 'SALARY', 'INCOME', 'DIVIDEND', 'BONUS', 'INTEREST'].includes(category)) return true;
    if (['INCOME', 'DIVIDEND', 'SALARY', 'BONUS', 'INTEREST', 'INFLOW', 'DEPOSIT', 'RECEIVE'].includes(type)) return true;

  });

  const totalIncome = incomeTx.reduce((s, t) => s + (Number(t.amount_idr) || Number(t.amount) || 0), 0);


  const byCat = {};
  incomeTx.forEach((t) => {
    const cat = t.category || t.subcategory || 'Other';
    if (!byCat[cat]) byCat[cat] = { total: 0, count: 0 };
    byCat[cat].total += (Number(t.amount_idr) || Number(t.amount) || 0);

    byCat[cat].count += 1;
  });
  const categories = Object.entries(byCat).sort((a, b) => b[1].total - a[1].total);

  const byMonth = {};
  incomeTx.forEach((t) => {
    const m = t.month || (t.date ? t.date.substring(0, 7) : null);
    if (!m) return;
    if (!byMonth[m]) byMonth[m] = { month: m, label: m.substring(5), total: 0, count: 0 };
    byMonth[m].total += (Number(t.amount_idr) || Number(t.amount) || 0);

    byMonth[m].count += 1;
  });
  const months = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));

  const monthlyAvg = months.length > 0
    ? months.reduce((s, m) => s + m.total, 0) / months.length
    : 0;

  if (loading) {
    return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Loading income...</div>;
  }

  return (
    <div>
      <div className="card mb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="section-title" style={{ marginBottom: 0 }}>Income Tracking</div>
          <DateFilter
            period={filterPeriod}
            onChange={({ period, startDate, endDate }) => {
              setFilterPeriod(period);
              setFilterDates({ startDate, endDate });
            }}
            periods={['1M', '3M', '6M', 'YTD', '1Y', 'ALL']}
          />
        </div>
      </div>

      <div className="kpi-row mb-3">
        <div className="kpi-card">
          <div className="kpi-label">Total Income</div>
          <div className="kpi-value text-success"><PrivacyText value={`Rp ${Math.round(totalIncome).toLocaleString()}`} /></div>
          <div className="kpi-sub">{incomeTx.length} transactions</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Average</div>
          <div className="kpi-value"><PrivacyText value={`Rp ${Math.round(monthlyAvg).toLocaleString()}`} /></div>
          <div className="kpi-sub">Across {months.length} months</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Top Source</div>
          <div className="kpi-value">{categories[0]?.[0] || 'N/A'}</div>
          <div className="kpi-sub"><PrivacyText value={`Rp ${Math.round(categories[0]?.[1]?.total || 0).toLocaleString()}`} /></div>
        </div>
      </div>

      {months.length > 0 ? (
        <div className="card mb-3">
          <div className="section-title">Monthly Income Trend</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={months} margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickFormatter={(v) => `${Math.round(v / 1000000)}M`} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}
                formatter={(value) => [`Rp ${Math.round(value).toLocaleString()}`, 'Income']}
              />
              <Bar dataKey="total" fill="var(--accent-green)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      <div className="grid-5-7" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="section-title">Income by Source</div>
          {categories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>No income recorded for this period.</div>
          ) : categories.map(([cat, data], i) => {
            const pct = totalIncome > 0 ? (data.total / totalIncome) * 100 : 0;
            return (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                  <span style={{ fontWeight: 600 }}>{cat}</span>
                  <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    <PrivacyText value={`Rp ${Math.round(Number(data.total)).toLocaleString()} (${pct.toFixed(1)}%)`} />

                  </span>
                </div>
                <div style={{ height: 6, background: 'var(--bg-primary)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: INCOME_COLORS[i % INCOME_COLORS.length] }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <div className="section-title">Recent Income</div>
          {incomeTx.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
              <Inbox size={24} strokeWidth={1.5} style={{ marginBottom: 8 }} />
              No recent income.
            </div>
          ) : incomeTx.slice(0, 12).map((t, i) => (
            <div
              key={t.id || i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: '1px solid var(--border-color)',
                fontSize: 11,
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{t.category || 'Income'}</div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{t.date || '-'}</div>
              </div>
              <div style={{ fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-green)' }}>
                <PrivacyText value={`+Rp ${Math.round(Number(t.amount_idr) || Number(t.amount) || 0).toLocaleString()}`} />

              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
