// components/SqlEditor.js
import { useState } from 'react';

const SAMPLE_QUERIES = [
  { label: 'All Accounts', query: 'SELECT * FROM accounts ORDER BY balance DESC', desc: 'List all accounts' },
  { label: 'Portfolio Holdings', query: 'SELECT * FROM portfolio ORDER BY total_invested_idr DESC', desc: 'Current holdings' },
  { label: 'Latest Transactions', query: 'SELECT * FROM transactions ORDER BY date DESC LIMIT 50', desc: 'Recent activity' },
  { label: 'FX Rates', query: 'SELECT * FROM fx_rates', desc: 'Current exchange rates' },
  { label: 'Investment Assets', query: 'SELECT * FROM investment_assets', desc: 'Assets master data' },
  { label: 'Expense Snapshot', query: "SELECT * FROM transactions WHERE type = 'outflow' ORDER BY amount_idr DESC LIMIT 20", desc: 'Top expenses' },
  { label: 'Transaction Count', query: 'SELECT COUNT(*) FROM transactions', desc: 'Row count' },
];

const TABLES = ['accounts', 'transactions', 'portfolio', 'investment_assets', 'investment_transactions', 'fx_rates', 'fx_history'];

export default function SqlEditor() {
  const [query, setQuery] = useState(SAMPLE_QUERIES[0].query);
  const [results, setResults] = useState(null);
  const [columns, setColumns] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [rowCount, setRowCount] = useState(0);
  const [executionTime, setExecutionTime] = useState(null);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showTables, setShowTables] = useState(false);

  const runQuery = async () => {
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setResults(null);
    const startTime = Date.now();

    try {
      const res = await fetch('/api/sql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      setExecutionTime(Date.now() - startTime);

      if (!res.ok) {
        setError(data.error || 'Unknown error');
      } else {
        setResults(data.rows || []);
        setColumns(data.columns || []);
        setRowCount(data.rows?.length || 0);
        setHistory((prev) => {
          const entry = { query, time: new Date(), rows: data.rows?.length || 0, ms: Date.now() - startTime };
          return [entry, ...prev.filter((h) => h.query !== query)].slice(0, 20);
        });
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const showTableSchema = (table) => {
    setQuery(`SELECT * FROM ${table} LIMIT 5`);
    setShowTables(false);
  };

  const exportCSV = () => {
    if (!results || !columns.length) return;
    const csv = [
      columns.join(','),
      ...results.map((r) => columns.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-3" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <div className="section-title" style={{ marginBottom: 0 }}>SQL Editor</div>
          <div className="kpi-sub" style={{ marginTop: 2 }}>Read-only query runner for Supabase</div>
        </div>
        <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
          <button
            onClick={() => setShowTables(!showTables)}
            className={`tab-btn ${showTables ? 'active' : ''}`}
            style={{ padding: '5px 10px' }}
          >
            Tables
          </button>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`tab-btn ${showHistory ? 'active' : ''}`}
            style={{ padding: '5px 10px' }}
          >
            History ({history.length})
          </button>
        </div>
      </div>

      <div className="tab-group mb-3" style={{ overflowX: 'auto' }}>
        {SAMPLE_QUERIES.map((q, i) => (
          <button key={i} className="tab-btn" onClick={() => setQuery(q.query)} style={{ whiteSpace: 'nowrap' }} title={q.desc}>
            {q.label}
          </button>
        ))}
      </div>

      {showTables ? (
        <div className="mb-3" style={{ padding: 12, background: 'var(--bg-primary)', borderRadius: 10, border: '1px solid var(--border-color)' }}>
          <div className="kpi-label" style={{ marginBottom: 8 }}>Supabase Tables</div>
          <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
            {TABLES.map((t) => (
              <button
                key={t}
                onClick={() => showTableSchema(t)}
                className="text-xs font-mono"
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {showHistory && history.length > 0 ? (
        <div className="mb-3" style={{ padding: 12, background: 'var(--bg-primary)', borderRadius: 10, border: '1px solid var(--border-color)', maxHeight: 220, overflowY: 'auto' }}>
          <div className="kpi-label" style={{ marginBottom: 8 }}>Query History</div>
          {history.map((h, i) => (
            <div
              key={i}
              onClick={() => {
                setQuery(h.query);
                setShowHistory(false);
              }}
              className="flex justify-between items-center text-xs font-mono"
              style={{ padding: '6px 10px', marginBottom: 4, borderRadius: 8, background: 'var(--bg-card)', cursor: 'pointer', gap: 8 }}
            >
              <span className="text-primary truncate" style={{ maxWidth: '70%' }}>{h.query}</span>
              <span className="text-muted" style={{ flexShrink: 0 }}>{h.rows} rows · {h.ms}ms</span>
            </div>
          ))}
        </div>
      ) : null}

      <textarea
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') runQuery();
        }}
        className="w-full text-md font-mono"
        style={{
          minHeight: 120,
          padding: 14,
          lineHeight: 1.5,
          background: 'var(--bg-primary)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-color)',
          borderRadius: 12,
          resize: 'vertical',
          outline: 'none',
        }}
        placeholder="SELECT * FROM accounts LIMIT 10; (Ctrl+Enter to execute)"
      />

      <div className="flex justify-between items-center text-xs text-muted" style={{ margin: '10px 0', flexWrap: 'wrap', gap: 8 }}>
        <span>
          {error ? 'Error' : results ? `${rowCount} rows · ${executionTime || 0}ms` : 'Ready · only SELECT and WITH are allowed'}
        </span>
        <span className="flex gap-2 items-center" style={{ flexWrap: 'wrap' }}>
          {results ? (
            <button
              onClick={exportCSV}
              className="text-secondary text-xs"
              style={{
                padding: '3px 8px',
                borderRadius: 6,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-color)',
                cursor: 'pointer',
              }}
            >
              Export CSV
            </button>
          ) : null}
          <span>Ctrl+Enter to execute</span>
        </span>
      </div>

      <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
        <button
          onClick={runQuery}
          disabled={loading}
          className="font-bold text-sm"
          style={{
            padding: '10px 20px',
            background: loading ? 'var(--text-muted)' : 'linear-gradient(135deg, #6366f1, #818cf8)',
            color: '#fff',
            border: 'none',
            borderRadius: 10,
            cursor: 'pointer',
          }}
        >
          {loading ? 'Running...' : 'Run Query'}
        </button>
        <button
          onClick={() => {
            setResults(null);
            setColumns([]);
            setError(null);
            setRowCount(0);
          }}
          className="text-sm text-muted"
          style={{
            padding: '10px 16px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-color)',
            borderRadius: 10,
            cursor: 'pointer',
          }}
        >
          Clear Results
        </button>
      </div>

      {error ? (
        <div
          className="text-sm font-mono mt-3"
          style={{
            padding: 14,
            background: 'rgba(239,68,68,0.06)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 10,
            color: 'var(--accent-red)',
            whiteSpace: 'pre-wrap',
          }}
        >
          {error}
        </div>
      ) : null}

      {results && results.length > 0 ? (
        <div className="mt-3" style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid var(--border-color)' }}>
          <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-elevated)' }}>
                <th className="text-xs font-bold text-muted text-center" style={{ padding: '10px 12px', borderRight: '1px solid var(--border-color)', width: 40 }}>#</th>
                {columns.map((c) => (
                  <th key={c} className="font-bold text-secondary text-left" style={{ padding: '10px 12px', borderRight: '1px solid var(--border-color)' }}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((row, i) => (
                <tr key={i} style={{ background: i % 2 === 0 ? 'transparent' : 'var(--bg-elevated)' }}>
                  <td className="text-xs text-muted text-center" style={{ padding: '6px 12px', borderRight: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>{i + 1}</td>
                  {columns.map((c) => (
                    <td key={c} className="font-mono text-xs truncate" style={{ padding: '6px 12px', borderBottom: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)', maxWidth: 250 }}>
                      {row[c] === null ? <span className="text-muted italic">NULL</span> : String(row[c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {results && results.length === 0 ? (
        <div className="text-sm text-muted text-center mt-3 p-4">Query completed successfully with no rows returned.</div>
      ) : null}
    </div>
  );
}
