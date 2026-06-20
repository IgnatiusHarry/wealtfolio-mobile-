// components/AIChatPage.js — Interactive AI Chat with rich message rendering
import { useState, useEffect, useRef, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

import { getAIEngineConfig } from '../lib/aiEngineConfig';

const CHAT_STORAGE_KEY = 'harry-ai-chat-history';

function loadHistory() {
  try { const s = localStorage.getItem(CHAT_STORAGE_KEY); if (s) return JSON.parse(s); } catch {}
  return null;
}
function saveHistory(msgs) {
  try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(msgs.slice(-60))); } catch {}
}

const MODELS = [
  { id: 'auto', label: '⚡ Auto (Best Available)' },
  { id: 'gpt-5.1', label: 'GPT-5.1 ⭐' },
  { id: 'gpt-5-mini', label: 'GPT-5 Mini' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro' },
  { id: 'gpt-4o-2024-11-20', label: 'GPT-4o' },
  { id: 'gpt-4o-mini-2024-07-18', label: 'GPT-4o Mini' },
];

const DEFAULT_MSGS = [{
  role: 'assistant',
  content: `Hey Harry! 👋 I'm your **Wealth AI** assistant. Ask me anything about:\n\n📈 **Portfolio analysis** & rebalancing\n💰 **Budgeting** & savings goals\n🛡️ **Risk assessment**\n📊 **Market insights**\n🏦 **Tax optimization**\n\nOr just chat — I'm here to help! Try one of the quick prompts below.`,
}];

// ── Rich message renderer ──────────────────────────────────────────────────────
function parseInline(line) {
  // bold **text**, `code`, and numbers/percentages get colored
  const parts = [];
  let remaining = line;
  const rx = /(\*\*(.+?)\*\*|`([^`]+)`)/g;
  let lastIdx = 0;
  let m;
  while ((m = rx.exec(remaining)) !== null) {
    if (m.index > lastIdx) parts.push(<span key={lastIdx}>{remaining.slice(lastIdx, m.index)}</span>);
    if (m[2]) parts.push(<strong key={m.index}>{m[2]}</strong>);
    if (m[3]) parts.push(<code key={m.index} style={{ background: 'rgba(99,102,241,0.15)', padding: '1px 5px', borderRadius: 4, fontSize: '0.88em', fontFamily: 'monospace' }}>{m[3]}</code>);
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < remaining.length) parts.push(<span key={lastIdx}>{remaining.slice(lastIdx)}</span>);
  return parts.length ? parts : line;
}

function extractChartData(content) {
  // Try to extract percentage allocations for a micro pie chart
  const pieRx = /([A-Z]{2,}[\w.]*)\s*[:\-–]\s*(\d+(?:\.\d+)?)%/g;
  const items = [];
  let m;
  while ((m = pieRx.exec(content)) !== null) {
    items.push({ name: m[1], value: parseFloat(m[2]) });
  }
  if (items.length >= 2 && items.length <= 10) return items;
  return null;
}

function extractBarData(content) {
  // Look for patterns like "BBCA: Rp 500M" or "Category: Rp 1.2M"
  const barRx = /([A-Za-z\s]{2,20})\s*[:\-–]\s*Rp\s*([\d.,]+\s*[TMKB]?)/g;
  const items = [];
  let m;
  while ((m = barRx.exec(content)) !== null) {
    const raw = m[2].trim();
    let val = parseFloat(raw.replace(/[,.]/g, ''));
    if (raw.endsWith('T')) val *= 1e12;
    else if (raw.endsWith('M')) val *= 1e9;
    else if (raw.endsWith('K')) val *= 1e3;
    items.push({ name: m[1].trim(), value: val });
  }
  if (items.length >= 2 && items.length <= 8) return items;
  return null;
}

const COLORS = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#84cc16'];
const fmtShortNum = (v) => {
  const a = Math.abs(v);
  if (a >= 1e9) return 'Rp' + (v / 1e9).toFixed(1) + 'M';
  if (a >= 1e6) return 'Rp' + (v / 1e6).toFixed(1) + 'jt';
  return 'Rp' + v.toFixed(0);
};

function MiniPieChart({ data }) {
  return (
    <div style={{ margin: '12px 0' }}>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name} ${value}%`} labelLine={false} fontSize={10}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v) => v + '%'} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function MiniBarChart({ data }) {
  return (
    <div style={{ margin: '12px 0' }}>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} margin={{ top: 0, right: 8, left: 0, bottom: 20 }}>
          <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} angle={-30} textAnchor="end" />
          <YAxis tick={{ fontSize: 9, fill: 'var(--text-muted)' }} tickFormatter={fmtShortNum} axisLine={false} tickLine={false} width={52} />
          <Tooltip formatter={(v) => fmtShortNum(v)} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function NumberHighlights({ content }) {
  // Extract key stats: percentages and IDR amounts
  const stats = [];
  const pctRx = /([+\-]?\d+(?:\.\d+)?)%/g;
  let m;
  while ((m = pctRx.exec(content)) !== null) {
    const v = parseFloat(m[1]);
    stats.push({ label: 'Value', value: m[0], color: v >= 0 ? '#10b981' : '#ef4444' });
    if (stats.length >= 4) break;
  }
  if (stats.length < 2) return null;
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
      {stats.map((s, i) => (
        <div key={i} style={{
          padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700,
          background: `${s.color}18`, color: s.color,
          border: `1px solid ${s.color}40`,
        }}>{s.value}</div>
      ))}
    </div>
  );
}

function renderContent(content) {
  const lines = content.split('\n');
  const elements = [];
  let listItems = [];
  let inCode = false;
  let codeLines = [];

  const flushList = (key) => {
    if (listItems.length) {
      elements.push(
        <ul key={`ul-${key}`} style={{ paddingLeft: 18, margin: '6px 0', listStyle: 'none' }}>
          {listItems.map((li, i) => (
            <li key={i} style={{ marginBottom: 3, fontSize: 13, lineHeight: 1.6 }}>
              <span style={{ color: '#6366f1', marginRight: 6 }}>•</span>
              {parseInline(li)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((line, idx) => {
    if (line.startsWith('```')) {
      if (!inCode) { inCode = true; codeLines = []; }
      else {
        inCode = false;
        elements.push(
          <pre key={idx} style={{
            background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: '10px 14px',
            fontSize: 11, overflowX: 'auto', margin: '8px 0', fontFamily: 'monospace',
            border: '1px solid rgba(99,102,241,0.2)',
          }}>{codeLines.join('\n')}</pre>
        );
      }
      return;
    }
    if (inCode) { codeLines.push(line); return; }

    if (line.startsWith('### ')) {
      flushList(idx);
      elements.push(<h4 key={idx} style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: '12px 0 4px', borderBottom: '1px solid var(--border-color)', paddingBottom: 4 }}>{line.slice(4)}</h4>);
    } else if (line.startsWith('## ')) {
      flushList(idx);
      elements.push(<h3 key={idx} style={{ fontSize: 15, fontWeight: 700, color: '#6366f1', margin: '14px 0 6px' }}>{line.slice(3)}</h3>);
    } else if (line.startsWith('# ')) {
      flushList(idx);
      elements.push(<h2 key={idx} style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', margin: '14px 0 6px' }}>{line.slice(2)}</h2>);
    } else if (/^[\-*•]\s/.test(line)) {
      listItems.push(line.replace(/^[\-*•]\s/, ''));
    } else if (/^\d+\.\s/.test(line)) {
      flushList(idx);
      const num = line.match(/^(\d+)\./)[1];
      const text = line.replace(/^\d+\.\s/, '');
      elements.push(
        <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
          <span style={{ minWidth: 22, height: 22, background: '#6366f1', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{num}</span>
          <span style={{ fontSize: 13, lineHeight: 1.6, paddingTop: 2 }}>{parseInline(text)}</span>
        </div>
      );
    } else if (line.trim() === '') {
      flushList(idx);
      elements.push(<div key={idx} style={{ height: 6 }} />);
    } else {
      flushList(idx);
      elements.push(<p key={idx} style={{ margin: '2px 0', fontSize: 13, lineHeight: 1.7 }}>{parseInline(line)}</p>);
    }
  });
  flushList('end');
  return elements;
}

// Suggested follow-up prompts based on topic keywords
function getSuggestions(lastUserMsg, lastAIMsg) {
  const text = ((lastUserMsg || '') + ' ' + (lastAIMsg || '')).toLowerCase();
  if (text.includes('portfolio') || text.includes('allocation') || text.includes('rebalance')) {
    return ['What should I sell first?', 'How risky is my current allocation?', 'What % should I keep in cash?'];
  }
  if (text.includes('goal') || text.includes('target') || text.includes('retirement')) {
    return ['Am I on track for my goals?', 'How to accelerate my savings?', 'What if I invest 500K more/month?'];
  }
  if (text.includes('stock') || text.includes('saham') || text.includes('buy') || text.includes('invest')) {
    return ['Which sectors look best now?', 'How to dollar cost average?', 'What is the risk on this pick?'];
  }
  if (text.includes('fee') || text.includes('tax') || text.includes('expense') || text.includes('cost')) {
    return ['How to reduce investment fees?', 'What expenses can I cut?', 'Best tax-efficient accounts?'];
  }
  if (text.includes('market') || text.includes('ihsg') || text.includes('trend')) {
    return ['Should I buy the dip?', 'How to hedge against market risk?', 'Best defensive stocks now?'];
  }
  return ['Analyze my full portfolio', 'What is my biggest risk right now?', 'How am I doing vs last month?'];
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function AIChatPage() {
  const [messages, setMessages] = useState(() => loadHistory() || DEFAULT_MSGS);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const messagesEnd = useRef(null);
  const inputRef = useRef(null);

  const aiConfig = getAIEngineConfig();

  useEffect(() => { saveHistory(messages); }, [messages]);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Update suggestions after each exchange
  useEffect(() => {
    const lastAsst = [...messages].reverse().find(m => m.role === 'assistant' && m !== DEFAULT_MSGS[0]);
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (lastAsst && lastUser) {
      setSuggestions(getSuggestions(lastUser.content, lastAsst.content));
    } else {
      setSuggestions([]);
    }
  }, [messages]);

  const send = useCallback(async (text) => {
    const userMsg = (text || input).trim();
    if (!userMsg || loading) return;
    setInput('');
    setSuggestions([]);
    setMessages(m => [...m, { role: 'user', content: userMsg }]);
    setLoading(true);

    try {
      const history = [...messages, { role: 'user', content: userMsg }].slice(-12);
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history,
          // Sync with global config
          model: aiConfig.model === 'auto' ? undefined : aiConfig.model,
          apiKey: aiConfig.apiKey || undefined,
          baseUrl: aiConfig.endpoint || undefined,
          modelType: aiConfig.modelType || 'auto',
          vpsUrl: aiConfig.vpsUrl || undefined,
          vpsAgent: aiConfig.vpsAgent || undefined,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Server returned ${res.status}: ${errText.substring(0, 50)}`);
      }
      const data = await res.json();
      setMessages(m => [...m, {
        role: 'assistant',
        content: data.content || 'Sorry, something went wrong. Please try again.',
        model: data.model,
        source: data.source,
      }]);
    } catch (e) {
      console.error('AI Chat Error:', e);
      setMessages(m => [...m, { role: 'assistant', content: `⚠️ Connection error: ${e.message}. Please check your Global AI Settings.` }]);
    } finally {
      setLoading(false);
    }
  }, [input, messages, loading, aiConfig]);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const quickPrompts = [
    { label: '📊 Portfolio', prompt: 'Analyze my current portfolio allocation and give rebalancing advice with specific percentages.' },
    { label: '🎯 Goals', prompt: 'How am I tracking against my financial goals? What specific actions should I take this month?' },
    { label: '⚠️ Risk', prompt: 'What are the top 3 risks in my current portfolio and how can I mitigate each one?' },
    { label: '💡 Ideas', prompt: 'Given my current portfolio, what 3 specific investments should I consider adding to diversify?' },
    { label: '💸 Spending', prompt: 'Analyze my recent spending by category and identify where I can save the most.' },
    { label: '📈 Market', prompt: 'What is the current market outlook for Indonesian stocks (IHSG) and global markets?' },
  ];

  const clearChat = () => { setMessages(DEFAULT_MSGS); saveHistory(DEFAULT_MSGS); setSuggestions([]); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-elevated)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 20 }}>💎</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Wealth AI Assistant</div>
            <div style={{ fontSize: 10, color: '#10b981' }}>● Online · Active Model: <strong>{aiConfig.model === 'auto' ? 'Auto (Smart Routing)' : aiConfig.model}</strong></div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={clearChat} style={{
            background: 'none', border: '1px solid var(--border-color)', borderRadius: 6,
            color: 'var(--text-muted)', cursor: 'pointer', fontSize: 11, padding: '5px 10px',
          }}>🗑️ Clear History</button>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
        {messages.map((m, i) => {
          const isUser = m.role === 'user';
          const pieData = !isUser ? extractChartData(m.content) : null;
          const barData = !isUser && !pieData ? extractBarData(m.content) : null;

          return (
            <div key={i} style={{ marginBottom: 18, display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start', gap: 8 }}>
              {!isUser && (
                <div style={{ width: 30, height: 30, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0, alignSelf: 'flex-start', marginTop: 2 }}>💎</div>
              )}
              <div style={{
                maxWidth: isUser ? '70%' : '82%',
                padding: isUser ? '10px 14px' : '12px 16px',
                borderRadius: isUser ? '18px 18px 4px 18px' : '4px 18px 18px 18px',
                background: isUser ? 'linear-gradient(135deg,#6366f1,#7c3aed)' : 'var(--bg-elevated)',
                color: isUser ? '#fff' : 'var(--text-primary)',
                border: isUser ? 'none' : '1px solid var(--border-color)',
                boxShadow: isUser ? '0 2px 8px rgba(99,102,241,0.3)' : '0 1px 4px rgba(0,0,0,0.1)',
              }}>
                {isUser ? (
                  <div style={{ fontSize: 13, lineHeight: 1.6 }}>{m.content}</div>
                ) : (
                  <>
                    {renderContent(m.content)}
                    {/* Inline charts extracted from content */}
                    {pieData && pieData.length >= 3 && <MiniPieChart data={pieData} />}
                    {barData && barData.length >= 2 && <MiniBarChart data={barData} />}
                    {/* Number highlights */}
                    <NumberHighlights content={m.content} />
                    {/* Model badge */}
                    {m.model && (
                      <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 8, fontStyle: 'italic', borderTop: '1px solid var(--border-color)', paddingTop: 4 }}>
                        Powered by {m.model}
                      </div>
                    )}
                  </>
                )}
              </div>
              {isUser && (
                <div style={{ width: 30, height: 30, background: '#374151', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0, alignSelf: 'flex-end', marginBottom: 2 }}>H</div>
              )}
            </div>
          );
        })}

        {loading && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
            <div style={{ width: 30, height: 30, background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>💎</div>
            <div style={{ padding: '12px 16px', borderRadius: '4px 18px 18px 18px', background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', animation: `bounce 1.2s ${i * 0.2}s infinite` }} />
                ))}
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Analyzing your wealth data via {aiConfig.model === 'auto' ? 'Smart Routing' : aiConfig.model}...</span>
            </div>
          </div>
        )}
        <div ref={messagesEnd} />
      </div>

      {/* Follow-up suggestions */}
      {suggestions.length > 0 && !loading && (
        <div style={{ padding: '8px 20px', borderTop: '1px solid var(--border-color)', display: 'flex', gap: 6, flexWrap: 'wrap', background: 'var(--bg-primary)', flexShrink: 0 }}>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', alignSelf: 'center', whiteSpace: 'nowrap' }}>Follow up:</span>
          {suggestions.map((s, i) => (
            <button key={i} onClick={() => send(s)} style={{
              padding: '5px 12px', borderRadius: 20, fontSize: 11, fontWeight: 500, cursor: 'pointer',
              background: 'rgba(99,102,241,0.08)', color: '#818cf8',
              border: '1px solid rgba(99,102,241,0.25)', transition: 'all 0.15s',
            }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.18)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(99,102,241,0.08)'}
            >{s}</button>
          ))}
        </div>
      )}

      {/* Quick prompts (shown initially) */}
      <div style={{ padding: '8px 20px', borderTop: suggestions.length > 0 ? 'none' : '1px solid var(--border-color)', display: 'flex', gap: 6, flexWrap: 'wrap', background: 'var(--bg-elevated)', flexShrink: 0 }}>
        {quickPrompts.map((p, i) => (
          <button key={i} onClick={() => send(p.prompt)} disabled={loading} style={{
            padding: '5px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600, cursor: 'pointer',
            background: 'var(--bg-card)', color: 'var(--text-secondary)',
            border: '1px solid var(--border-color)', opacity: loading ? 0.5 : 1,
            transition: 'all 0.15s',
          }}>{p.label}</button>
        ))}
      </div>

      {/* Input */}
      <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-color)', display: 'flex', gap: 8, background: 'var(--bg-elevated)', flexShrink: 0 }}>
        <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKey}
          placeholder="Ask about your wealth... (Enter to send, Shift+Enter for new line)"
          disabled={loading} rows={1}
          style={{
            flex: 1, padding: '10px 14px', borderRadius: 10, fontSize: 13, resize: 'none',
            background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
            color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit',
            lineHeight: 1.5, maxHeight: 120, overflowY: 'auto',
          }} />
        <button onClick={() => send()} disabled={loading || !input.trim()} style={{
          padding: '10px 16px', borderRadius: 10, border: 'none', cursor: 'pointer',
          background: loading || !input.trim() ? 'var(--bg-elevated)' : 'linear-gradient(135deg,#6366f1,#7c3aed)',
          color: loading || !input.trim() ? 'var(--text-muted)' : '#fff',
          fontSize: 16, fontWeight: 600, transition: 'all 0.15s', flexShrink: 0,
          boxShadow: input.trim() && !loading ? '0 2px 8px rgba(99,102,241,0.4)' : 'none',
        }}>➤</button>
      </div>

      <style>{`
        @keyframes bounce { 0%,80%,100% { transform: translateY(0); } 40% { transform: translateY(-5px); } }
      `}</style>
    </div>
  );
}
