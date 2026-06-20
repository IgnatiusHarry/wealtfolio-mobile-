// My Portfolios — bucket summary table (Phase 2)
import { useState, useEffect, useCallback } from 'react';
import { Briefcase, RefreshCw } from 'lucide-react';
import PrivacyText from './PrivacyText';

function fmtIdr(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const v = Number(n);
  const sign = v < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(Math.round(v)).toLocaleString('id-ID')}`;
}

function fmtPct(n) {
  try {
    if (n == null || Number.isNaN(Number(n))) return '—';
    const v = Number(n);
    if (!Number.isFinite(v)) return '—';
    const sign = v > 0 ? '+' : '';
    return `${sign}${v.toFixed(2)}%`;
  } catch {
    return '—';
  }
}

function safeText(v) {
  if (v == null) return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return '—';
}

/** Normalize API row so we never render objects / unsafe keys */
function normalizePortfolioRows(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((p, i) => {
    if (!p || typeof p !== 'object') {
      return {
        id: `bad-${i}`,
        name: 'Invalid row',
        symbolCount: 0,
        costBasisIdr: 0,
        marketValueIdr: 0,
        unrealizedIdr: 0,
        unrealizedPct: 0,
        is_included_in_total: true,
        _synthetic: true,
      };
    }
    const id = p.id != null ? String(p.id) : `row-${i}`;
    return {
      ...p,
      id,
      name: typeof p.name === 'string' ? p.name : safeText(p.name),
      symbolCount: Number(p.symbolCount) || 0,
      costBasisIdr: Number(p.costBasisIdr) || 0,
      marketValueIdr: Number(p.marketValueIdr) || 0,
      unrealizedIdr: Number(p.unrealizedIdr) || 0,
      unrealizedPct: Number.isFinite(Number(p.unrealizedPct)) ? Number(p.unrealizedPct) : 0,
      is_included_in_total: p.is_included_in_total !== false,
    };
  });
}

function normalizeTotals(t) {
  if (!t || typeof t !== 'object') return null;
  return {
    costBasisIdr: Number(t.costBasisIdr) || 0,
    marketValueIdr: Number(t.marketValueIdr) || 0,
    unrealizedIdr: Number(t.unrealizedIdr) || 0,
    unrealizedPct: Number.isFinite(Number(t.unrealizedPct)) ? Number(t.unrealizedPct) : 0,
    realizedProceedsIdr: Number(t.realizedProceedsIdr) || 0,
  };
}

export default function MyPortfoliosPage() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    setLoading(true);
    try {
      const r = await fetch('/api/portfolios', { credentials: 'include' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || r.statusText);
      setRows(normalizePortfolioRows(j.portfolios));
      setTotals(normalizeTotals(j.totals));
      setMigrationPending(!!j.migrationPending);
      if (j.migrationPending) setErr('');
    } catch (e) {
      setErr(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addPortfolio(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const r = await fetch('/api/portfolios', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), currency_code: 'IDR' }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Save failed');
      setName('');
      await load();
    } catch (e) {
      setErr(e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading portfolios…
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Briefcase size={22} strokeWidth={2} /> My Portfolios
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '6px 0 0' }}>
            {`Group positions by account or strategy. Totals respect "include in net worth" per bucket.`}
          </p>
        </div>
        <button
          type="button"
          className="btn-indigo"
          onClick={load}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {migrationPending && (
        <div className="card" style={{ padding: 16, marginBottom: 16, borderColor: 'var(--accent-amber)', background: 'var(--bg-elevated)', fontSize: 13, lineHeight: 1.5 }}>
          <strong style={{ color: 'var(--accent-amber)' }}>The `portfolios` table is not in the database yet.</strong>
          <br />
          Open <strong>Supabase → SQL Editor</strong>, paste the contents of{' '}
          <code style={{ fontSize: 11 }}>supabase/migrations/20260415_phase2_portfolios.sql</code> from this repo, run it, then click <strong>Refresh</strong> on this page.
        </div>
      )}

      {err && (
        <div style={{ color: 'var(--accent-red)', marginBottom: 12, fontSize: 13 }}>{err}</div>
      )}

      <form onSubmit={addPortfolio} className="card" style={{ padding: 14, marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 200px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>New portfolio name</div>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Fidelity taxable"
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--border-color)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: 13,
            }}
          />
        </div>
        <button type="submit" className="btn-indigo" disabled={saving || !name.trim()}>
          {saving ? 'Saving…' : 'Add portfolio'}
        </button>
      </form>

      {totals && (
        <div className="kpi-row" style={{ marginBottom: 20 }}>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Included market value</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}><PrivacyText>{fmtIdr(totals.marketValueIdr)}</PrivacyText></div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Unrealized P&amp;L</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: totals.unrealizedIdr >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>
              <PrivacyText>{`${fmtIdr(totals.unrealizedIdr)} (${fmtPct(totals.unrealizedPct)})`}</PrivacyText>
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sell proceeds (est.)</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}><PrivacyText>{fmtIdr(totals.realizedProceedsIdr)}</PrivacyText></div>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '12px 14px' }}>Name</th>
                <th style={{ padding: '12px 8px' }}>Symbols</th>
                <th style={{ padding: '12px 8px' }}>Cost basis</th>
                <th style={{ padding: '12px 8px' }}>Market value</th>
                <th style={{ padding: '12px 8px' }}>Unrealized</th>
                <th style={{ padding: '12px 14px' }}>In total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 24, color: 'var(--text-muted)', textAlign: 'center' }}>
                    No portfolio buckets yet. Add one above — positions stay linked after migration.
                  </td>
                </tr>
              )}
              {rows.map((p, i) => (
                <tr
                  key={p.id != null ? String(p.id) : `pf-${i}`}
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    background: i % 2 === 0 ? 'transparent' : 'var(--bg-elevated)',
                  }}
                >
                  <td style={{ padding: '12px 14px', fontWeight: 600 }}>
                    <span style={{ marginRight: 8 }}>💼</span>
                    {p.name}
                    {p._synthetic && (
                      <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 8 }}>(auto)</span>
                    )}
                  </td>
                  <td style={{ padding: '12px 8px' }}>{p.symbolCount ?? '—'}</td>
                  <td style={{ padding: '12px 8px' }}><PrivacyText>{fmtIdr(p.costBasisIdr)}</PrivacyText></td>
                  <td style={{ padding: '12px 8px' }}><PrivacyText>{fmtIdr(p.marketValueIdr)}</PrivacyText></td>
                  <td style={{ padding: '12px 8px', color: p.unrealizedIdr >= 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                    <PrivacyText>{`${fmtIdr(p.unrealizedIdr)} (${fmtPct(p.unrealizedPct)})`}</PrivacyText>
                  </td>
                  <td style={{ padding: '12px 14px' }}>{p.is_included_in_total ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
