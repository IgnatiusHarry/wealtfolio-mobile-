// components/DateFilter.js — Shared reusable date/period filter
import { useState } from 'react';

const DEFAULT_PERIODS = ['1W', '1M', '3M', '6M', 'YTD', '1Y', 'ALL'];

export function getPeriodDates(period) {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const starts = {
    '1W':  new Date(now.getTime() - 7 * 864e5),
    '1M':  new Date(y, m, 1),           // This Month (1st to now)
    '3M':  new Date(y, m - 2, 1),       // Last 3 Months (1st of 2 months ago)
    '6M':  new Date(y, m - 5, 1),       // Last 6 Months (1st of 5 months ago)
    'YTD': new Date(y, 0, 1),
    '1Y':  new Date(y, m - 11, 1),      // Last 12 Months (1st of 11 months ago)
    'ALL': new Date('2020-01-01'),
  };
  const start = starts[period] || starts['ALL'];
  return { startDate: start.toISOString().split('T')[0], endDate: today };
}

/**
 * DateFilter component
 * Props:
 *   period        — current active period string ('1M', 'custom', etc.)
 *   onChange(obj) — called with { period, startDate, endDate }
 *   periods       — optional array of period strings to show (default: DEFAULT_PERIODS)
 *   className     — optional extra class on wrapper
 */
export default function DateFilter({ period = '1M', onChange, periods = DEFAULT_PERIODS, className = '' }) {
  const [showCustom, setShowCustom] = useState(period === 'custom');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const today = new Date().toISOString().split('T')[0];

  const handlePeriod = (p) => {
    setShowCustom(false);
    setCustomFrom('');
    setCustomTo('');
    onChange({ period: p, ...getPeriodDates(p) });
  };

  const handleToggleCustom = () => {
    const next = !showCustom;
    setShowCustom(next);
    if (!next && period === 'custom') {
      // revert to 1M when closing custom panel
      onChange({ period: '1M', ...getPeriodDates('1M') });
      setCustomFrom('');
      setCustomTo('');
    }
  };

  const handleApply = () => {
    if (!customFrom || !customTo) {
      alert('Please select both From and To dates');
      return;
    }
    if (customFrom > customTo) {
      alert('From date must be before To date');
      return;
    }
    onChange({ period: 'custom', startDate: customFrom, endDate: customTo });
    setShowCustom(false);
  };

  return (
    <div className={`date-filter ${className}`}>
      <div className="filter-bar">
        {periods.map(p => (
          <button
            key={p}
            className={`filter-btn${period === p ? ' active' : ''}`}
            onClick={() => handlePeriod(p)}
          >
            {p}
          </button>
        ))}
        <button
          className={`filter-btn${period === 'custom' || showCustom ? ' active' : ''}`}
          onClick={handleToggleCustom}
        >
          Custom ↓
        </button>
      </div>

      {showCustom && (
        <div className="date-filter-custom">
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', alignSelf: 'center' }}>From</span>
          <input
            type="date"
            className="date-input"
            value={customFrom}
            max={customTo || today}
            onChange={e => setCustomFrom(e.target.value)}
          />
          <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center' }}>To</span>
          <input
            type="date"
            className="date-input"
            value={customTo}
            min={customFrom}
            max={today}
            onChange={e => setCustomTo(e.target.value)}
          />
          <button
            className="filter-btn active"
            onClick={handleApply}
            disabled={!customFrom || !customTo}
            style={{ opacity: !customFrom || !customTo ? 0.5 : 1 }}
          >
            Apply
          </button>
        </div>
      )}
    </div>
  );
}
