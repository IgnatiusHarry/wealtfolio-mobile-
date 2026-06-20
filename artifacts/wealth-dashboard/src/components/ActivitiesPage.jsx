// components/ActivitiesPage.js — Transactions + Holdings + Accounts + Recurring + Tags + Hidden
import { useState, useEffect, useCallback, useMemo } from 'react';
import PrivacyText from './PrivacyText';
import DateFilter, { getPeriodDates } from './DateFilter';
import * as secureClient from '../lib/secureClient';

function Money({ value }) {
  return <PrivacyText value={`Rp ${Math.round(value).toLocaleString()}`} />;
}

const CURRENCY_SYMBOLS = { IDR: 'Rp', USD: '$', NTD: 'NT$', SGD: 'S$', HKD: 'HK$' };
function formatAmount(amount, currency) {
  const sym = CURRENCY_SYMBOLS[currency] || currency || 'Rp';
  const formatted = ['IDR', 'NTD'].includes(currency)
    ? Math.round(amount).toLocaleString()
    : Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sym} ${formatted}`;
}

const parseNumber = (value) => {
  if (value == null || value === '') return 0;
  const cleaned = String(value).replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

// Format timestamp with day name and time
function getFormattedDateTime(createdAt) {
  if (!createdAt) return '';

  const date = new Date(createdAt);

  const optionsDate = {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
    timeZone: 'Asia/Taipei'
  };

  const optionsTime = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Taipei'
  };

  const day = date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Taipei' });
  const datePart = date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'Asia/Taipei' });
  const time = date.toLocaleTimeString('en-US', optionsTime);

  return `${day}, ${datePart} · ${time}`;
}

const TABS = [
  { id: 'transactions', label: 'Transactions' },
  { id: 'holdings',     label: 'Holdings' },
  { id: 'accounts',     label: 'Accounts' },
  { id: 'recurring',    label: 'Recurring' },
  { id: 'tags',         label: 'Tags' },
  { id: 'hidden',       label: 'Hidden' },
];

const ACTIVITY_TYPES = [
  { id: 'INFLOW', label: '⬇ Income', color: '#10b981' },
  { id: 'OUTFLOW', label: '⬆ Expense', color: '#ef4444' },
  { id: 'TRANSFER', label: '🔄 Transfer', color: '#06b6d4' },
  { id: 'BUY', label: '📈 Buy', color: '#10b981' },
  { id: 'SELL', label: '📉 Sell', color: '#ef4444' },
  { id: 'DIVIDEND', label: '💰 Dividend', color: '#f59e0b' },
  { id: 'FEE', label: '💸 Fee', color: '#f97316' },
];

// ── Helpers ─────────────────────────────────────────────────────────────────
const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  if (a >= 1e9) return 'Rp' + (v / 1e9).toFixed(1) + 'M';
  if (a >= 1e6) return 'Rp' + (v / 1e6).toFixed(1) + 'jt';
  return 'Rp' + Math.round(v || 0).toLocaleString();
};

const typeColor = (t) => {
  if (['INFLOW','DIVIDEND','BUY'].includes(t)) return '#10b981';
  if (['OUTFLOW','FEE','SELL'].includes(t)) return '#ef4444';
  return '#06b6d4';
};

const typeIcon = (t) => {
  const m = { INFLOW:'⬇', OUTFLOW:'⬆', BUY:'📈', SELL:'📉', DIVIDEND:'💰', FEE:'💸', TRANSFER:'🔄' };
  return m[t] || '•';
};

// ── Holdings Tab ─────────────────────────────────────────────────────────────
function HoldingsTab() {
  const [holdings, setHoldings] = useState([]);
  const [assets, setAssets] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ by: 'current_value_idr', dir: 'desc' });
  const [editingHoldingId, setEditingHoldingId] = useState(null);
  const [holdingDraft, setHoldingDraft] = useState({});
  const [holdingError, setHoldingError] = useState('');
  const [holdingSaving, setHoldingSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [pRes, aRes] = await Promise.all([
          fetch('/api/dashboard-data?table=portfolio&limit=500'),
          fetch('/api/dashboard-data?table=investment_assets&limit=500'),
        ]);


        const [pJson, aJson] = await Promise.all([pRes.json(), aRes.ok ? aRes.json() : { data: [] }]);
        const assetMap = {};
        (aJson.data || []).forEach(a => { if (a.id) assetMap[String(a.id)] = a; });
        setAssets(assetMap);
        setHoldings(pJson.data || []);

      } catch (e) { console.error('Holdings:', e); }
      finally { setLoading(false); }
    })();
  }, []);

  const startHoldingEdit = (holding) => {
    setEditingHoldingId(holding.id);
    setHoldingDraft({
      quantity: holding.quantity || 0,
      avg_price: holding.avg_price || 0,
      current_price: holding.current_price || 0,
      total_invested_idr: holding.total_invested_idr || 0,
      current_value_idr: holding.current_value_idr || 0,
    });
    setHoldingError('');
  };

  const cancelHoldingEdit = () => {
    setEditingHoldingId(null);
    setHoldingDraft({});
    setHoldingError('');
  };

  const saveHoldingEdit = async () => {
    if (!editingHoldingId) return;
    setHoldingSaving(true);
    setHoldingError('');

    const payload = {
      quantity: parseNumber(holdingDraft.quantity),
      avg_price: parseNumber(holdingDraft.avg_price),
      current_price: parseNumber(holdingDraft.current_price),
      total_invested_idr: parseNumber(holdingDraft.total_invested_idr),
      current_value_idr: parseNumber(holdingDraft.current_value_idr),
    };

    const { success, error, data } = await secureClient.portfolio.update(editingHoldingId, payload);
    if (!success) {
      setHoldingError(error || 'Failed to save holding');
      setHoldingSaving(false);
      return;
    }

    setHoldings((prev) => prev.map((h) => (h.id === editingHoldingId ? { ...h, ...data } : h)));
    cancelHoldingEdit();
    setHoldingSaving(false);
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading holdings...</div>;

  const enriched = holdings.map(h => {
  const asset = assets[h.asset_id] || {};
  const quantity = Number(h.quantity || 0);
  const currentPrice = Number(h.current_price || 0);
  const avgPrice = Number(h.avg_price || 0);
  const invested = Number(h.total_invested_idr || 0);
  const currentValue = Number(h.current_value_idr || 0);

  const unrealized = currentValue - invested;

  return {
    ...h,
    symbol: asset.symbol || (h.asset_id ? `ID: ${h.asset_id}` : 'N/A'),

    name: asset.asset_name || 'Unknown',
    quantity,
    avg_price: avgPrice,
    current_price: currentPrice,
    total_invested_idr: invested,
    current_value_idr: currentValue,
    unrealized,
  };
});

  const totalValue = enriched.reduce((s, h) => s + Number(h.current_value_idr || 0), 0);
  const totalInvested = enriched.reduce((s, h) => s + Number(h.total_invested_idr || 0), 0);
  const totalPnl = totalValue - totalInvested;

  const sorted = [...enriched]
    .filter(h => !search || h.symbol.toLowerCase().includes(search.toLowerCase()) || h.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort.dir === 'desc' ? Number(b[sort.by] || 0) - Number(a[sort.by] || 0) : Number(a[sort.by] || 0) - Number(b[sort.by] || 0));

  const sortBtn = (by, label) => (
    <span onClick={() => setSort(s => ({ by, dir: s.by === by && s.dir === 'desc' ? 'asc' : 'desc' }))}
      style={{ cursor: 'pointer', color: sort.by === by ? '#6366f1' : 'inherit' }}>
      {label}{sort.by === by ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : ''}
    </span>
  );

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 14 }}>
        {[
          { l: 'Portfolio Value', v: fmtShort(totalValue), c: '#6366f1' },
          { l: 'Total Invested', v: fmtShort(totalInvested), c: '#8b5cf6' },
          { l: 'Unrealized P&L', v: (totalPnl >= 0 ? '+' : '') + fmtShort(totalPnl), c: totalPnl >= 0 ? '#10b981' : '#ef4444' },
        ].map((k, i) => (
          <div key={i} style={{ padding: '12px 14px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, borderLeft: `3px solid ${k.c}` }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>{k.l}</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: k.c }}><PrivacyText value={k.v} /></div>
          </div>
        ))}
      </div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search symbol or name..."
        style={{ width: '100%', padding: '8px 12px', marginBottom: 12, borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
      {sorted.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 50, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>No holdings found. Add investment transactions to build your portfolio.
        </div>
      ) : (
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr 100px', padding: '10px 14px', background: 'var(--bg-elevated)', fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', gap: 8 }}>
            <span>Asset</span> {sortBtn('quantity','Qty')} {sortBtn('avg_price','Avg Price')} {sortBtn('current_price','Current Price')} {sortBtn('current_value_idr','Value')} <span style={{ textAlign:'right' }}>P&amp;L</span> <span style={{ textAlign: 'right' }}>Actions</span>
          </div>
          {sorted.map((h, i) => {
            const pct = h.total_invested_idr > 0 ? (h.unrealized / Number(h.total_invested_idr) * 100) : 0;
            const w = totalValue > 0 ? (Number(h.current_value_idr) / totalValue * 100) : 0;
            const isEditing = editingHoldingId === h.id;
            return (
              <div key={h.id || i} 
                onClick={() => window.open(`https://www.tradingview.com/symbols/${encodeURIComponent(h.symbol.endsWith('.JK') ? 'IDX:' + h.symbol.replace('.JK', '') : h.symbol)}`, '_blank')}
                style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr 100px', padding: '12px 14px', gap: 8, borderBottom: '1px solid var(--border-color)', alignItems: 'center', cursor: 'pointer' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{h.symbol}</div>

                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>{h.name}</div>
                  <div style={{ height: 3, background: 'var(--border-color)', borderRadius: 2, marginTop: 4 }}>
                    <div style={{ height: '100%', width: `${w}%`, background: '#6366f1', borderRadius: 2 }} />
                  </div>
                  <div style={{ fontSize: 9, color: '#6366f1', marginTop: 1 }}>{w.toFixed(1)}%</div>
                </div>
                <div style={{ fontSize: 12 }}>
                  {isEditing ? (
                    <input value={holdingDraft.quantity} onChange={(e) => setHoldingDraft((prev) => ({ ...prev, quantity: e.target.value }))}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 12 }} />
                  ) : Number(h.quantity || 0).toLocaleString()}
                </div>
                <div style={{ fontSize: 12 }}>
                  {isEditing ? (
                    <input value={holdingDraft.avg_price} onChange={(e) => setHoldingDraft((prev) => ({ ...prev, avg_price: e.target.value }))}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 12 }} />
                  ) : <PrivacyText value={formatAmount(h.avg_price || 0, h.currency || 'IDR')} />}
                </div>
                <div style={{ fontSize: 12 }}>
                  {isEditing ? (
                    <input value={holdingDraft.current_price} onChange={(e) => setHoldingDraft((prev) => ({ ...prev, current_price: e.target.value }))}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 12 }} />
                  ) : <PrivacyText value={formatAmount(h.current_price || 0, h.currency || 'IDR')} />}
                </div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>
                  {isEditing ? (
                    <input value={holdingDraft.current_value_idr} onChange={(e) => setHoldingDraft((prev) => ({ ...prev, current_value_idr: e.target.value }))}
                      style={{ width: '100%', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 12 }} />
                  ) : <PrivacyText value={fmtShort(h.current_value_idr || 0)} />}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: h.unrealized >= 0 ? '#10b981' : '#ef4444' }}>
                    {h.unrealized >= 0 ? '+' : ''}<PrivacyText value={fmtShort(h.unrealized)} />
                  </div>
                  <div style={{ fontSize: 10, color: h.unrealized >= 0 ? '#10b981' : '#ef4444' }}>{pct >= 0 ? '+' : ''}{pct.toFixed(2)}%</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                  {isEditing ? (
                    <>
                      <button onClick={saveHoldingEdit} disabled={holdingSaving} style={{ padding: '6px 12px', borderRadius: 8, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>{holdingSaving ? 'Saving...' : 'Save'}</button>
                      <button onClick={cancelHoldingEdit} disabled={holdingSaving} style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
                      {holdingError && <div style={{ fontSize: 10, color: '#ef4444' }}>{holdingError}</div>}
                    </>
                  ) : (
                    <button onClick={() => startHoldingEdit(h)} style={{ padding: '6px 12px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>Edit</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Accounts Tab ─────────────────────────────────────────────────────────────
function AccountsTab() {
  const [accounts, setAccounts] = useState([]);
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', balance: '', currency: 'IDR', type: 'Bank' });
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [accountDraft, setAccountDraft] = useState({});
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState('');

  const normalizeCurrency = (currency) => {
    const currencyCode = String(currency || 'IDR').toUpperCase();
    return currencyCode === 'TWD' ? 'NTD' : currencyCode;
  };

  const parseBalance = (balance) => {
    if (balance == null || balance === '') return 0;
    if (typeof balance === 'number') return balance;
    const cleaned = String(balance).replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const normalizeAccount = useCallback((account) => ({
    ...account,
    balance: parseBalance(account?.balance),
    currency: normalizeCurrency(account?.currency),
    type: account?.type || 'Bank',
  }), []);

  const fetchFxRates = useCallback(async () => {
    try {
      const res = await fetch('/api/prices');
      if (!res.ok) throw new Error('Failed to load FX rates');
      const data = await res.json();
      if (data?.fxRates) {
        const normalized = { IDR: 1, ...data.fxRates };
        if (!normalized.NTD && normalized.TWD) normalized.NTD = normalized.TWD;
        if (!normalized.TWD && normalized.NTD) normalized.TWD = normalized.NTD;
        setFxRates(normalized);
      } else {
        console.warn('AccountsTab: /api/prices returned no fxRates', data);
      }
    } catch (error) {
      console.error('AccountsTab FX load error:', error);
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data?table=accounts&limit=100');
      const json = res.ok ? await res.json() : { data: [] };
      setAccounts(json.data || []);
    } catch (error) {
      console.error('AccountsTab load error:', error);
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const startAccountEdit = (acc) => {
    setEditingAccountId(acc.id);
    setAccountDraft({
      name: acc.name || '',
      balance: acc.balance || 0,
      currency: acc.currency || 'IDR',
      type: acc.type || 'Bank',
    });
    setAccountError('');
  };

  const cancelAccountEdit = () => {
    setEditingAccountId(null);
    setAccountDraft({});
    setAccountError('');
  };

  const saveAccountEdit = async () => {
    if (!editingAccountId) return;
    setAccountSaving(true);
    setAccountError('');

    const { success, error, data } = await secureClient.accounts.update(editingAccountId, {
      name: String(accountDraft.name || '').trim(),
      balance: parseNumber(accountDraft.balance),
      currency: String(accountDraft.currency || 'IDR').toUpperCase(),
      type: String(accountDraft.type || 'Bank'),
    });

    if (!success) {
      setAccountError(error || 'Failed to save account');
      setAccountSaving(false);
      return;
    }

    setAccounts((prev) => prev.map((a) => (a.id === editingAccountId ? { ...a, ...data } : a)));
    cancelAccountEdit();
    setAccountSaving(false);
  };

  useEffect(() => {
    loadAccounts();
    fetchFxRates();
  }, [loadAccounts, fetchFxRates]);

  const accountsWithNumericBalance = useMemo(
    () => accounts.map(normalizeAccount),
    [accounts, normalizeAccount]
  );

  const toIDR = useCallback(
    (amount, currency) => {
      const value = Number(amount) || 0;
      if (currency === 'IDR') return value;
      const rate = fxRates[currency];
      if (rate == null) {
        console.warn('AccountsTab missing FX rate for currency', currency);
        return 0;
      }
      return value * rate;
    },
    [fxRates]
  );

  const accountsWithIdr = useMemo(
    () => accountsWithNumericBalance.map((acc) => ({
      ...acc,
      fxRate: acc.currency === 'IDR' ? 1 : fxRates[acc.currency] ?? null,
      balanceIdr: toIDR(acc.balance, acc.currency),
    })),
    [accountsWithNumericBalance, fxRates, toIDR]
  );

  const totalIdr = useMemo(
    () => accountsWithIdr.reduce((sum, acc) => sum + acc.balanceIdr, 0),
    [accountsWithIdr]
  );

  const missingFxRate = useMemo(
    () => accountsWithIdr.some((acc) => acc.currency !== 'IDR' && acc.fxRate == null),
    [accountsWithIdr]
  );

  const ICONS = { Cash: '💵', Bank: '🏦', Investment: '📈', Crypto: '₿', Property: '🏠', Other: '💼' };
  const COLORS = { Cash: '#10b981', Bank: '#6366f1', Investment: '#8b5cf6', Crypto: '#f59e0b', Property: '#06b6d4', Other: '#6b7280' };

  if (loading) return <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading accounts...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Total Liquid Assets (IDR)</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#6366f1' }}><PrivacyText value={fmtShort(totalIdr)} /></div>
        </div>
        <button onClick={() => setShowAdd((s) => !s)} style={{ padding: '8px 16px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>+ Add Account</button>
      </div>

      {missingFxRate && (
        <div style={{ fontSize: 11, color: '#d97706', marginBottom: 12 }}>
          Some non-IDR balances are excluded because FX rates are unavailable.
        </div>
      )}

      {showAdd && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid #6366f140', borderRadius: 12, padding: 16, marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, alignItems: 'end' }}>
            {[{ l: 'Name', k: 'name', t: 'text', p: 'e.g. BCA' }, { l: 'Balance', k: 'balance', t: 'number', p: '0' }].map((f) => (
              <div key={f.k}>
                <label style={{ fontSize: 10, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{f.l}</label>
                <input type={f.t} value={form[f.k]} onChange={(e) => setForm((prev) => ({ ...prev, [f.k]: e.target.value }))} placeholder={f.p}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }} />
              </div>
            ))}
            {[{ l: 'Currency', k: 'currency', opts: ['IDR', 'USD', 'SGD', 'NTD', 'HKD'] }, { l: 'Type', k: 'type', opts: ['Cash', 'Bank', 'Investment', 'Crypto', 'Property', 'Other'] }].map((f) => (
              <div key={f.k}>
                <label style={{ fontSize: 10, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{f.l}</label>
                <select value={form[f.k]} onChange={(e) => setForm((prev) => ({ ...prev, [f.k]: e.target.value }))}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}>
                  {f.opts.map((o) => <option key={o}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={async () => {
              if (!form.name) return;
              const { success, error } = await secureClient.accounts.insert({
                name: form.name,
                balance: parseNumber(form.balance),
                currency: form.currency,
                type: form.type,
              });
              if (!success) {
                console.warn('Accounts save failed:', error);
                return;
              }
              setForm({ name: '', balance: '', currency: 'IDR', type: 'Bank' });
              setShowAdd(false);
              await loadAccounts();
              await fetchFxRates();
            }} style={{ padding: '7px 18px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>Save</button>
            <button onClick={() => setShowAdd(false)} style={{ padding: '7px 14px', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
          </div>
        </div>
      )}

      {accounts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 50, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏦</div><div style={{ fontWeight: 700 }}>No accounts yet</div>
          <div style={{ fontSize: 12, marginTop: 6 }}>Add your bank accounts and wallets to track total liquid assets.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
          {accountsWithIdr.map((acc, i) => {
            const color = COLORS[acc.type] || '#6b7280';
            const isEditing = editingAccountId === acc.id;
            return (
              <div key={acc.id || i} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '16px 18px', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{ICONS[acc.type] || '💼'} {acc.type || 'Account'}</div>
                    {isEditing ? (
                      <input value={accountDraft.name || ''} onChange={(e) => setAccountDraft((prev) => ({ ...prev, name: e.target.value }))}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 14 }} />
                    ) : (
                      <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc.name}</div>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                    <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: `${color}18`, color }}>{isEditing ? accountDraft.currency : acc.currency}</span>
                    {isEditing ? (
                      <button onClick={() => startAccountEdit(acc)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}>Refresh</button>
                    ) : null}
                  </div>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>Balance</div>
                  {isEditing ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <input value={accountDraft.balance || ''} onChange={(e) => setAccountDraft((prev) => ({ ...prev, balance: e.target.value }))}
                        style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 14 }} />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <select value={accountDraft.currency || 'IDR'} onChange={(e) => setAccountDraft((prev) => ({ ...prev, currency: e.target.value }))}
                          style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 14 }}>
                          {['IDR', 'USD', 'SGD', 'NTD', 'HKD'].map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select value={accountDraft.type || 'Bank'} onChange={(e) => setAccountDraft((prev) => ({ ...prev, type: e.target.value }))}
                          style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 14 }}>
                          {['Cash', 'Bank', 'Investment', 'Crypto', 'Property', 'Other'].map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={saveAccountEdit} disabled={accountSaving} style={{ flex: 1, padding: '10px', borderRadius: 8, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>{accountSaving ? 'Saving...' : 'Save'}</button>
                        <button onClick={cancelAccountEdit} disabled={accountSaving} style={{ flex: 1, padding: '10px', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
                      </div>
                      {accountError && <div style={{ fontSize: 11, color: '#ef4444' }}>{accountError}</div>}
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800, color }}><PrivacyText value={formatAmount(acc.balance, acc.currency)} /></div>
                      {acc.currency !== 'IDR' && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                          ≈ {fmtShort(acc.balanceIdr)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {!isEditing && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                    <button onClick={() => startAccountEdit(acc)} style={{ padding: '7px 14px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>Edit</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Recurring Tab ─────────────────────────────────────────────────────────────
function RecurringTab() {
  const [list, setList] = useState(() => {
    try { return JSON.parse(localStorage.getItem('hwt_recurring') || '[]'); } catch { return []; }
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name:'', amount:'', currency:'IDR', frequency:'monthly', type:'OUTFLOW', nextDate:'' });

  const save = (l) => { setList(l); localStorage.setItem('hwt_recurring', JSON.stringify(l)); };
  const add = () => {
    if (!form.name) return;
    save([...list, { ...form, id: Date.now(), amount: parseFloat(form.amount)||0 }]);
    setForm({ name:'', amount:'', currency:'IDR', frequency:'monthly', type:'OUTFLOW', nextDate:'' });
    setShowAdd(false);
  };
  const remove = (id) => save(list.filter(r => r.id !== id));

  const FREQS = { daily:'📅 Daily', weekly:'📅 Weekly', biweekly:'📅 Bi-weekly', monthly:'📆 Monthly', quarterly:'📆 Quarterly', annually:'📆 Annually' };
  const moEq = (r) => ({ daily:30, weekly:4.3, biweekly:2.1, monthly:1, quarterly:1/3, annually:1/12 }[r.frequency] || 1) * r.amount;
  const totalIn  = list.filter(r => r.type === 'INFLOW').reduce((s, r) => s + moEq(r), 0);
  const totalOut = list.filter(r => r.type === 'OUTFLOW').reduce((s, r) => s + moEq(r), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {[['Monthly Income', totalIn, '#10b981'],['Monthly Expense', totalOut, '#ef4444'],['Net', totalIn-totalOut, totalIn-totalOut>=0?'#10b981':'#ef4444']].map(([l,v,c]) => (
            <div key={l} style={{ padding: '10px 14px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, borderLeft: `3px solid ${c}` }}>
              <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 2 }}>{l}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: c }}><PrivacyText value={fmtShort(v)} /></div>
            </div>
          ))}
        </div>
        <button onClick={() => setShowAdd(s => !s)} style={{ padding: '8px 16px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>+ Add Recurring</button>
      </div>
      {showAdd && (
        <div style={{ background: 'var(--bg-card)', border: '1px solid #6366f140', borderRadius: 12, padding: 16, marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
            {[{l:'Name',k:'name',t:'text',p:'e.g. Salary'},{l:'Amount',k:'amount',t:'number',p:'0'},{l:'Next Date',k:'nextDate',t:'date'}].map(f => (
              <div key={f.k}>
                <label style={{ fontSize: 10, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{f.l}</label>
                <input type={f.t} value={form[f.k]} onChange={e => setForm(p=>({...p,[f.k]:e.target.value}))} placeholder={f.p}
                  style={{ width:'100%', padding:'7px 10px', borderRadius:7, border:'1px solid var(--border-color)', background:'var(--bg-elevated)', color:'var(--text-primary)', fontSize:12 }} />
              </div>
            ))}
            {[{l:'Frequency',k:'frequency',opts:Object.keys(FREQS)},{l:'Type',k:'type',opts:['INFLOW','OUTFLOW']},{l:'Currency',k:'currency',opts:['IDR','USD','SGD']}].map(f => (
              <div key={f.k}>
                <label style={{ fontSize: 10, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>{f.l}</label>
                <select value={form[f.k]} onChange={e => setForm(p=>({...p,[f.k]:e.target.value}))}
                  style={{ width:'100%', padding:'7px 10px', borderRadius:7, border:'1px solid var(--border-color)', background:'var(--bg-elevated)', color:'var(--text-primary)', fontSize:12 }}>
                  {f.opts.map(o => <option key={o} value={o}>{f.k==='frequency'? FREQS[o] : o}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{ display:'flex', gap:8, marginTop:12 }}>
            <button onClick={add} style={{ padding:'7px 18px', borderRadius:8, background:'#6366f1', color:'#fff', border:'none', cursor:'pointer', fontSize:12 }}>Save</button>
            <button onClick={() => setShowAdd(false)} style={{ padding:'7px 14px', borderRadius:8, background:'var(--bg-elevated)', color:'var(--text-muted)', border:'1px solid var(--border-color)', cursor:'pointer', fontSize:12 }}>Cancel</button>
          </div>
        </div>
      )}
      {list.length === 0 ? (
        <div style={{ textAlign:'center', padding:50, background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, color:'var(--text-muted)' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>🔄</div><div style={{ fontWeight:700 }}>No recurring transactions</div>
          <div style={{ fontSize:12, marginTop:6 }}>Track salary, rent, subscriptions and other recurring cash flows.</div>
        </div>
      ) : (
        <div style={{ background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, overflow:'hidden' }}>
          {list.map((r, i) => {
            const color = r.type === 'INFLOW' ? '#10b981' : '#ef4444';
            return (
              <div key={r.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 16px', borderBottom: i < list.length-1 ? '1px solid var(--border-color)' : 'none' }}>
                <div style={{ width:38, height:38, borderRadius:'50%', background:`${color}15`, border:`2px solid ${color}30`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>
                  {r.type === 'INFLOW' ? '⬇' : '⬆'}
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>{r.name}</div>
                  <div style={{ display:'flex', gap:6, marginTop:3 }}>
                    <span style={{ fontSize:9, padding:'2px 7px', borderRadius:10, background:'var(--bg-elevated)', color:'var(--text-muted)', fontWeight:600, textTransform:'uppercase' }}>{FREQS[r.frequency] || r.frequency}</span>
                    {r.nextDate && <span style={{ fontSize:9, color:'var(--text-muted)' }}>Next: {r.nextDate}</span>}
                  </div>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:13, fontWeight:700, color }}>{r.type==='INFLOW'?'+':'-'}{formatAmount(r.amount, r.currency)}</div>
                  <div style={{ fontSize:9, color:'var(--text-muted)' }}>≈ {fmtShort(moEq(r))}/mo</div>
                </div>
                <button onClick={() => remove(r.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-muted)', fontSize:18, padding:'0 4px' }}>×</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Tags Tab ──────────────────────────────────────────────────────────────────
function TagsTab({ allActivities }) {
  const [showAll, setShowAll] = useState(false);
  const tagMap = {};
  allActivities.forEach(a => {
    const tag = (a.category || 'Uncategorized').trim();
    if (!tagMap[tag]) tagMap[tag] = { count: 0, total: 0, type: a.type };
    tagMap[tag].count++;
    tagMap[tag].total += a.amountIdr || 0;
  });
  const tags = Object.entries(tagMap).map(([name, d]) => ({ name, ...d })).sort((a,b) => b.total - a.total);
  const shown = showAll ? tags : tags.slice(0, 15);
  const maxTotal = Math.max(...tags.map(t => t.total), 1);

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
        <div style={{ fontSize:13, fontWeight:700 }}>{tags.length} Categories</div>
        <div style={{ fontSize:11, color:'var(--text-muted)' }}>{allActivities.length} transactions</div>
      </div>
      {tags.length === 0 ? (
        <div style={{ textAlign:'center', padding:50, background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, color:'var(--text-muted)' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>🏷️</div><div style={{ fontWeight:700 }}>No tags yet</div>
          <div style={{ fontSize:12, marginTop:6 }}>Transaction categories will appear here automatically.</div>
        </div>
      ) : (
        <>
          <div style={{ background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, overflow:'hidden' }}>
            {shown.map((tag, i) => {
              const isIncome = ['INFLOW','DIVIDEND'].includes(tag.type);
              const color = isIncome ? '#10b981' : '#6366f1';
              return (
                <div key={tag.name} style={{ padding:'12px 16px', borderBottom: i < shown.length-1 ? '1px solid var(--border-color)' : 'none' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span style={{ padding:'2px 10px', borderRadius:12, fontSize:11, fontWeight:600, background:`${color}15`, color }}>{tag.name}</span>
                      <span style={{ fontSize:10, color:'var(--text-muted)' }}>{tag.count}×</span>
                    </div>
                    <div style={{ fontSize:12, fontWeight:700, color }}><PrivacyText value={fmtShort(tag.total)} /></div>
                  </div>
                  <div style={{ height:3, background:'var(--bg-elevated)', borderRadius:2 }}>
                    <div style={{ height:'100%', width:`${(tag.total/maxTotal)*100}%`, background:color, borderRadius:2, transition:'width 0.4s ease' }} />
                  </div>
                </div>
              );
            })}
          </div>
          {tags.length > 15 && (
            <button onClick={() => setShowAll(s => !s)} style={{ width:'100%', marginTop:10, padding:10, borderRadius:8, background:'var(--bg-card)', border:'1px solid var(--border-color)', color:'var(--text-muted)', cursor:'pointer', fontSize:12 }}>
              {showAll ? '↑ Show Less' : `↓ Show All ${tags.length} Categories`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ── Hidden Transactions Tab ───────────────────────────────────────────────────
function HiddenTab({ allActivities }) {
  const [hiddenIds, setHiddenIds] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('hwt_hidden_tx') || '[]')); } catch { return new Set(); }
  });
  const [viewMode, setViewMode] = useState('hidden');

  const toggle = (id) => {
    const next = new Set(hiddenIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setHiddenIds(next);
    localStorage.setItem('hwt_hidden_tx', JSON.stringify([...next]));
  };

  const shown = viewMode === 'hidden'
    ? allActivities.filter(a => hiddenIds.has(a.id))
    : allActivities.slice(0, 100);

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
        <div>
          <div style={{ fontSize:13, fontWeight:700 }}>Hidden Transactions</div>
          <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:2 }}>{hiddenIds.size} hidden · excluded from totals</div>
        </div>
        <div style={{ display:'flex', gap:6 }}>
          {['hidden','all'].map(m => (
            <button key={m} onClick={() => setViewMode(m)} style={{
              padding:'5px 12px', borderRadius:8, fontSize:11, fontWeight:600, cursor:'pointer',
              background: viewMode===m ? '#6366f1' : 'var(--bg-card)',
              color: viewMode===m ? '#fff' : 'var(--text-secondary)',
              border: viewMode===m ? 'none' : '1px solid var(--border-color)',
            }}>{m==='hidden' ? `Hidden (${hiddenIds.size})` : 'All Transactions'}</button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <div style={{ textAlign:'center', padding:50, background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, color:'var(--text-muted)' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>🙈</div>
          <div style={{ fontWeight:700 }}>{viewMode==='hidden' ? 'No hidden transactions' : 'No transactions'}</div>
          <div style={{ fontSize:12, marginTop:6 }}>{viewMode==='hidden' ? 'Switch to "All Transactions" and click 🙈 to hide one.' : 'Load transactions first.'}</div>
        </div>
      ) : (
        <div style={{ background:'var(--bg-card)', border:'1px solid var(--border-color)', borderRadius:12, overflow:'hidden' }}>
          {shown.map((a, i) => {
            const isHidden = hiddenIds.has(a.id);
            const color = typeColor(a.type);
            const isIncome = ['INFLOW','DIVIDEND','BUY'].includes(a.type);
            return (
              <div key={a.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 14px', borderBottom: i < shown.length-1 ? '1px solid var(--border-color)' : 'none', opacity: isHidden ? 0.5 : 1 }}>
                <div style={{ width:34, height:34, borderRadius:'50%', background:`${color}15`, border:`2px solid ${color}30`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, flexShrink:0 }}>
                  {typeIcon(a.type)}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:12, fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.description}</div>
                  <div style={{ fontSize:10, color:'var(--text-muted)' }}>{a.category} · {a.dateStr}</div>
                </div>
                <div style={{ fontSize:12, fontWeight:700, color, marginRight:8 }}>
                  {isIncome?'+':'-'}<PrivacyText value={formatAmount(a.amount, a.currency)} />
                </div>
                <button onClick={() => toggle(a.id)} title={isHidden ? 'Unhide' : 'Hide'} style={{ background: isHidden ? 'rgba(99,102,241,0.15)' : 'var(--bg-elevated)', border:'1px solid var(--border-color)', borderRadius:6, padding:'4px 8px', cursor:'pointer', fontSize:14, color: isHidden ? '#6366f1' : 'var(--text-muted)' }}>
                  {isHidden ? '👁' : '🙈'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}



export default function ActivitiesPage() {
  const [activeTab, setActiveTab] = useState('transactions');
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterType, setFilterType] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);
  const [filterPeriod, setFilterPeriod] = useState('1M');
  const [filterDates, setFilterDates] = useState(getPeriodDates('1M'));
  const [editingTransactionId, setEditingTransactionId] = useState(null);
  const [transactionDraft, setTransactionDraft] = useState({});
  const [transactionSaving, setTransactionSaving] = useState(false);
  const [transactionError, setTransactionError] = useState('');
  const [expandedTxId, setExpandedTxId] = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const transRes = await fetch(`/api/dashboard-data?table=v_transactions_idr&limit=1000&order=date&asc=false&t=${Date.now()}`);

        if (!transRes.ok) throw new Error('Failed to fetch transactions');
        const transJson = await transRes.json();
        const transData = transJson.data || [];
        let invData = [];
        try {
          const invRes = await fetch(`/api/dashboard-data?table=investment_transactions&limit=1000&order=created_at&asc=false&t=${Date.now()}`);

          if (invRes.ok) {
            const invJson = await invRes.json();
            invData = invJson.data || [];
          }
        } catch (e) { console.log('investment_transactions not available:', e.message); }

        // Helper function to map transaction type to activity type
        const mapTransactionType = (dbType, category, amount) => {
          const type = (dbType || 'OUTFLOW').toUpperCase();
          const cat = (category || '').toUpperCase();
          
          // Priority: check category first
          if (cat === 'GAJI' || cat === 'SALARY' || cat === 'INCOME') return 'INFLOW';
          if (cat === 'DIVIDEND' || cat === 'INTEREST' || cat === 'BONUS' || cat === 'REFUND') return 'DIVIDEND';
          
          // Check type
          if (type === 'INCOME' || type === 'GAJI' || type === 'SALARY' || type === 'BONUS') return 'INFLOW';
          if (type === 'DIVIDEND' || type === 'INTEREST' || type === 'REFUND') return 'DIVIDEND';
          if (type === 'EXPENSE' || type === 'SPENDING') return 'OUTFLOW';
          if (type === 'FEE' || type === 'CHARGE') return 'FEE';
          
          // For TRANSFER, check if it's income (positive amount with income-like category)
          if (type === 'TRANSFER' && amount > 0 && (cat?.includes('GAJI') || cat?.includes('SALARY'))) {
            return 'INFLOW';
          }
          
          if (type === 'TRANSFER') return 'TRANSFER';
          if (type === 'ADJUSTMENT') return amount > 0 ? 'INFLOW' : 'OUTFLOW';
          return type;
        };

        const rawAll = [
          ...transData.map((t, idx) => ({
            id: t.id || `tx-${idx}`,
            type: mapTransactionType(t.type, t.category, t.amount_idr),
            date: t.date ? new Date(t.date + 'T00:00:00').getTime() : 0,
            dateStr: t.date || '',
            createdAt: t.created_at,
            description: t.description || t.notes || t.category || 'Transaction',
            amount: Number(t.amount) || 0,
            currency: t.currency || 'IDR',
            amountIdr: Math.abs(Number(t.amount_idr)) || 0,
            category: t.category || '',
            subcategory: t.subcategory || '',
            notes: t.notes || '',
            source: 'transactions',
            transfer_id: t.transfer_id || null,
          })),
          ...invData.map((i, idx) => ({
            id: i.id || `inv-${idx}`,
            type: (i.type || 'BUY').toUpperCase(),
            date: i.created_at ? new Date(i.created_at).getTime() : (i.date ? new Date(i.date + 'T00:00:00').getTime() : 0),
            dateStr: i.date || (i.created_at ? i.created_at.substring(0, 10) : ''),
            createdAt: i.created_at,
            description: `${i.symbol || '?'} × ${i.qty || 0} @ Rp ${Number(i.price || 0).toLocaleString()}`,
            amount: Number(i.total_idr) || (Number(i.qty || 0) * Number(i.price || 0)),
            currency: i.currency || 'IDR',
            amountIdr: Number(i.total_idr) || (Number(i.qty || 0) * Number(i.price || 0)),
            category: 'INVESTMENT',
            subcategory: '',
            notes: '',
            source: 'investment_transactions',
            transfer_id: null,
          })),
        ];

        const sourceData = rawAll;

        const all = sourceData;

        all.sort((a, b) => {
          if (sortBy === 'date') return sortDir === 'desc' ? b.date - a.date : a.date - b.date;
          if (sortBy === 'amount') return sortDir === 'desc' ? b.amountIdr - a.amountIdr : a.amountIdr - b.amountIdr;
          return 0;
        });

        setActivities(all);
      } catch (e) {
        console.error('Activities load error:', e);
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [sortBy, sortDir]);

  const startTransactionEdit = (tx) => {
    setEditingTransactionId(tx.id);
    setTransactionDraft({
      description: tx.description || '',
      category: tx.category || '',
      amount: tx.amount != null ? tx.amount : '',
      currency: tx.currency || 'IDR',
      type: tx.type || 'OUTFLOW',
      subcategory: tx.subcategory || '',
      notes: tx.notes || '',
      dateStr: tx.dateStr || '',
      source: tx.source || 'transactions',
    });
    setTransactionError('');
    setExpandedTxId(null);
  };

  const cancelTransactionEdit = () => {
    setEditingTransactionId(null);
    setTransactionDraft({});
    setTransactionError('');
  };

  const saveTransactionEdit = async () => {
    if (!editingTransactionId) return;
    setTransactionSaving(true);
    setTransactionError('');

    const table = transactionDraft.source === 'investment_transactions' ? 'investment_transactions' : 'transactions';
    const payload = {
      description: String(transactionDraft.description || '').trim(),
      category: String(transactionDraft.category || '').trim(),
      subcategory: String(transactionDraft.subcategory || '').trim(),
      notes: String(transactionDraft.notes || '').trim(),
      currency: String(transactionDraft.currency || 'IDR').toUpperCase(),
      type: String(transactionDraft.type || 'outflow').toLowerCase(),
      amount: parseNumber(transactionDraft.amount),
    };
    if (transactionDraft.dateStr) payload.date = transactionDraft.dateStr;
    if (payload.currency === 'IDR') payload.amount_idr = Math.abs(payload.amount);

    const result = await secureClient.secureWrite('update', table, payload, editingTransactionId);
    if (!result.success) {
      setTransactionError(result.error || 'Failed to save transaction');
      setTransactionSaving(false);
      return;
    }

    setActivities((prev) => prev.map((item) => item.id === editingTransactionId ? { ...item, ...payload, amountIdr: payload.amount_idr != null ? payload.amount_idr : item.amountIdr, description: payload.description, category: payload.category, subcategory: payload.subcategory, notes: payload.notes, currency: payload.currency, type: payload.type, dateStr: payload.date || item.dateStr } : item));
    cancelTransactionEdit();
    setTransactionSaving(false);
  };

  const [hiddenIds, setHiddenIds] = useState(new Set());
  useEffect(() => {
    const ids = JSON.parse(localStorage.getItem('hwt_hidden_tx') || '[]');
    setHiddenIds(new Set(ids));
  }, []);

  const filtered = activities.filter(a => {
    if (hiddenIds.has(a.id)) return false;
    if (filterType !== 'ALL' && a.type !== filterType) return false;
    // Date range filter
    const d = new Date(a.dateStr).getTime();
    if (filterDates.startDate && d < new Date(filterDates.startDate).getTime()) return false;
    if (filterDates.endDate && d > new Date(filterDates.endDate).getTime()) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (a.description || '').toLowerCase().includes(s) ||
        (a.category || '').toLowerCase().includes(s);
    }
    return true;
  });

  // Group by month
  const groupedByMonth = filtered.reduce((acc, a) => {
    if (!a.dateStr) return acc;
    const month = a.dateStr.substring(0, 7); // YYYY-MM
    if (!acc[month]) acc[month] = [];
    acc[month].push(a);
    return acc;
  }, {});

  const sortedMonths = Object.keys(groupedByMonth).sort().reverse();
  const pagedMonths = sortedMonths.slice(page * 3, (page + 1) * 3);
  const totalPages = Math.ceil(sortedMonths.length / 3);

  const typeConfig = (t) => ACTIVITY_TYPES.find(x => x.id === t) || { label: t, color: '#6b7280' };

  const isTransferOrExchange = (a) => 
    a.transfer_id || (a.category && ['CURRENCY EXCHANGE', 'TRANSFER', 'MUTASI', 'INVESTMENT'].includes(a.category.toUpperCase()));

  const totalIn = filtered.filter(a => ['INFLOW','DIVIDEND'].includes(a.type) && !isTransferOrExchange(a)).reduce((s, a) => s + a.amountIdr, 0);
  const totalOut = filtered.filter(a => ['OUTFLOW','FEE'].includes(a.type) && !isTransferOrExchange(a)).reduce((s, a) => s + a.amountIdr, 0);

  const getMonthName = (monthStr) => {
    const [y, m] = monthStr.split('-');
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return `${months[parseInt(m) - 1]} ${y}`;
  };

  const getAvatarColor = (type) => {
    if (['INFLOW','DIVIDEND','BUY'].includes(type)) return '#10b981';
    if (['OUTFLOW','FEE','SELL'].includes(type)) return '#ef4444';
    return '#06b6d4';
  };

  const uniqueCategories = useMemo(() => {
    return [...new Set(activities.map(a => a.category).filter(Boolean))].sort();
  }, [activities]);

  if (loading) return (
    <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>⏳</div>Loading activities...
    </div>
  );

  if (error) return (
    <div className="card" style={{ textAlign: 'center', padding: 50 }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>⚠️</div>
      <div style={{ color: 'var(--accent-red)', fontWeight: 600, marginBottom: 8 }}>{error}</div>
      <button onClick={() => { setError(null); setLoading(true); }} className="btn-indigo">Retry</button>
    </div>
  );

  return (
    <div>
      <datalist id="tx-categories">
        {uniqueCategories.map(c => <option key={c} value={c} />)}
      </datalist>
      {/* Tab Navigation */}
      <div style={{ display:'flex', gap:0, borderBottom:'1px solid var(--border-color)', marginBottom:16, overflowX:'auto' }}>
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            padding:'10px 16px', background:'none', border:'none', cursor:'pointer', fontSize:12, fontWeight:600,
            color: activeTab===tab.id ? '#6366f1' : 'var(--text-muted)',
            borderBottom: activeTab===tab.id ? '2px solid #6366f1' : '2px solid transparent',
            whiteSpace:'nowrap', transition:'all 0.2s',
          }}>{tab.label}</button>
        ))}
      </div>

      {activeTab === 'transactions' && (
        <>
          {/* Summary cards */}
          <div className="kpi-row" style={{ marginBottom: 12 }}>
            <div className="kpi-card" style={{ borderLeftColor: '#6366f1' }}>
              <div className="kpi-label">Total</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>{filtered.length}</div>
              <div className="kpi-sub">{activities.length} in DB</div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: '#10b981' }}>
              <div className="kpi-label">Income</div>
              <div className="kpi-value" style={{ color: '#10b981', fontSize: 16 }}><Money value={totalIn} /></div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: '#ef4444' }}>
              <div className="kpi-label">Expense</div>
              <div className="kpi-value" style={{ color: '#ef4444', fontSize: 16 }}><Money value={totalOut} /></div>
            </div>
            <div className="kpi-card" style={{ borderLeftColor: totalIn - totalOut >= 0 ? '#10b981' : '#ef4444' }}>
              <div className="kpi-label">Net</div>
              <div className="kpi-value" style={{ color: totalIn - totalOut >= 0 ? '#10b981' : '#ef4444', fontSize: 16 }}>
                <Money value={totalIn - totalOut} />
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="card" style={{ marginBottom: 12, padding: 12 }}>
            <DateFilter
              period={filterPeriod}
              onChange={({ period, startDate, endDate }) => {
                setFilterPeriod(period);
                setFilterDates({ startDate, endDate });
                setPage(0);
              }}
            />
            <input value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setPage(0); }}
              placeholder="🔍 Search transactions..."
              style={{ width: '100%', padding: '8px 12px', marginBottom: 10 }} />
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button onClick={() => { setFilterType('ALL'); setPage(0); }}
                style={chipStyle(filterType === 'ALL', '#6366f1')}>All ({activities.length})</button>
              {ACTIVITY_TYPES.map(t => {
                const count = activities.filter(a => a.type === t.id).length;
                return count > 0 ? (
                  <button key={t.id} onClick={() => { setFilterType(t.id); setPage(0); }}
                    style={chipStyle(filterType === t.id, t.color)}>
                    {t.label} ({count})
                  </button>
                ) : null;
              })}
            </div>
          </div>

          {/* Transaction list grouped by month */}
          {pagedMonths.map(month => (
            <div key={month} style={{ marginBottom: 16 }}>
              <div style={{
                fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)',
                padding: '8px 0', borderBottom: '1px solid var(--border-color)',
                marginBottom: 4,
              }}>
                {getMonthName(month)}
              </div>
              {groupedByMonth[month].map((a) => {
                const tc = typeConfig(a.type);
                const isIncome = ['INFLOW','DIVIDEND','BUY'].includes(a.type);
                const isEditingRow = editingTransactionId === a.id;
                return isEditingRow ? (
                  <div key={a.id} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--border-color)', borderRadius: 6, background: 'var(--bg-elevated)' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
                      <input value={transactionDraft.description || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, description: e.target.value }))}
                        placeholder="Description" style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                      <input list="tx-categories" value={transactionDraft.category || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, category: e.target.value }))}
                        placeholder="Category" style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                      <input type="date" value={transactionDraft.dateStr || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, dateStr: e.target.value }))}
                        style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
                      <input value={transactionDraft.subcategory || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, subcategory: e.target.value }))}
                        placeholder="Sub Category (optional)" style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                      <input value={transactionDraft.notes || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, notes: e.target.value }))}
                        placeholder="Notes (optional)" style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
                      <input type="number" step="any" value={transactionDraft.amount || ''} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, amount: e.target.value }))}
                        placeholder="Amount" style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }} />
                      <select value={transactionDraft.currency || 'IDR'} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, currency: e.target.value }))}
                        style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }}>
                        {['IDR', 'USD', 'SGD', 'NTD', 'HKD'].map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <select value={transactionDraft.type || a.type} onChange={(e) => setTransactionDraft((prev) => ({ ...prev, type: e.target.value }))}
                        style={{ width: '100%', padding: '10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12 }}>
                        {['INFLOW', 'OUTFLOW', 'TRANSFER', 'BUY', 'SELL', 'DIVIDEND', 'FEE'].map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                    </div>
                    {transactionError && <div style={{ fontSize: 11, color: '#ef4444' }}>{transactionError}</div>}
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button onClick={saveTransactionEdit} disabled={transactionSaving} style={{ padding: '10px 16px', borderRadius: 8, background: '#10b981', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>{transactionSaving ? 'Saving...' : 'Save'}</button>
                      <button onClick={cancelTransactionEdit} disabled={transactionSaving} style={{ padding: '10px 16px', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: 'pointer', fontSize: 12 }}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div key={a.id} style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '10px 4px',
                      borderBottom: expandedTxId === a.id ? 'none' : '1px solid var(--border-color)',
                      transition: 'background 0.15s',
                      borderRadius: expandedTxId === a.id ? '6px 6px 0 0' : 6,
                      background: expandedTxId === a.id ? 'var(--bg-elevated)' : 'transparent',
                      cursor: 'pointer'
                    }}
                      onMouseEnter={e => { if (expandedTxId !== a.id) e.currentTarget.style.background = 'var(--bg-elevated)'}}
                      onMouseLeave={e => { if (expandedTxId !== a.id) e.currentTarget.style.background = 'transparent'}}
                      onClick={() => setExpandedTxId(expandedTxId === a.id ? null : a.id)}
                    >
                      {/* Colored avatar */}
                      <div style={{
                        width: 36, height: 36, borderRadius: '50%',
                        background: `${getAvatarColor(a.type)}20`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 14, flexShrink: 0,
                        border: `2px solid ${getAvatarColor(a.type)}40`,
                      }}>
                        {a.type === 'INFLOW' ? '⬇' : a.type === 'OUTFLOW' ? '⬆' : a.type === 'BUY' ? '📈' : a.type === 'SELL' ? '📉' : a.type === 'DIVIDEND' ? '💰' : '🔄'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {a.description}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                          {a.category && <span>{a.category}</span>}
                          <span style={{ marginLeft: 6, color: 'var(--text-muted)', fontFamily: 'Inter, monospace', fontSize: '9px' }}>
                            {getFormattedDateTime(a.createdAt)}
                          </span>
                        </div>
                      </div>
                      <div style={{
                        fontSize: 13, fontWeight: 700, fontFamily: 'Inter, sans-serif',
                        fontVariantNumeric: 'tabular-nums',
                        color: isIncome ? '#10b981' : '#ef4444',
                        whiteSpace: 'nowrap', textAlign: 'right',
                        marginRight: 8
                      }}>
                        {isIncome ? '+' : '-'}
                        <PrivacyText value={formatAmount(a.amount, a.currency)} />
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); startTransactionEdit(a); }} style={{ padding: '7px 12px', borderRadius: 8, background: '#6366f1', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 12 }}>Edit</button>
                    </div>
                    {/* Expanded details */}
                    {expandedTxId === a.id && (
                      <div style={{
                        padding: '0 16px 16px 16px',
                        background: 'var(--bg-elevated)',
                        borderRadius: '0 0 6px 6px',
                        borderBottom: '1px solid var(--border-color)',
                        display: 'grid',
                        gap: 12,
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))'
                      }}>
                        {a.category && <div><div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Category</div><div style={{ fontSize: 12, color: 'var(--text-primary)' }}>{a.category}</div></div>}
                        {a.subcategory && <div><div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Sub Category</div><div style={{ fontSize: 12, color: 'var(--text-primary)' }}>{a.subcategory}</div></div>}
                        {a.description && <div><div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Description</div><div style={{ fontSize: 12, color: 'var(--text-primary)' }}>{a.description}</div></div>}
                        {a.notes && <div><div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Notes</div><div style={{ fontSize: 12, color: 'var(--text-primary)' }}>{a.notes}</div></div>}
                        {a.transfer_id && <div><div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Transfer ID</div><div style={{ fontSize: 12, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{a.transfer_id}</div></div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid var(--border-color)' }}>
              <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'Inter, sans-serif' }}>
                Page {page + 1} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} style={pageBtnStyle}>← Prev</button>
                <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} style={pageBtnStyle}>Next →</button>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'holdings'  && <HoldingsTab />}
      {activeTab === 'accounts'  && <AccountsTab />}
      {activeTab === 'recurring' && <RecurringTab />}
      {activeTab === 'tags'      && <TagsTab allActivities={activities} />}
      {activeTab === 'hidden'    && <HiddenTab allActivities={activities} />}
    </div>
  );
}

const chipStyle = (active, color) => ({
  padding: '4px 10px', borderRadius: 6, fontSize: 9, fontWeight: 700,
  background: active ? `${color}20` : 'var(--bg-primary)',
  color: active ? color : 'var(--text-muted)',
  border: `1px solid ${active ? color + '40' : 'var(--border-color)'}`,
  cursor: 'pointer', fontFamily: 'Inter, sans-serif', transition: 'all 0.15s',
});
const pageBtnStyle = {
  padding: '5px 12px', borderRadius: 6, fontSize: 11,
  background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
  border: '1px solid var(--border-color)', cursor: 'pointer',
};
