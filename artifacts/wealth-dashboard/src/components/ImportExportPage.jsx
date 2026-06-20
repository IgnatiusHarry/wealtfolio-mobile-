// components/ImportExportPage.js — CSV import/export with live data
import { useState, useEffect } from 'react';

const TABS = [
  { id: 'import', label: 'Import', desc: 'Import CSV records into your database' },
  { id: 'export', label: 'Export', desc: 'Download your data as CSV' },
];

const selectStyle = {
  width: '100%',
  padding: '9px 10px',
  borderRadius: 8,
  border: '1px solid var(--border-color)',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  fontSize: 12,
};

export default function ImportExportPage() {
  const [tab, setTab] = useState('export');
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [toast, setToast] = useState(null);
  const [exportType, setExportType] = useState('transactions');
  const [importType, setImportType] = useState('transactions');
  const [dataStats, setDataStats] = useState({ transactions: 0, portfolio: 0, accounts: 0 });

  useEffect(() => {
    const loadStats = async () => {
      try {
        const [tRes, pRes, aRes] = await Promise.all([
          fetch('/api/data?table=transactions&limit=1'),
          fetch('/api/data?table=portfolio&limit=1'),
          fetch('/api/data?table=accounts&limit=1'),
        ]);

        const tData = tRes.ok ? await tRes.json() : {};
        const pData = pRes.ok ? await pRes.json() : {};
        const aData = aRes.ok ? await aRes.json() : {};

        setDataStats({
          transactions: tData.count || tData.data?.length || 0,
          portfolio: pData.count || pData.data?.length || 0,
          accounts: aData.count || aData.data?.length || 0,
        });
      } catch {
        setDataStats({ transactions: 0, portfolio: 0, accounts: 0 });
      }
    };

    loadStats();
  }, []);

  const parseCSV = (text) => {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));
    return lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => v.trim().replace(/"/g, ''));
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = vals[i] || '';
      });
      return obj;
    });
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0] || e.dataTransfer?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = parseCSV(ev.target.result);
        setPreview({ filename: file.name, count: data.length, headers: Object.keys(data[0] || {}), data });
        setToast({ type: 'success', msg: `Parsed ${data.length} rows from ${file.name}.` });
        setTimeout(() => setToast(null), 2600);
      } catch (err) {
        setToast({ type: 'error', msg: `CSV parsing failed: ${err.message}` });
        setTimeout(() => setToast(null), 3200);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!preview?.data?.length) return;

    setImporting(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_import', type: importType, data: preview.data }),
      });

      const result = await res.json();
      if (res.ok || result.success) {
        setToast({ type: 'success', msg: `Imported ${result.count || preview.count} records. Errors: ${result.errors || 0}.` });
        setPreview(null);
        const input = document.getElementById('csv-input');
        if (input) input.value = '';
      } else {
        setToast({ type: 'error', msg: result.error || 'Import failed.' });
      }
    } catch (err) {
      setToast({ type: 'error', msg: err.message });
    } finally {
      setImporting(false);
      setTimeout(() => setToast(null), 3800);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch(`/api/data?table=${exportType}&limit=5000`);
      const data = await res.json();
      const rows = data.data || [];

      if (rows.length === 0) {
        setToast({ type: 'error', msg: 'No data available to export.' });
        setTimeout(() => setToast(null), 2600);
        return;
      }

      const headers = Object.keys(rows[0]);
      const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => `"${r[h] ?? ''}"`).join(','))].join('\n');

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exportType}_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      setToast({ type: 'success', msg: `Exported ${rows.length} ${exportType} rows.` });
    } catch (err) {
      setToast({ type: 'error', msg: err.message });
    } finally {
      setExporting(false);
      setTimeout(() => setToast(null), 2800);
    }
  };

  const downloadTemplate = () => {
    const templates = {
      transactions: 'date,type,category,description,amount,currency,account\n2026-03-01,income,Salary,Monthly salary,40000000,IDR,BCA\n2026-03-02,expense,Food,Lunch,50000,IDR,BCA',
      portfolio: 'symbol,quantity,avg_price,currency,broker\nBBCA.JK,100,8500,IDR,Ajaib\nXLE,50,85,USD,IBKR',
      accounts: 'name,type,currency,balance\nBCA,checking,IDR,5000000\nIBKR,brokerage,USD,10000',
    };

    const csv = templates[importType] || templates.transactions;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${importType}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="kpi-row mb-3">
        <div className="kpi-card">
          <div className="kpi-label">Transactions</div>
          <div className="kpi-value">{dataStats.transactions}</div>
          <div className="kpi-sub">Rows in database</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Portfolio</div>
          <div className="kpi-value">{dataStats.portfolio}</div>
          <div className="kpi-sub">Current positions</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Accounts</div>
          <div className="kpi-value">{dataStats.accounts}</div>
          <div className="kpi-sub">Connected accounts</div>
        </div>
      </div>

      <div className="tab-group mb-3" style={{ overflowX: 'auto' }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`tab-btn ${tab === t.id ? 'active' : ''}`} style={{ whiteSpace: 'nowrap' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'export' ? (
        <div className="card">
          <div className="section-title">Export Data</div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Download your records as CSV for backup or analysis.
          </p>

          <div style={{ marginBottom: 14 }}>
            <label className="kpi-label" style={{ display: 'block', marginBottom: 4 }}>Table</label>
            <select value={exportType} onChange={(e) => setExportType(e.target.value)} style={selectStyle}>
              <option value="transactions">Transactions ({dataStats.transactions})</option>
              <option value="portfolio">Portfolio ({dataStats.portfolio})</option>
              <option value="accounts">Accounts ({dataStats.accounts})</option>
              <option value="investment_assets">Investment Assets</option>
              <option value="fx_rates">FX Rates</option>
            </select>
          </div>

          <button onClick={handleExport} disabled={exporting} style={primaryBtnStyle}>
            {exporting ? 'Exporting...' : `Export ${exportType}.csv`}
          </button>
        </div>
      ) : null}

      {tab === 'import' ? (
        <div className="card">
          <div className="section-title">Import Data</div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
            Upload a CSV file to import transactions, holdings, or accounts.
          </p>

          <div style={{ marginBottom: 14 }}>
            <label className="kpi-label" style={{ display: 'block', marginBottom: 4 }}>Import Type</label>
            <select value={importType} onChange={(e) => setImportType(e.target.value)} style={selectStyle}>
              <option value="transactions">Transactions</option>
              <option value="portfolio">Portfolio Holdings</option>
              <option value="accounts">Accounts</option>
            </select>
          </div>

          <div
            style={{
              border: '2px dashed var(--border-color)',
              borderRadius: 10,
              padding: 30,
              textAlign: 'center',
              marginBottom: 12,
              cursor: 'pointer',
              transition: 'border-color 0.2s',
            }}
            onClick={() => document.getElementById('csv-input').click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.style.borderColor = 'var(--accent-indigo)';
            }}
            onDragLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border-color)';
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e);
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Drop CSV file here or click to upload</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Supported format: .csv</div>
            <input id="csv-input" type="file" accept=".csv" onChange={handleFile} style={{ display: 'none' }} />
          </div>

          <button
            onClick={downloadTemplate}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              background: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-color)',
              cursor: 'pointer',
              marginBottom: 14,
            }}
          >
            Download Template
          </button>

          {preview ? (
            <div style={{ marginTop: 10 }}>
              <div className="section-title">Preview: {preview.filename} ({preview.count} rows)</div>

              <div style={{ overflowX: 'auto', marginBottom: 14, maxHeight: 360, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>{preview.headers.map((h) => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {preview.data.map((row, i) => (
                      <tr key={i}>{preview.headers.map((h) => <td key={h}>{row[h]}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
                <button onClick={handleImport} disabled={importing} style={primaryBtnStyle}>
                  {importing ? 'Importing...' : `Import ${preview.count} rows`}
                </button>
                <button
                  onClick={() => {
                    setPreview(null);
                    const input = document.getElementById('csv-input');
                    if (input) input.value = '';
                  }}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-muted)',
                    border: '1px solid var(--border-color)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {toast ? (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 1000,
            padding: '10px 16px',
            borderRadius: 8,
            background: toast.type === 'success' ? 'var(--accent-green-soft)' : 'var(--accent-red-soft)',
            color: toast.type === 'success' ? '#10b981' : '#ef4444',
            fontSize: 12,
            fontWeight: 600,
            boxShadow: 'var(--shadow-elevated)',
            maxWidth: '90vw',
          }}
        >
          {toast.msg}
        </div>
      ) : null}
    </div>
  );
}

const primaryBtnStyle = {
  padding: '10px 20px',
  borderRadius: 8,
  fontWeight: 700,
  fontSize: 13,
  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
  color: '#fff',
  border: 'none',
  cursor: 'pointer',
  width: '100%',
};
