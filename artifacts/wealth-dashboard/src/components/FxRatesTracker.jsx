// components/FxRatesTracker.js — FX Rates tracking with history
import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';

function Sparkline({ data, color = '#6366f1', width = 100, height = 30 }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((p, i) =>
    `${(i / (data.length - 1)) * width},${height - ((p - min) / range) * (height - 2) + 1}`
  ).join(' ');
  return (
    <svg width={width} height={height} style={{ display: 'inline-block' }}>
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" points={points} />
    </svg>
  );
}

export default function FxRatesTracker() {
  const [rates, setRates] = useState([]);
  const [history, setHistory] = useState({});
  const [loading, setLoading] = useState(true);
  const [filterPeriod, setFilterPeriod] = useState('1M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('1M'));

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [ratesRes, historyRes] = await Promise.all([
          fetch('/api/data?table=fx_rates&limit=50&order=updated_at&asc=false'),
          fetch(`/api/data?table=fx_history&limit=1000&order=date&asc=true`),
        ]);

        if (ratesRes.ok) {
          const ratesData = await ratesRes.json();
          setRates(ratesData.data || []);
        }

        if (historyRes.ok) {
          const historyData = await historyRes.json();
          const grouped = {};
          (historyData.data || []).forEach(h => {
            if (!grouped[h.currency]) grouped[h.currency] = [];
            grouped[h.currency].push(h);
          });
          setHistory(grouped);
        }
      } catch (e) {
        console.error('Error loading FX data:', e);
      }
      finally { setLoading(false); }
    };
    load();
    const interval = setInterval(load, 300000); // Refresh every 5 minutes
    return () => clearInterval(interval);
  }, []);

  const handleFilterChange = ({ period, startDate, endDate }) => {
    setFilterPeriod(period);
    setFilterDates({ startDate, endDate });
  };

  if (loading) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 24, marginBottom: 8 }}>💱</div>Loading FX rates...
      </div>
    );
  }

  if (rates.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 24, marginBottom: 8 }}>📊</div>No FX rates data available
      </div>
    );
  }

  // Get latest rates for each currency
  const latestRates = {};
  rates.forEach(r => {
    const ccy = r.base_currency || r.currency;
    if (!latestRates[ccy]) latestRates[ccy] = r;
  });

  // Group by currency
  const currencies = Object.keys(latestRates).sort();

  const renderRateCard = (currency) => {
    const rate = latestRates[currency];
    const historyData = history[currency] || [];
    
    // Filter history by date range
    const periodStart = new Date(filterDates.startDate);
    const periodEnd = new Date(filterDates.endDate);
    const filteredHistory = historyData.filter(h => {
      const d = new Date(h.date);
      return d >= periodStart && d <= periodEnd;
    });

    const rateValues = filteredHistory.map(h => h.rate).sort((a, b) => a - b);
    const prevRate = filteredHistory.length > 0 ? filteredHistory[0].rate : null;
    const change = prevRate ? rate.rate - prevRate : 0;
    const changePct = prevRate ? ((change / prevRate) * 100) : 0;
    const isUp = change > 0;

    return (
      <div key={currency} style={{
        padding: '16px',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        background: 'var(--bg-card)',
        flex: '1 1 220px',
        minWidth: '200px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {currency}
            </div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
              <PrivacyText value={`${rate.rate.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`} />
            </div>
          </div>
          <div style={{
            padding: '4px 8px',
            borderRadius: '6px',
            background: isUp ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            {isUp ? (
              <TrendingUp size={16} style={{ color: '#10b981' }} />
            ) : change < 0 ? (
              <TrendingDown size={16} style={{ color: '#ef4444' }} />
            ) : (
              <DollarSign size={16} style={{ color: 'var(--text-muted)' }} />
            )}
            <span style={{
              fontSize: '12px',
              fontWeight: 700,
              color: isUp ? '#10b981' : change < 0 ? '#ef4444' : 'var(--text-muted)'
            }}>
              {isUp ? '+' : ''}{changePct.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Sparkline */}
        {rateValues.length > 1 && (
          <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkline
              data={rateValues}
              color={isUp ? '#10b981' : change < 0 ? '#ef4444' : '#6366f1'}
              width={140}
              height={30}
            />
          </div>
        )}

        {/* Stats */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '8px',
          fontSize: '11px',
          color: 'var(--text-secondary)'
        }}>
          <div>
            <div style={{ color: 'var(--text-muted)', fontWeight: 600, marginBottom: '2px' }}>High</div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {rateValues.length > 0 ? rateValues[rateValues.length - 1].toLocaleString('id-ID', { maximumFractionDigits: 0 }) : '—'}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontWeight: 600, marginBottom: '2px' }}>Low</div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {rateValues.length > 0 ? rateValues[0].toLocaleString('id-ID', { maximumFractionDigits: 0 }) : '—'}
            </div>
          </div>
        </div>

        {/* Updated time */}
        <div style={{
          fontSize: '10px',
          color: 'var(--text-muted)',
          marginTop: '8px',
          paddingTop: '8px',
          borderTop: '1px solid var(--border-color)'
        }}>
          Updated: {new Date(rate.updated_at).toLocaleDateString('id-ID', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Filter */}
      <div className="card" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div className="section-title" style={{ marginBottom: 0 }}>💱 FX Rates Monitor</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Track currency trends for {currencies.length} currencies
            </div>
          </div>
          <DateFilter
            period={filterPeriod}
            onChange={handleFilterChange}
            periods={['1W', '1M', '3M', '6M', 'YTD', '1Y', 'ALL']}
          />
        </div>
      </div>

      {/* Rate cards grid */}
      <div style={{
        display: 'flex',
        gap: '12px',
        flexWrap: 'wrap',
        marginBottom: '16px'
      }}>
        {currencies.map(currency => renderRateCard(currency))}
      </div>

      {/* Info */}
      <div className="card" style={{
        padding: '12px',
        fontSize: '12px',
        color: 'var(--text-secondary)',
        background: 'var(--bg-primary)',
        borderRadius: '8px'
      }}>
        <span style={{ fontWeight: 600 }}>💡 Tip:</span> Click on different periods to see how exchange rates have trended. Positive % means the currency gained value against IDR, negative means it weakened.
      </div>
    </div>
  );
}
