// components/GoalsPage.js — Goal planning with AI analysis and progress tracking
import { useState, useEffect } from 'react';
import PrivacyText from './PrivacyText';
import { useSettings, formatMoney } from '../lib/settings';

const DEFAULT_GOALS = [
  { id: 1, title: 'Emergency Fund', category: 'safety', target_amount: 100000000, current_amount: 0, description: 'Build emergency buffer for living costs' },
  { id: 2, title: 'Portfolio Target', category: 'investment', target_amount: 500000000, current_amount: 0, description: 'Reach long-term portfolio objective' },
  { id: 3, title: 'Passive Income', category: 'income', target_amount: 120000000, current_amount: 0, description: 'Increase annual passive income stream' },
];

const CATEGORY_OPTIONS = ['safety', 'investment', 'income', 'wealth', 'expense', 'savings', 'other'];

function GoalForm({ goal, onSave, onCancel }) {
  const [form, setForm] = useState({
    title: goal?.title || '',
    category: goal?.category || 'other',
    target_amount: goal?.target_amount || '',
    current_amount: goal?.current_amount || '',
    description: goal?.description || '',
    target_date: goal?.target_date || '',
  });

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = () => {
    if (!form.title.trim()) return;
    onSave({
      ...goal,
      ...form,
      target_amount: parseFloat(String(form.target_amount).replace(/,/g, '')) || 0,
      current_amount: parseFloat(String(form.current_amount).replace(/,/g, '')) || 0,
    });
  };

  const inputStyle = {
    width: '100%',
    padding: '9px 10px',
    borderRadius: 8,
    fontSize: 12,
    background: 'var(--bg-primary)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
    outline: 'none',
    boxSizing: 'border-box',
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.55)',
      zIndex: 1000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
    }}>
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: 14,
        padding: 20,
        width: '100%',
        maxWidth: 460,
        border: '1px solid var(--border-color)',
        maxHeight: '90vh',
        overflowY: 'auto',
      }}>
        <div className="section-title" style={{ marginBottom: 12 }}>{goal?.id ? 'Edit Goal' : 'Create Goal'}</div>

        <div style={{ marginBottom: 10 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Title</div>
          <input style={inputStyle} placeholder="e.g. Emergency Fund" value={form.title} onChange={(e) => set('title', e.target.value)} />
        </div>

        <div style={{ marginBottom: 10 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Description</div>
          <textarea
            style={{ ...inputStyle, resize: 'vertical', minHeight: 64 }}
            placeholder="Goal details"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </div>

        <div style={{ marginBottom: 10 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Category</div>
          <select style={inputStyle} value={form.category} onChange={(e) => set('category', e.target.value)}>
            {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div style={{ marginBottom: 10 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Target Amount (IDR)</div>
          <input style={inputStyle} type="number" placeholder="100000000" value={form.target_amount} onChange={(e) => set('target_amount', e.target.value)} />
        </div>

        <div style={{ marginBottom: 10 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Current Amount (IDR)</div>
          <input style={inputStyle} type="number" placeholder="0" value={form.current_amount} onChange={(e) => set('current_amount', e.target.value)} />
        </div>

        <div style={{ marginBottom: 16 }}>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Target Date (optional)</div>
          <input style={inputStyle} type="date" value={form.target_date} onChange={(e) => set('target_date', e.target.value)} />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={onCancel} style={{
            flex: 1,
            minWidth: 110,
            padding: 10,
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 600,
            background: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border-color)',
            cursor: 'pointer',
          }}>Cancel</button>
          <button onClick={handleSave} disabled={!form.title.trim()} style={{
            flex: 2,
            minWidth: 160,
            padding: 10,
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            background: form.title.trim() ? 'var(--accent-indigo)' : 'var(--bg-elevated)',
            color: '#fff',
            border: 'none',
            cursor: form.title.trim() ? 'pointer' : 'not-allowed',
          }}>
            Save Goal
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GoalsPage() {
  const { currency } = useSettings();
  const [goals, setGoals] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [fxRates, setFxRates] = useState({ IDR: 1 });
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const fmt = (idr) => formatMoney(idr, currency, fxRates);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      const [pRes, tRes, aRes] = await Promise.all([
        fetch('/api/prices'),
        fetch('/api/data?table=transactions&select=date,type,category,amount_idr&limit=1500&order=date&asc=false'),
        fetch('/api/data?table=accounts&limit=100'),
      ]);

      const txData = tRes.ok ? (await tRes.json()).data || [] : [];
      const accData = aRes.ok ? (await aRes.json()).data || [] : [];
      setTransactions(txData);
      setAccounts(accData);

      if (pRes.ok) {
        const priceData = await pRes.json();
        setPortfolio(priceData.portfolio || []);
        if (priceData.fxRates) setFxRates({ IDR: 1, ...priceData.fxRates });
      }

      const local = localStorage.getItem('harry_goals');
      setGoals(local ? JSON.parse(local) : DEFAULT_GOALS);
    } catch (e) {
      console.error('GoalsPage load error:', e);
      const local = localStorage.getItem('harry_goals');
      setGoals(local ? JSON.parse(local) : DEFAULT_GOALS);
    } finally {
      setLoading(false);
    }
  };

  const totalPortfolio = portfolio.reduce((s, p) => s + (p.current_value_idr || p.total_invested_idr || 0), 0);
  const totalCash = accounts
    .filter((a) => (a.type || '').toLowerCase() !== 'investment')
    .reduce((s, a) => s + (a.balance || 0) * (fxRates[a.currency || 'IDR'] || 1), 0);
  const netWorth = totalPortfolio + totalCash;

  const totalInflow = transactions
    .filter((t) => (t.type || '').toLowerCase() === 'inflow')
    .reduce((s, t) => s + (t.amount_idr || 0), 0);
  const totalOutflow = transactions
    .filter((t) => (t.type || '').toLowerCase() === 'outflow')
    .reduce((s, t) => s + (t.amount_idr || 0), 0);
  const dividendIncome = transactions
    .filter((t) => (t.type || '').toLowerCase() === 'inflow' && (t.category || '').toUpperCase().includes('DIVIDEND'))
    .reduce((s, t) => s + (t.amount_idr || 0), 0);

  const enrichedGoals = goals.map((g) => {
    const cat = (g.category || '').toLowerCase();
    let autoProgress = 0;

    if (cat === 'investment' || cat === 'portfolio') autoProgress = totalPortfolio;
    else if (cat === 'safety' || cat === 'emergency') autoProgress = totalCash;
    else if (cat === 'income') autoProgress = dividendIncome || totalInflow;
    else if (cat === 'wealth' || cat === 'networth') autoProgress = netWorth;
    else if (cat === 'savings') autoProgress = totalCash;

    const current = (g.current_amount > 0) ? g.current_amount : autoProgress;
    const pct = g.target_amount > 0 ? Math.min((current / g.target_amount) * 100, 100) : 0;

    const statusKey = pct >= 100
      ? 'completed'
      : pct >= 75
        ? 'almost'
        : pct >= 40
          ? 'on-track'
          : 'behind';

    const activeMonths = Math.max(1, new Set(transactions.map((t) => t.date?.substring(0, 7)).filter(Boolean)).size);
    const monthlySavings = (totalInflow - totalOutflow) / activeMonths;
    const remaining = g.target_amount - current;
    const monthsLeft = monthlySavings > 0 && remaining > 0 ? Math.ceil(remaining / monthlySavings) : null;

    return { ...g, current_amount: current, pct, statusKey, monthsLeft };
  });

  const persistGoals = (updated) => {
    setGoals(updated);
    localStorage.setItem('harry_goals', JSON.stringify(updated));
  };

  const handleSaveGoal = (formData) => {
    let updated;
    if (formData.id && goals.find((g) => g.id === formData.id)) {
      updated = goals.map((g) => (g.id === formData.id ? formData : g));
    } else {
      updated = [...goals, { ...formData, id: Date.now() }];
    }

    persistGoals(updated);
    setShowForm(false);
    setEditingGoal(null);
  };

  const handleDelete = (id) => {
    if (!confirm('Delete this goal?')) return;
    persistGoals(goals.filter((g) => g.id !== id));
  };

  const goalsContext = `Goals and financial data:\n${enrichedGoals.map((g) => `- ${g.title}: ${g.pct.toFixed(1)}% (${fmt(g.current_amount)} / ${fmt(g.target_amount)}) status=${g.statusKey}${g.monthsLeft ? ` eta=${g.monthsLeft} months` : ''}`).join('\n')}\nPortfolio=${fmt(totalPortfolio)} Cash=${fmt(totalCash)} NetWorth=${fmt(netWorth)}\nInflow=${fmt(totalInflow)} Outflow=${fmt(totalOutflow)}`;

  const sendMessage = async (userText) => {
    if (!userText.trim() || aiLoading) return;

    const userMsg = { role: 'user', content: userText.trim() };
    const newMessages = [...aiMessages, userMsg];
    setAiMessages(newMessages);
    setAiInput('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          goals: enrichedGoals.map((g) => ({
            title: g.title,
            pct: g.pct,
            statusKey: g.statusKey,
            monthsLeft: g.monthsLeft,
            description: g.description,
            category: g.category,
            target_amount: g.target_amount,
            current_amount: g.current_amount,
          })),
        }),
      });

      const data = await res.json();
      const reply = data.content || data.choices?.[0]?.message?.content || data.error || 'No response.';
      setAiMessages([...newMessages, { role: 'assistant', content: reply }]);
    } catch (err) {
      setAiMessages([...newMessages, { role: 'assistant', content: `AI unavailable: ${err.message}` }]);
    } finally {
      setAiLoading(false);
    }
  };

  const analyzeGoals = () => {
    const prompt = `Analyze these goals:\n${goalsContext}\n\nProvide:\n1) Which goals are on track vs behind\n2) Priority order\n3) Realistic ETA\n4) One action item per goal`;
    sendMessage(prompt);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(aiInput);
    }
  };

  const STATUS_COLORS = {
    completed: '#10b981',
    almost: '#6366f1',
    'on-track': '#f59e0b',
    behind: '#ef4444',
  };

  const STATUS_LABELS = {
    completed: 'Completed',
    almost: 'Almost',
    'on-track': 'On Track',
    behind: 'Behind',
  };

  if (loading) {
    return <div className="card" style={{ textAlign: 'center', padding: 50, color: 'var(--text-muted)' }}>Loading goals...</div>;
  }

  return (
    <div>
      {showForm ? (
        <GoalForm
          goal={editingGoal}
          onSave={handleSaveGoal}
          onCancel={() => {
            setShowForm(false);
            setEditingGoal(null);
          }}
        />
      ) : null}

      <div className="kpi-row mb-3">
        <div className="kpi-card">
          <div className="kpi-label">Active Goals</div>
          <div className="kpi-value">{enrichedGoals.filter((g) => g.statusKey !== 'completed').length}</div>
          <div className="kpi-sub">{enrichedGoals.filter((g) => g.statusKey === 'completed').length} completed</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Average Progress</div>
          <div className="kpi-value text-accent">{enrichedGoals.length > 0 ? (enrichedGoals.reduce((s, g) => s + g.pct, 0) / enrichedGoals.length).toFixed(0) : 0}%</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Target</div>
          <div className="kpi-value" style={{ fontSize: 15 }}><PrivacyText value={fmt(enrichedGoals.reduce((s, g) => s + (g.target_amount || 0), 0))} /></div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Current Achieved</div>
          <div className="kpi-value text-success" style={{ fontSize: 15 }}><PrivacyText value={fmt(enrichedGoals.reduce((s, g) => s + (g.current_amount || 0), 0))} /></div>
        </div>
      </div>

      <div className="card mb-3" style={{ border: '1px solid rgba(99,102,241,0.25)' }}>
        <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          <div className="section-title" style={{ margin: 0 }}>AI Goal Analysis</div>
          <button
            onClick={analyzeGoals}
            disabled={aiLoading}
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              background: aiLoading ? 'var(--bg-elevated)' : 'linear-gradient(135deg,#6366f1,#818cf8)',
              color: '#fff',
              border: 'none',
              cursor: aiLoading ? 'not-allowed' : 'pointer',
            }}
          >
            {aiLoading ? 'Analyzing...' : 'Analyze Goals'}
          </button>
        </div>

        <div style={{ minHeight: aiMessages.length > 0 ? 180 : 0, maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: aiMessages.length > 0 ? 10 : 0 }}>
          {aiMessages.length === 0 ? (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '14px 0' }}>
              Click Analyze Goals or ask a custom question below.
            </div>
          ) : aiMessages.map((m, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
              <div style={{
                maxWidth: '86%',
                padding: '8px 12px',
                borderRadius: m.role === 'user' ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                background: m.role === 'user' ? 'linear-gradient(135deg,#6366f1,#818cf8)' : 'var(--bg-elevated)',
                color: m.role === 'user' ? '#fff' : 'var(--text-secondary)',
                fontSize: 12,
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                border: m.role === 'assistant' ? '1px solid var(--border-color)' : 'none',
              }}>
                {m.content}
              </div>
            </div>
          ))}

          {aiLoading ? (
            <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
              <div style={{ padding: '8px 14px', borderRadius: '12px 12px 12px 2px', background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', fontSize: 12, color: 'var(--text-muted)' }}>
                Generating insights...
              </div>
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your goals..."
            disabled={aiLoading}
            style={{
              flex: 1,
              minWidth: 180,
              padding: '9px 12px',
              borderRadius: 8,
              fontSize: 12,
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          />
          <button
            onClick={() => sendMessage(aiInput)}
            disabled={aiLoading || !aiInput.trim()}
            style={{
              padding: '9px 14px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              background: (aiLoading || !aiInput.trim()) ? 'var(--bg-elevated)' : 'linear-gradient(135deg,#6366f1,#818cf8)',
              color: '#fff',
              border: 'none',
              cursor: (aiLoading || !aiInput.trim()) ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Send
          </button>
        </div>

        {aiMessages.length > 0 ? (
          <div style={{ textAlign: 'right', marginTop: 6 }}>
            <button onClick={() => setAiMessages([])} style={{ fontSize: 10, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
              Clear Chat
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex justify-between items-center mb-2" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="section-title" style={{ margin: 0 }}>My Goals ({enrichedGoals.length})</div>
        <button
          onClick={() => {
            setEditingGoal({});
            setShowForm(true);
          }}
          style={{
            padding: '7px 14px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            background: 'linear-gradient(135deg,#6366f1,#818cf8)',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Add Goal
        </button>
      </div>

      <div style={{ display: 'grid', gap: 10 }}>
        {enrichedGoals.map((g, i) => (
          <div key={g.id || i} className="card" style={{ border: `1px solid ${g.pct >= 100 ? 'rgba(16,185,129,0.25)' : 'var(--border-color)'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{g.title}</div>
                {g.description ? <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{g.description}</div> : null}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{
                  padding: '2px 7px',
                  borderRadius: 5,
                  fontSize: 9,
                  fontWeight: 700,
                  background: (STATUS_COLORS[g.statusKey] || '#888') + '22',
                  color: STATUS_COLORS[g.statusKey] || '#888',
                }}>{STATUS_LABELS[g.statusKey]}</span>
                <button onClick={() => { setEditingGoal(g); setShowForm(true); }} style={{ padding: '4px 8px', borderRadius: 6, fontSize: 10, background: 'var(--bg-elevated)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                  Edit
                </button>
                <button onClick={() => handleDelete(g.id)} style={{ padding: '4px 8px', borderRadius: 6, fontSize: 10, background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none', cursor: 'pointer' }}>
                  Delete
                </button>
              </div>
            </div>

            <div style={{ marginBottom: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 4, fontFamily: 'monospace', gap: 8, flexWrap: 'wrap' }}>
                <PrivacyText value={fmt(g.current_amount || 0)} />
                <span style={{ fontWeight: 700, color: STATUS_COLORS[g.statusKey] || 'var(--accent)' }}>{g.pct.toFixed(1)}%</span>
                <PrivacyText value={fmt(g.target_amount || 0)} />
              </div>
              <div style={{ height: 8, background: 'var(--bg-primary)', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{ width: `${g.pct}%`, height: '100%', borderRadius: 4, background: 'linear-gradient(90deg, #6366f1, #818cf8)', transition: 'width 0.5s ease' }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'var(--text-muted)', flexWrap: 'wrap' }}>
              {g.monthsLeft !== null ? <span>ETA: ~{g.monthsLeft} months</span> : null}
              {g.target_date ? <span>Due: {g.target_date}</span> : null}
              <span>Category: {g.category}</span>
            </div>
          </div>
        ))}

        {enrichedGoals.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            No goals yet. Click Add Goal to create your first goal.
          </div>
        ) : null}
      </div>
    </div>
  );
}
