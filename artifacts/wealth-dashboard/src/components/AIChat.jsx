// components/AIChat.js — Enhanced AI Chat with wealth context + persistent history
import { useState, useEffect, useRef } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchJsonWithRetry } from '../lib/aiClient';

import { getAIEngineConfig } from '../lib/aiEngineConfig';

const CHAT_STORAGE_KEY = 'harry-ai-chat-history';

function loadHistory() {
  try {
    const saved = localStorage.getItem(CHAT_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
}

function saveHistory(messages) {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages));
  } catch {}
}

export function clearChatHistory() {
  localStorage.removeItem(CHAT_STORAGE_KEY);
}

const MODELS = [
  { id: 'auto', label: '⚡ Auto (Best Available)', group: 'auto' },
  { id: 'gpt-5.1', label: 'GPT-5.1 ⭐', group: 'copilot' },
  { id: 'gpt-5-mini', label: 'GPT-5 Mini', group: 'copilot' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', group: 'copilot' },
  { id: 'grok-code-fast-1', label: 'Grok Code Fast', group: 'copilot' },
  { id: 'minimax-m2.5', label: 'MiniMax M2.5', group: 'copilot' },
  { id: 'gpt-4o-2024-11-20', label: 'GPT-4o', group: 'copilot' },
  { id: 'gpt-4o-mini-2024-07-18', label: 'GPT-4o Mini', group: 'copilot' },
  { id: 'gpt-4o', label: 'GPT-4o (stable)', group: 'copilot' },
];

const DEFAULT_MSGS = [
  { role: 'assistant', content: 'Hey Harry! 👋 I\'m your Wealth AI assistant. Ask me anything about:\n\n📈 Portfolio analysis & rebalancing\n💰 Budgeting & savings goals\n🛡️ Risk assessment\n📊 Market insights\n🏦 Tax optimization\n\nOr just chat — I\'m here to help!' }
];

const quickPrompts = [
  { label: '📊 Portfolio Health', prompt: 'How is my portfolio doing overall? Any risk areas?' },
  { label: '💰 Cash Analysis', prompt: 'What\'s my current cash position and how much should I keep liquid?' },
  { label: '🎯 Top 3 Actions', prompt: 'Give me the top 3 actions I should take this month.' },
  { label: '🔄 Rebalancing', prompt: 'Should I rebalance my portfolio? Show me a specific plan.' },
];

function parseAssistantLine(line) {
  if (!line) return null;
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

// ─── Table Parser: markdown table → JSX ─────────────────────────────────────
function parseMarkdownTable(lines) {
  const tableLines = [];
  let inTable = false;
  let startIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^\|/.test(line) && /\|$/.test(line)) {
      if (!inTable) { inTable = true; startIdx = i; }
      tableLines.push(line);
    } else if (inTable) {
      break;
    }
  }

  if (tableLines.length < 2) return null;

  const headers = tableLines[0].split('|').filter(h => h.trim()).map(h => h.trim());
  const rows = tableLines.slice(2).map(line =>
    line.split('|').filter(c => c.trim()).map(c => c.trim())
  );

  return { headers, rows, startIdx, endIdx: startIdx + tableLines.length };
}

// ─── Chart Parser: detect data and render interactive chart ─────────────────
function parseChartData(content) {
  const lines = content.split('\n');
  
  // Look for chart hints like "chart: bar" or "show chart"
  const hasChart = /chart|graph|visualization|plot|\[chart|「.*」/i.test(content);
  if (!hasChart) return null;

  // Try to extract numeric data for simple line chart
  const dataLines = lines.filter(l => /^\d+|,|\$|[₹₽¥₩€]/i.test(l)).slice(0, 8);
  
  if (dataLines.length < 2) return null;

  const data = [];
  dataLines.forEach((line, idx) => {
    const nums = line.match(/(\d+(?:[.,]\d+)?)/g) || [];
    if (nums.length >= 2) {
      data.push({
        name: `Period ${idx + 1}`,
        value: parseFloat(nums[0].replace(/,/g, '')),
        value2: nums[1] ? parseFloat(nums[1].replace(/,/g, '')) : undefined,
      });
    }
  });

  return data.length >= 2 ? data : null;
}

// ─── Option Parser: extract clickable options from AI response ────────────
function parseAIOptions(content) {
  const lines = content.split('\n');
  const options = [];

  for (const line of lines) {
    const trimmed = line.trim();
    
    // Match patterns like:
    // - [ ] Option 1
    // - (A) Option A
    // - 1. Option
    // - → Option
    // - ► Option
    if (/^[\[\(-]|^[•→►]/.test(trimmed)) {
      const text = trimmed
        .replace(/^[\[(][\sx)]/, '') // Remove [ ], ( ), etc.
        .replace(/^[-•→►]\s*/, '') // Remove bullet points
        .trim();
      
      if (text.length > 3 && text.length < 120 && !text.startsWith('http')) {
        options.push(text);
      }
    }
  }

  return [...new Set(options)].slice(0, 5); // Deduplicate & limit to 5
}

// ─── Chart Component ──────────────────────────────────────────────────────
function ChartRenderer({ data }) {
  if (!data || data.length < 2) return null;

  const hasValue2 = data.some(d => d.value2 !== undefined);

  return (
    <div style={{ width: '100%', height: 220, marginBottom: 12 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis dataKey="name" stroke="var(--text-muted)" style={{ fontSize: 10 }} />
          <YAxis stroke="var(--text-muted)" style={{ fontSize: 10 }} />
          <Tooltip
            contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}
            labelStyle={{ color: 'var(--text-primary)' }}
            formatter={(val) => val.toLocaleString('en-US', { maximumFractionDigits: 2 })}
          />
          {hasValue2 && <Legend />}
          <Line type="monotone" dataKey="value" stroke="var(--accent-indigo)" dot={{ r: 3 }} strokeWidth={2} />
          {hasValue2 && <Line type="monotone" dataKey="value2" stroke="var(--accent-green)" dot={{ r: 3 }} strokeWidth={2} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function AssistantMessageBody({ content, onOptionClick }) {
  const lines = content.split('\n');
  const tableData = parseMarkdownTable(lines);
  const chartData = parseChartData(content);
  const options = parseAIOptions(content);

  return (
    <div style={{ textAlign: 'left' }}>
      {/* Chart */}
      {chartData && <ChartRenderer data={chartData} />}

      {/* Table */}
      {tableData && (
        <div style={{
          marginBottom: 12,
          borderRadius: 8,
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
        }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: 11,
            lineHeight: 1.4,
          }}>
            <thead>
              <tr style={{ background: 'rgba(99,102,241,0.15)' }}>
                {tableData.headers.map((h, i) => (
                  <th key={i} style={{
                    padding: '8px',
                    textAlign: 'left',
                    fontWeight: 600,
                    borderRight: i < tableData.headers.length - 1 ? '1px solid var(--border-color)' : 'none',
                    color: 'var(--text-primary)',
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableData.rows.map((row, ri) => (
                <tr key={ri} style={{ borderTop: '1px solid var(--border-color)' }}>
                  {row.map((cell, ci) => (
                    <td key={ci} style={{
                      padding: '8px',
                      borderRight: ci < row.length - 1 ? '1px solid var(--border-color)' : 'none',
                      color: 'var(--text-secondary)',
                      textAlign: /^\d|^\$|^[₹₽¥₩€]/.test(cell) ? 'right' : 'left',
                      fontFamily: /^\d|^\$|^[₹₽¥₩€]|^-/.test(cell) ? 'monospace' : 'inherit',
                    }}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Text (excluding table and options) */}
      {lines.map((line, li) => {
        const t = line.trim();
        // Skip table lines
        if (tableData && li >= tableData.startIdx && li < tableData.endIdx) return null;
        // Skip option lines
        if (options.some(opt => t.includes(opt))) return null;

        if (!t) return <div key={li} style={{ height: 4 }} />;
        if (/^[-*•]\s/.test(t)) {
          return (
            <div key={li} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 4 }}>
              <span style={{ color: 'var(--accent-indigo)', flexShrink: 0 }}>•</span>
              <span>{parseAssistantLine(t.replace(/^[-*•]\s/, ''))}</span>
            </div>
          );
        }
        return (
          <div key={li} style={{ marginBottom: 6, lineHeight: 1.55 }}>
            {parseAssistantLine(line)}
          </div>
        );
      })}

      {/* Clickable Options */}
      {options.length > 0 && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          marginTop: 12,
          paddingTop: 10,
          borderTop: '1px solid var(--border-color)',
        }}>
          {options.map((opt, oi) => (
            <button
              key={oi}
              onClick={() => onOptionClick?.(opt)}
              style={{
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 8,
                fontSize: 11,
                lineHeight: 1.4,
                background: 'rgba(99,102,241,0.1)',
                border: '1px solid var(--accent-indigo)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.2s',
                fontWeight: 500,
              }}
              onMouseOver={(e) => {
                e.target.style.background = 'rgba(99,102,241,0.2)';
                e.target.style.borderColor = 'var(--accent)';
              }}
              onMouseOut={(e) => {
                e.target.style.background = 'rgba(99,102,241,0.1)';
                e.target.style.borderColor = 'var(--accent-indigo)';
              }}
            >
              ▸ {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function buildFollowUps(userMsg, assistantText) {
  const lower = (userMsg || '').toLowerCase();
  const out = [];
  if (/portfolio|allocat|rebalanc|hold|etf|stock/i.test(lower)) {
    out.push('Give concrete buy/sell sizes in IDR for my top 3 positions.');
    out.push('What single change would improve my risk-adjusted return most?');
  }
  if (/risk|crash|volatil|hedge|concentrat/i.test(lower)) {
    out.push('Stress-test my portfolio if IDR weakens 10% vs USD.');
    out.push('Which holding adds the most hidden concentration risk?');
  }
  if (/goal|save|budget|cashflow|spend|debt/i.test(lower)) {
    out.push('Turn this into a 30-day action checklist with amounts.');
    out.push('Where am I leaving money on the table each month?');
  }
  if (/tax|taiwan|indonesia|idr/i.test(lower)) {
    out.push('Any simple tax or FX efficiency moves for my situation?');
  }
  out.push('Summarize in 3 bullet actions I can do this week.');
  out.push('What follow-up data would you need to be more precise?');
  const snippet = (assistantText || '').slice(0, 120).toLowerCase();
  if (/rebalanc|trim|sell|buy/i.test(snippet)) {
    out.unshift('Explain the trade-offs of doing that vs waiting a quarter.');
  }
  return [...new Set(out)].slice(0, 4);
}

export default function AIChat() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: null, y: null });
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const btnRef = useRef(null);
  const [messages, setMessages] = useState(() => loadHistory() || DEFAULT_MSGS);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [followUps, setFollowUps] = useState([]);
  const [lastFailedUserMsg, setLastFailedUserMsg] = useState(null);
  const [errorHint, setErrorHint] = useState('');
  const [asyncStatus, setAsyncStatus] = useState('');
  const messagesEnd = useRef(null);

  const aiConfig = getAIEngineConfig();

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  // Save history on every message change
  useEffect(() => { saveHistory(messages); }, [messages]);

  const scrollToBottom = () => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  };
  useEffect(scrollToBottom, [messages]);

  const sendMessage = async (rawText) => {
    const userMsg = (rawText ?? input).trim();
    if (!userMsg || loading) return;
    setInput('');
    setFollowUps([]);
    setErrorHint('');
    setLastFailedUserMsg(null);
    const nextMessages = [...messages, { role: 'user', content: userMsg }];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const chatMessages = nextMessages.slice(-10);
      const body = {
        messages: chatMessages,
        model: aiConfig.model === 'auto' ? undefined : aiConfig.model,
        apiKey: aiConfig.apiKey || undefined,
        baseUrl: aiConfig.endpoint || undefined,
        modelType: aiConfig.modelType || 'auto',
        vpsUrl: aiConfig.vpsUrl || undefined,
        vpsAgent: aiConfig.vpsAgent || undefined,
      };

      if (aiConfig.asyncMode) {
        setAsyncStatus('Queued…');
        const jr = await fetch('/api/chat/async', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!jr.ok) {
          const errData = await jr.json().catch(() => ({}));
          throw new Error(errData.error || `Async queue failed (${jr.status})`);
        }
        const { jobId } = await jr.json();
        setAsyncStatus('Processing in background…');
        for (let i = 0; i < 90; i++) {
          await sleep(1500);
          const pr = await fetch(`/api/chat/job/${jobId}`);
          const job = await pr.json().catch(() => ({}));
          if (job.status === 'done' && job.result) {
            setAsyncStatus('');
            setMessages(m => [...m, {
              role: 'assistant',
              content: job.result,
              source: 'async-job',
            }]);
            setFollowUps(buildFollowUps(userMsg, job.result));
            return;
          }
          if (job.status === 'failed') {
            setAsyncStatus('');
            setLastFailedUserMsg(userMsg);
            setErrorHint('JOB_FAILED');
            setMessages(m => [...m, {
              role: 'assistant',
              content: job.error || 'Background job failed.',
              source: 'error',
            }]);
            return;
          }
          setAsyncStatus(`Processing… (${i + 1})`);
        }
        setAsyncStatus('');
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'Background job timed out while waiting. Try again or disable background mode.',
          source: 'error',
        }]);
        return;
      }

      const result = await fetchJsonWithRetry('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }, { maxAttempts: 3, retryStatuses: [429, 502, 503, 504] });

      if (!result.ok) {
        const data = result.data || {};
        const msg =
          result.classified?.userMessage ||
          data.content ||
          data.error ||
          `Request failed (${result.status || 'unknown'})`;
        setLastFailedUserMsg(userMsg);
        setErrorHint(result.classified?.code || '');
        setMessages(m => [...m, {
          role: 'assistant',
          content: typeof msg === 'string' ? msg : 'AI unavailable.',
          source: data.source || 'error',
          model: data.model,
        }]);
        return;
      }

      const data = result.data || {};
      const reply = data.content || 'Sorry, something went wrong. Please try again.';
      setMessages(m => [...m, {
        role: 'assistant',
        content: reply,
        model: data.model,
        source: data.source,
      }]);
      setFollowUps(buildFollowUps(userMsg, reply));
    } catch (e) {
      setLastFailedUserMsg(userMsg);
      setErrorHint('NETWORK');
      setMessages(m => [...m, {
        role: 'assistant',
        content: `Connection failed: ${e.message}. Periksa Pengaturan AI Global.`,
      }]);
    } finally { setLoading(false); }
  };

  const retryLast = () => {
    if (lastFailedUserMsg) sendMessage(lastFailedUserMsg);
  };

  const send = () => sendMessage(input);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  // Drag handlers
  const onDragStart = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const rect = btnRef.current.getBoundingClientRect();
    dragOffset.current = { x: clientX - rect.left, y: clientY - rect.top };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const nx = clientX - dragOffset.current.x;
      const ny = clientY - dragOffset.current.y;
      const maxX = window.innerWidth - 60;
      const maxY = window.innerHeight - 60;
      setPos({ x: Math.max(0, Math.min(nx, maxX)), y: Math.max(0, Math.min(ny, maxY)) });
    };
    const onEnd = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [dragging]);

  return (
    <>
      {/* Floating button */}
      <button
        ref={btnRef}
        onMouseDown={onDragStart}
        onTouchStart={onDragStart}
        onClick={() => { if (!dragging) setOpen(!open); }}
        className="ai-float-btn"
        style={{
        position: 'fixed',
        bottom: pos.x !== null ? 'auto' : 20,
        right: pos.x !== null ? 'auto' : 20,
        left: pos.x !== null ? pos.x : 'auto',
        top: pos.x !== null ? pos.y : 'auto',
        zIndex: 1000,
        width: 56, height: 56, borderRadius: 16, cursor: 'grab',
        background: 'rgba(255,255,255,0.10)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: dragging ? '0 8px 32px rgba(99,102,241,0.2)' : '0 4px 20px rgba(0,0,0,0.2)',
        color: '#fff', fontSize: 24,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: dragging ? 'none' : 'transform 0.15s, box-shadow 0.15s',
        transform: dragging ? 'scale(1.1)' : 'scale(1)',
        userSelect: 'none', touchAction: 'none',
      }}>
        {open ? '✖' : '💬'}
      </button>

      {/* Chat panel */}
      {open && (
        <div style={{
          position: 'fixed',
          bottom: pos.x !== null ? 'auto' : 80,
          right: pos.x !== null ? 'auto' : 20,
          left: pos.x !== null ? Math.max(0, Math.min(pos.x - 324, window.innerWidth - 390)) : 'auto',
          top: pos.x !== null ? Math.max(10, pos.y - 530) : 'auto',
          zIndex: 999,
          width: Math.min(400, window.innerWidth - 20), maxHeight: 560,
          background: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 16,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          boxShadow: '0 12px 40px rgba(0,0,0,0.25)',
        }}>
          {/* Header */}
          <div style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            background: 'rgba(255,255,255,0.04)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 18 }}>💎</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>Wealth AI Chat</div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{aiConfig.model || 'Global Model'} · {aiConfig.modelType || 'Auto'} mode</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => { setMessages(DEFAULT_MSGS); saveHistory(DEFAULT_MSGS); setFollowUps([]); }} style={{
                background: 'none', border: '1px solid var(--border-color)', borderRadius: 6,
                color: 'var(--text-muted)', cursor: 'pointer', fontSize: 10, padding: '3px 8px',
              }}>Clear</button>
              <button onClick={() => setOpen(false)} style={{
                background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16,
              }}>✖</button>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {messages.map((m, i) => (
              <div key={i} style={{
                marginBottom: 10,
                textAlign: m.role === 'user' ? 'right' : 'left',
              }}>
                <div style={{
                  display: 'inline-block',
                  padding: '10px 14px', borderRadius: m.role === 'user' ? 14 : 14,
                  maxWidth: '88%', fontSize: 12, lineHeight: 1.55,
                  background: m.role === 'user' ? 'var(--accent-indigo)' : 'var(--bg-elevated)',
                  color: m.role === 'user' ? '#fff' : 'var(--text-secondary)',
                  whiteSpace: m.role === 'user' ? 'pre-wrap' : 'normal',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border-color)',
                  borderBottomLeftRadius: m.role === 'assistant' ? 4 : 14,
                }}>
                  {m.role === 'user' ? m.content : <AssistantMessageBody content={m.content} onOptionClick={(opt) => sendMessage(opt)} />}
                  {m.source && m.source !== 'fallback' && (
                    <div style={{ fontSize: 8, color: 'var(--text-muted)', marginTop: 6, fontStyle: 'italic' }}>
                      {m.model || m.source}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {(loading || asyncStatus) && (
              <div style={{ marginBottom: 10 }}>
                <div style={{
                  display: 'inline-block', padding: '8px 12px', borderRadius: 10,
                  background: 'var(--bg-primary)', color: 'var(--text-muted)', fontSize: 12,
                }}>
                  <span style={{ animation: 'pulse 1s infinite' }}>💭</span>{' '}
                  {asyncStatus || 'Thinking…'}
                </div>
              </div>
            )}
            {lastFailedUserMsg && !loading && (
              <div style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" onClick={retryLast} style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600,
                  background: 'var(--accent-indigo)', color: '#fff', border: 'none', cursor: 'pointer',
                }}>Retry</button>
                {errorHint ? (
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{errorHint}</span>
                ) : null}
              </div>
            )}
            <div ref={messagesEnd} />
          </div>

          {/* Quick prompts */}
          {messages.length <= 1 && (
            <div style={{ padding: '0 12px 8px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {quickPrompts.map((p, i) => (
                <button key={i} onClick={() => { setInput(p.prompt); }} style={{
                  padding: '4px 10px', borderRadius: 6, fontSize: 9, fontWeight: 600,
                  background: 'var(--bg-elevated)', color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)', cursor: 'pointer',
                }}>
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {/* Follow-up suggestions (Claude-style chips) */}
          {followUps.length > 0 && !loading && (
            <div style={{
              padding: '8px 10px 4px',
              borderTop: '1px solid var(--border-color)',
              background: 'rgba(99,102,241,0.06)',
            }}>
              <div style={{ fontSize: 8, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Lanjutkan
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {followUps.map((q, qi) => (
                  <button
                    key={qi}
                    type="button"
                    onClick={() => sendMessage(q)}
                    disabled={loading}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: 10,
                      fontSize: 11,
                      lineHeight: 1.45,
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)',
                      cursor: loading ? 'default' : 'pointer',
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div style={{ padding: 10, borderTop: '1px solid var(--border-color)', display: 'flex', gap: 6, alignItems: 'flex-end' }}>
            <textarea value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Ask about your wealth… (Shift+Enter for new line)"
              disabled={loading}
              rows={2}
              style={{
                flex: 1, padding: '8px 12px', borderRadius: 10, fontSize: 12,
                background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
                color: 'var(--text-primary)', outline: 'none', resize: 'none', fontFamily: 'inherit',
                minHeight: 40, maxHeight: 96,
              }} />
            <button onClick={send} disabled={loading || !input.trim()} style={{
              padding: '10px 14px', borderRadius: 10, border: 'none', cursor: 'pointer',
              background: loading ? 'var(--bg-elevated)' : 'var(--accent-indigo)',
              color: loading ? 'var(--text-muted)' : '#fff',
              fontSize: 14, alignSelf: 'stretch',
            }}>
              ➤
            </button>
          </div>
        </div>
      )}
    </>
  );
}
