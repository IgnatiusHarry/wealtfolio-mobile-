// components/FeesTrackerPage.js — Investment Fees Analytics
import { useState, useEffect } from 'react';
import { Inbox } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';

export default function FeesTrackerPage() {
  const [transactions, setTransactions] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('6M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('6M'));

  useEffect(() => {
    const load = async () => {
      try {
        const [tRes, pRes] = await Promise.all([
          fetch('/api/data?table=transactions&limit=1500&order=date&asc=false'),
          fetch('/api/prices'),
        ]);

        const txData = tRes.ok ? (await tRes.json()).data || [] : [];
        setTransactions(txData);

        if (pRes.ok) {
          const data = await pRes.json();
          setPortfolio(data.portfolio || []);
        }
      } catch (e) {
        console.error('FeesTrackerPage load error:', e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const filteredTx = transactions.filter((t) => t.date && t.date >= filterDates.startDate && t.date <= filterDates.endDate);

  const feeTx = filteredTx.filter((t) => {
    const type = (t.type || '').toLowerCase();
    const cat = (t.category || '').toLowerCase();
    return type === 'fee' || type === 'expense' || cat.includes('fee') || cat.includes('commission') || cat.includes('brokerage');
  });

  const totalFees = feeTx.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);

  const byCat = {};
  feeTx.forEach((t) => {
    const cat = t.category || t.subcategory || 'Other Fees';
    if (!byCat[cat]) byCat[cat] = { total: 0, count: 0 };
    byCat[cat].total += t.amount_idr || t.amount || 0;
    byCat[cat].count += 1;
  });
  const categories = Object.entries(byCat).sort((a, b) => b[1].total - a[1].total);

  const byMonth = {};
  feeTx.forEach((t) => {
    const m = t.month || (t.date ? t.date.substring(0, 7) : null);
    if (!m) return;
    if (!byMonth[m]) byMonth[m] = { month: m, label: m.substring(5), total: 0, count: 0 };
    byMonth[m].total += t.amount_idr || t.amount || 0;
    byMonth[m].count += 1;
  });
  const months = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));

  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || (p.quantity * p.avg_price) || 0), 0);
  const feePct = totalInvested > 0 ? (totalFees / totalInvested) * 100 : 0;

  const monthlyAvg = months.length > 0 ? months.reduce((s, m) => s + m.total, 0) / months.length : 0;

  if (loading) {
    return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Loading fees...</div>;
  }

  return (
    <div>
      <div className="card mb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="section-title" style={{ marginBottom: 0 }}>Fee Tracking</div>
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
          <div className="kpi-label">Total Fees</div>
          <div className="kpi-value text-danger"><PrivacyText value={`Rp ${Math.round(totalFees).toLocaleString()}`} /></div>
          <div className="kpi-sub">{feeTx.length} fee transactions</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Fee Ratio</div>
          <div className="kpi-value" style={{ color: feePct > 2 ? 'var(--accent-red)' : 'var(--accent-orange)' }}>
            {feePct.toFixed(3)}%
          </div>
          <div className="kpi-sub">Of total invested capital</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Monthly Average</div>
          <div className="kpi-value"><PrivacyText value={`Rp ${Math.round(monthlyAvg).toLocaleString()}`} /></div>
          <div className="kpi-sub">Across {months.length} months</div>
        </div>
      </div>

      {months.length > 0 ? (
        <div className="card mb-3">
          <div className="section-title">Monthly Fee Trend</div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={months} margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickFormatter={(v) => `${Math.round(v / 1000000)}M`} />
              <Tooltip
                contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}
                formatter={(value) => [`Rp ${Math.round(value).toLocaleString()}`, 'Fees']}
              />
              <Bar dataKey="total" fill="var(--accent-red)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      <div className="grid-5-7" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="section-title">Fees by Category</div>
          {categories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>No fee transactions in this period.</div>
          ) : categories.map(([cat, data], i) => {
            const pct = totalFees > 0 ? (data.total / totalFees) * 100 : 0;
            const colors = ['#ef4444', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899'];
            return (
              <div key={i} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                  <span style={{ fontWeight: 600 }}>{cat}</span>
                  <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    <PrivacyText value={`Rp ${Math.round(data.total).toLocaleString()} (${pct.toFixed(1)}%)`} />
                  </span>
                </div>
                <div style={{ height: 5, background: 'var(--bg-primary)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: colors[i % colors.length] }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <div className="section-title">Recent Fee Transactions</div>
          {feeTx.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
              <Inbox size={24} strokeWidth={1.5} style={{ marginBottom: 8 }} />
              No recent fee transactions.
            </div>
          ) : feeTx.slice(0, 12).map((t, i) => (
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
                <div style={{ fontWeight: 600 }}>{t.category || 'Fee'}</div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{t.date || '-'}</div>
              </div>
              <div style={{ fontWeight: 800, fontFamily: 'monospace', color: 'var(--accent-red)' }}>
                <PrivacyText value={`-Rp ${Math.round(t.amount_idr || t.amount || 0).toLocaleString()}`} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="section-title">Fee Optimization Notes</div>
        <div style={{ display: 'grid', gap: 8 }}>
          {[
            'Compare brokerage fees across providers. High per-trade cost quickly compounds.',
            'Use limit orders where possible to reduce hidden spread costs.',
            'Batch smaller trades into fewer executions to reduce commission overhead.',
            'For USD assets, review FX conversion route to keep transfer and spread fees low.',
          ].map((tip, i) => (
            <div
              key={i}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                fontSize: 12,
                color: 'var(--text-secondary)',
              }}
            >
              {tip}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
