// components/TransactionForm.js — Manual transaction input
import { useState, useEffect } from 'react';

const TYPES = [
  { id: 'income', label: 'Income', color: '#10b981' },
  { id: 'expense', label: 'Expense', color: '#ef4444' },
  { id: 'buy', label: 'Buy', color: '#6366f1' },
  { id: 'sell', label: 'Sell', color: '#f59e0b' },
];

const CURRENCIES = ['IDR', 'USD', 'TWD', 'SGD', 'HKD'];
const ACCOUNTS = ['BCA', 'Mandiri', 'Jenius', 'Ajaib', 'Interactive Brokers', 'Other'];
const CATEGORIES_INCOME = ['Salary', 'Freelance', 'Dividend', 'Interest', 'Transfer In', 'Other'];
const CATEGORIES_EXPENSE = ['Rent', 'Food', 'Transport', 'Utilities', 'Subscriptions', 'Shopping', 'Entertainment', 'Health', 'Education', 'Other'];
const CATEGORIES_BUY = ['IDX Stock', 'US Stock', 'ETF', 'Mutual Fund', 'Bond', 'Crypto', 'Other'];

const inputStyle = {
  padding: '9px 10px',
  background: 'var(--bg-primary)',
  border: '1px solid var(--border-color)',
  borderRadius: 8,
  color: 'var(--text-primary)',
  outline: 'none',
  boxSizing: 'border-box',
  width: '100%',
};

export default function TransactionForm({ onSuccess }) {
  const [type, setType] = useState('income');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('IDR');
  const [category, setCategory] = useState('');
  const [symbol, setSymbol] = useState('');
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [account, setAccount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [history, setHistory] = useState([]);

  const isBuySell = type === 'buy' || type === 'sell';
  const categories = type === 'income' ? CATEGORIES_INCOME : type === 'expense' ? CATEGORIES_EXPENSE : CATEGORIES_BUY;

  useEffect(() => {
    setCategory(categories[0]);
  }, [type]);

  useEffect(() => {
    if (type === 'buy' && qty && price) {
      setAmount(String(Number(qty) * Number(price)));
    }
  }, [qty, price, type]);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const res = await fetch('/api/transactions?action=recent');
      if (res.ok) {
        const d = await res.json();
        setHistory(d.rows || []);
      }
    } catch {}
  };

  const reset = () => {
    setAmount('');
    setSymbol('');
    setQty('');
    setPrice('');
    setNotes('');
    setCategory(categories[0]);
  };

  const submit = async () => {
    if (loading) return;

    setLoading(true);
    setToast(null);

    try {
      const body = {
        type,
        date,
        amount: parseFloat(amount) || 0,
        currency,
        category,
        account,
        notes,
        ...(isBuySell && { symbol: symbol.toUpperCase(), qty: parseFloat(qty), price: parseFloat(price) }),
      };

      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (res.ok) {
        setToast({ type: 'success', msg: `${TYPES.find((t) => t.id === type)?.label} ${currency} ${Number(amount).toLocaleString()} saved.` });
        reset();
        loadHistory();
        onSuccess?.(data);
      } else {
        setToast({ type: 'error', msg: data.error || 'Failed to save transaction.' });
      }
    } catch (e) {
      setToast({ type: 'error', msg: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <div className="section-title">Add Transaction</div>

      <div className="tab-group mb-4 w-full" style={{ overflowX: 'auto' }}>
        {TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => setType(t.id)}
            className={`tab-btn ${type === t.id ? 'active' : ''}`}
            style={type === t.id ? { background: t.color, boxShadow: `0 4px 12px ${t.color}44` } : { whiteSpace: 'nowrap' }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }} className="mb-2">
        <div>
          <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="text-sm" style={inputStyle} />
        </div>
        <div>
          <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Account</label>
          <select value={account} onChange={(e) => setAccount(e.target.value)} className="text-sm" style={inputStyle}>
            <option value="">Select account...</option>
            {ACCOUNTS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="mb-2">
        <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Category</label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="text-sm" style={inputStyle}>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {isBuySell ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }} className="mb-2">
          <div>
            <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Symbol</label>
            <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} placeholder="BBCA.JK" className="text-sm font-mono" style={inputStyle} />
          </div>
          <div>
            <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Quantity</label>
            <input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="100" className="text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Price</label>
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="8500" className="text-sm" style={inputStyle} />
          </div>
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }} className="mb-2">
        <div>
          <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>
            Amount {isBuySell ? '(auto-calculated)' : ''}
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            className="text-sm"
            style={inputStyle}
            readOnly={isBuySell}
          />
        </div>
        <div>
          <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Currency</label>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="text-sm" style={inputStyle}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="mb-3">
        <label className="text-xs font-bold text-muted mb-1" style={{ display: 'block' }}>Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes..."
          className="text-sm"
          style={{ ...inputStyle, height: 48, resize: 'vertical' }}
        />
      </div>

      {isBuySell && qty && price ? (
        <div className="font-mono font-bold text-sm mb-2" style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)' }}>
          Total: {currency} {Number(amount || (Number(qty) * Number(price))).toLocaleString()}
        </div>
      ) : null}

      {toast ? (
        <div
          className="font-semibold text-sm mb-2"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: toast.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
            color: toast.type === 'success' ? '#10b981' : '#ef4444',
          }}
        >
          {toast.msg}
        </div>
      ) : null}

      <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
        <button
          onClick={submit}
          disabled={loading || !amount}
          className="font-bold text-md"
          style={{
            flex: 1,
            minWidth: 180,
            padding: '12px 20px',
            borderRadius: 10,
            background: loading
              ? 'var(--text-muted)'
              : `linear-gradient(135deg, ${TYPES.find((t) => t.id === type)?.color}, ${TYPES.find((t) => t.id === type)?.color}cc)`,
            color: '#fff',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? 'Saving...' : `Save ${TYPES.find((t) => t.id === type)?.label}`}
        </button>
        <button
          onClick={reset}
          className="text-md"
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'var(--bg-elevated)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-color)',
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
      </div>

      {history.length > 0 ? (
        <div className="mt-4">
          <div className="text-xs font-bold text-muted mb-2">Recent Transactions</div>
          <div className="flex flex-col gap-1">
            {history.slice(0, 5).map((h, i) => {
              const t = TYPES.find((it) => it.id === (h.type?.toLowerCase() || 'income'));
              return (
                <div
                  key={i}
                  className="flex justify-between items-center text-xs"
                  style={{
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <span>
                    <span className="font-bold">{t?.label || h.type}</span>
                    {h.symbol ? <span className="font-mono text-accent" style={{ marginLeft: 6 }}>{h.symbol}</span> : null}
                  </span>
                  <span className="font-bold font-mono" style={{ color: t?.color || 'var(--text-primary)' }}>
                    {(h.currency || 'IDR')} {Number(h.amount || 0).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
