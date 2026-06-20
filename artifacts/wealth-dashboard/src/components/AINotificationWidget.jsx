import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ChevronRight, Settings, Eye, EyeOff, Wifi, RefreshCw } from 'lucide-react';
import { getAIEngineConfig, saveAIEngineConfig, testAIConnection, createAIClient } from '../lib/aiEngineConfig';

const FOOD_LIMIT = 300; // NTD daily food budget

// ─── LocalStorage cache helpers ─────────────────────────────────────────────
const WIDGET_CACHE_KEY = 'ai_pulse_data_v3';
function readCache() {
  try { const r = localStorage.getItem(WIDGET_CACHE_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
}
function writeCache(data) {
  try { localStorage.setItem(WIDGET_CACHE_KEY, JSON.stringify({ ...data, __ts: Date.now() })); } catch { }
}

// ─── AI ENGINE SETTINGS PANEL ─────────────────────────────────────────────────
function AIEngineSettings({ onClose }) {
  const [cfg, setCfg] = useState(() => getAIEngineConfig());
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState(null);
  const [msg, setMsg] = useState('');
  const [showKey, setShowKey] = useState(false);

  const handleSave = () => { saveAIEngineConfig(cfg); onClose(); };

  const handleTest = async () => {
    if (cfg.provider !== 'copilot' && (!cfg.endpoint || !cfg.apiKey)) {
      setStatus('fail'); setMsg('Endpoint & API Key required for custom test.'); return;
    }
    setTesting(true); setStatus(null);
    try {
      const r = await testAIConnection(cfg);
      setStatus('ok'); setMsg(`Connected ✓ — ${r.model}: "${r.content.substring(0, 60)}..."`);
    } catch (e) { setStatus('fail'); setMsg(`Failed: ${e.message.substring(0, 100)}`); }
    finally { setTesting(false); }
  };

  const inp = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.13)', color: 'var(--text-primary)', fontSize: 11, outline: 'none', fontFamily: 'monospace' };
  const lbl = { fontSize: 9, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4, display: 'block' };

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50, background: 'var(--bg-card, #1a1a1f)', borderRadius: '1.25rem', display: 'flex', flexDirection: 'column', border: '1px solid rgba(255,255,255,0.10)' }}>
      <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-primary)' }}>⚙️ AI ENGINE CONFIG</div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 20, cursor: 'pointer', lineHeight: 1 }}>×</button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <span style={lbl}>Provider</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {['copilot', 'openrouter', 'custom'].map(p => (
              <button key={p} onClick={() => setCfg(c => ({ ...c, provider: p }))}
                style={{ flex: 1, padding: '6px 4px', borderRadius: 8, fontSize: 10, fontWeight: 600, cursor: 'pointer', border: `1px solid ${cfg.provider === p ? 'var(--accent)' : 'rgba(255,255,255,0.08)'}`, background: cfg.provider === p ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)', color: cfg.provider === p ? 'var(--accent)' : 'var(--text-muted)' }}>
                {p === 'copilot' ? 'Copilot' : p === 'openrouter' ? 'OpenRouter' : 'Custom'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span style={lbl}>Model</span>
          <input style={inp} value={cfg.model} placeholder="gpt-5-mini" onChange={e => setCfg(c => ({ ...c, model: e.target.value }))} />
          <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>Default: gpt-5-mini via Copilot</div>
        </div>

        {cfg.provider === 'custom' && (
          <div>
            <span style={lbl}>API Endpoint</span>
            <input style={inp} value={cfg.endpoint} placeholder="https://openrouter.ai/api/v1" onChange={e => setCfg(c => ({ ...c, endpoint: e.target.value }))} />
          </div>
        )}

        {cfg.provider !== 'copilot' && (
          <div>
            <span style={lbl}>API Key</span>
            <div style={{ position: 'relative' }}>
              <input style={{ ...inp, paddingRight: 34 }} type={showKey ? 'text' : 'password'} value={cfg.apiKey} placeholder="sk-or-..." onChange={e => setCfg(c => ({ ...c, apiKey: e.target.value }))} />
              <button onClick={() => setShowKey(v => !v)} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                {showKey ? <EyeOff size={12} /> : <Eye size={12} />}
              </button>
            </div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>Stored locally — not sent to server</div>
          </div>
        )}

        {status && (
          <div style={{ padding: '8px 12px', borderRadius: 8, fontSize: 10, lineHeight: 1.5, background: status === 'ok' ? 'rgba(16,185,129,0.10)' : 'rgba(239,68,68,0.10)', border: `1px solid ${status === 'ok' ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`, color: status === 'ok' ? '#34d399' : '#f87171' }}>
            {status === 'ok' ? '🟢 ' : '🔴 '}{msg}
          </div>
        )}
      </div>

      <div style={{ padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', gap: 8, flexShrink: 0 }}>
        <button onClick={handleTest} disabled={testing} style={{ flex: 1, padding: '7px 0', borderRadius: 8, fontSize: 10, fontWeight: 700, cursor: 'pointer', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          {testing ? <RefreshCw size={10} style={{ animation: 'spin 1s linear infinite' }} /> : <Wifi size={10} />}
          {testing ? 'Testing...' : 'Test API'}
        </button>
        <button onClick={handleSave} style={{ flex: 2, padding: '7px 0', borderRadius: 8, fontSize: 10, fontWeight: 800, cursor: 'pointer', background: 'var(--accent)', border: 'none', color: 'white' }}>
          Save & Apply
        </button>
      </div>
    </div>
  );
}

// ─── MAIN WIDGET ─────────────────────────────────────────────────────────────
export default function AINotificationWidget() {

  // ─── State ─────────────────────────────────────────────────────────────────
  const [data, setData] = useState(() => {
    const c = readCache();
    return c
      ? { accounts: c.accounts || [], transactions: c.transactions || [], portfolio: c.portfolio || [], assets: c.assets || [] }
      : { accounts: [], transactions: [], portfolio: [], assets: [] };
  });
  const [aiInsight, setAiInsight] = useState(() => {
    const c = readCache();
    if (c?.aiInsight) {
      return { text: c.aiInsight.content, model: c.aiInsight.model, time: 'cached', rawTs: c.aiInsight.generatedAt ? new Date(c.aiInsight.generatedAt).getTime() : Date.now() };
    }
    return null;
  });
  const [loading, setLoading] = useState(true);
  const [isHidden, setIsHidden] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [relTime, setRelTime] = useState('');
  const mountReloadDone = useRef(false);

  // ─── Privacy mode ──────────────────────────────────────────────────────────
  useEffect(() => {
    const update = () => setIsHidden(document.body.classList.contains('privacy-active'));
    update();
    const obs = new MutationObserver(update);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // ─── Relative time ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!aiInsight?.rawTs) return;
    const update = () => {
      const diff = Math.floor((Date.now() - aiInsight.rawTs) / 60000);
      if (diff < 1) setRelTime('just now');
      else if (diff < 60) setRelTime(`${diff}m ago`);
      else setRelTime(new Date(aiInsight.rawTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    update();
    const iv = setInterval(update, 10000);
    return () => clearInterval(iv);
  }, [aiInsight]);

  // ─── Core metrics ──────────────────────────────────────────────────────────
  const coreMetrics = useMemo(() => {
    const hasData = data.accounts.length > 0 || data.transactions.length > 0 || data.portfolio.length > 0;
    if (!hasData) return null;

    // Calculate effective date based on Taiwan time (Asia/Taipei)
    // Shift to next day if past 12 PM
    const localNow = new Date();
    const taiwanDateStr = localNow.toLocaleString('en-US', { timeZone: 'Asia/Taipei', hour12: false });
    const now = new Date(taiwanDateStr);

    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const monthStr = todayStr.substring(0, 7);
    const dayOfMonth = now.getDate();
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(1, lastDayOfMonth - dayOfMonth);

    const outflows = data.transactions.filter(t => {
      const type = (t.type || '').toUpperCase();
      return type === 'OUTFLOW' || type === 'EXPENSE' || Number(t.amount) < 0 || Number(t.amount_idr) < 0;
    });

    const foodTrans = outflows.filter(t => {
      const cat = (t.category || '').toUpperCase();
      const desc = (t.description || '').toUpperCase();
      return cat.includes('FOOD') || cat.includes('MAKAN') || cat.includes('DINNER') || cat.includes('LUNCH') || cat.includes('BREAKFAST') ||
        desc.includes('MAKAN') || desc.includes('FOOD');
    });

    const todayFood = foodTrans
      .filter(t => t.date === todayStr)
      .reduce((s, t) => {
        const amt = (t.currency === 'NTD' || t.currency === 'TWD') ? Math.abs(Number(t.amount)) : Math.abs(Number(t.amount_idr)) / 500;
        return s + amt;
      }, 0);

    let cumulativeSpent = 0;
    let overDays = 0;
    const dailyFood = {};

    for (let i = 1; i <= dayOfMonth; i++) {
      const dStr = `${monthStr}-${String(i).padStart(2, '0')}`;
      const daySpent = foodTrans
        .filter(t => t.date === dStr)
        .reduce((s, t) => {
          const amt = (t.currency === 'NTD' || t.currency === 'TWD') ? Math.abs(Number(t.amount)) : Math.abs(Number(t.amount_idr)) / 500;
          return s + amt;
        }, 0);
      cumulativeSpent += daySpent;
      dailyFood[dStr] = daySpent;
      if (daySpent > FOOD_LIMIT) overDays++;
    }

    const buffer = (dayOfMonth * FOOD_LIMIT) - cumulativeSpent;
    const extraPerDay = remainingDays > 0 ? buffer / remainingDays : 0;
    const underDays = dayOfMonth - overDays;

    return { todayFood, buffer, extraPerDay, overDays, underDays, dayOfMonth, remainingDays, foodTrans, dailyFood, todayStr };
  }, [data]);

  // ─── Visual progress — computed from coreMetrics ────────────────────────────
  const { overBudget, progressBar, foodPct } = useMemo(() => {
    if (!coreMetrics) return { overBudget: false, progressBar: '⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜', foodPct: 0 };
    const pct = Math.min(100, (coreMetrics.todayFood / FOOD_LIMIT) * 100);
    const over = coreMetrics.todayFood > FOOD_LIMIT;
    const filled = Math.round(pct / 10);
    const bar = over
      ? '🟥🟥🟥🟥🟥🟥🟥🟥🟥🟥'
      : '🟩'.repeat(filled) + '⬜'.repeat(Math.max(0, 10 - filled));
    return { overBudget: over, progressBar: bar, foodPct: pct };
  }, [coreMetrics]);

  // ─── AI Pulse Generator ─────────────────────────────────────────────────────
  const generatePulse = useCallback(async () => {
    if (!coreMetrics) return;
    setLoading(true);
    try {
      const client = createAIClient();
      const cfg = getAIEngineConfig();

      const totalNetWorth = data.accounts.reduce((s, a) => s + (a.balance_idr || 0), 0) + 
                            data.portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
      const totalPnl = data.portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);
      
      const topHoldings = data.portfolio
        .sort((a, b) => (b.current_value_idr || 0) - (a.current_value_idr || 0))
        .slice(0, 3)
        .map(p => {
          const asset = data.assets?.find(a => a.id === p.asset_id) || {};
          const pnlPct = p.total_invested_idr > 0 ? ((p.current_value_idr / p.total_invested_idr - 1) * 100) : 0;
          return `${asset.symbol || '?'}: Rp ${Math.round(p.current_value_idr/1000000)}M (${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%)`;
        });

      const recentFoodDays = Object.entries(coreMetrics.dailyFood)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 7)
        .map(([d, a]) => `${d.split('-')[2]}: NT$${Math.round(a)}`)
        .join(', ');

      // Add randomness seed so AI doesn't repeat itself
      const seeds = ['Focus on patterns', 'Spot anomalies', 'Think like a CFO', 'Be a portfolio doctor', 'Spot hidden risks', 'Predict next week'];
      const seed = seeds[Math.floor(Math.random() * seeds.length)];
      const dayOfWeek = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date().getDay()];

      const context = `USER: Harry | Date: ${coreMetrics.todayStr} (${dayOfWeek})
NET WORTH: Rp ${Math.round(totalNetWorth).toLocaleString()} | P&L: Rp ${Math.round(totalPnl).toLocaleString()}
FOOD: NT$${Math.round(coreMetrics.todayFood)} / NT$${FOOD_LIMIT} (${Math.round(foodPct)}%) — ${overBudget ? 'OVER' : 'ON TRACK'}
BUFFER: NT$${Math.round(coreMetrics.buffer)} cumulative | Extra/day: NT$${Math.round(coreMetrics.extraPerDay)} | ${coreMetrics.remainingDays} days left
7-DAY FOOD: ${recentFoodDays}
TOP HOLDINGS: ${topHoldings.join(', ')}
ACCOUNTS: ${data.accounts.length} linked`;

      const prompt = `You are Quantfolio AI. Strategic lens: "${seed}".
Provide a Portfolio Health Score (0-100) and EXACTLY 4 ultra-concise, hyper-specific strategic insights. 

Format:
SCORE: [number]
EMOJI TOPIC: One sharp sentence. [METRIC: VALUE]
...

Rules for Insights:
1. SPECIFIC TICKERS: Jangan umum. Sebut spesifik (misal: "Sell BBCA", "Swap ADRO to ICLN").
2. TARGET PRICES: Berikan target Sell & Cut Loss spesifik (misal: "Target: 10500 | SL: 9200").
3. REASONING: Berikan 1 alasan teknis/fundamental singkat.
4. VARIETY: 1 Risk, 1 Trend, 1 Action, 1 Macro.
- Be extremely blunt and authoritative. NO markdown.

DATA:
${context}`;

      const result = await client({
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 300,
        temperature: 0.75,
      });

      // Parse score from result
      const scoreMatch = result.content.match(/SCORE:\s*(\d+)/i);
      const score = scoreMatch ? parseInt(scoreMatch[1]) : 75;
      const cleanText = result.content.replace(/SCORE:\s*\d+/i, '').trim();

      const pulseData = { 
        text: cleanText, 
        score,
        model: result.model || cfg.model || 'gpt-5-mini', 
        time: 'just now', 
        rawTs: Date.now() 
      };
      setAiInsight(pulseData);
      const currentCache = readCache() || {};
      writeCache({ ...currentCache, ...data, aiInsight: { content: cleanText, score, model: result.model, generatedAt: new Date().toISOString() } });

    } catch (e) {
      console.error('Pulse generation failed:', e);
    } finally {
      setLoading(false);
    }
  }, [coreMetrics, data, foodPct, overBudget]);

  // ─── Data fetch ─────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const [accsRes, portRes, assetsRes, txsRes] = await Promise.all([
            fetch('/api/dashboard-data?table=accounts&limit=100'),
            fetch('/api/dashboard-data?table=portfolio&limit=500'),
            fetch('/api/dashboard-data?table=investment_assets&limit=500'),
            fetch('/api/dashboard-data?table=v_transactions_idr&limit=3000&order=date&asc=true')
          ]);

          if (!accsRes.ok || !portRes.ok || !txsRes.ok) throw new Error('Data fetch failed');

          const fresh = {
            accounts: (await accsRes.json()).data || [],
            portfolio: (await portRes.json()).data || [],
            assets: (await assetsRes.json()).data || [],
            transactions: (await txsRes.json()).data || [],
          };
          setData(fresh);
          writeCache(fresh);
          break;
        } catch (e) {
          console.error(`[AIWidget] fetch error (attempt ${attempt + 1}):`, e);
          if (attempt < 2) await new Promise(r => setTimeout(r, 1500));
        }
      }
      setLoading(false);
    })();
  }, []);

  // ─── Auto-run pulse after data loaded ───────────────────────────────────────
  useEffect(() => {
    if (loading || !coreMetrics || mountReloadDone.current) return;
    mountReloadDone.current = true;
    const timer = setTimeout(() => generatePulse(), 800);
    return () => clearTimeout(timer);
  }, [loading, coreMetrics, generatePulse]);

  // ─── Helpers ────────────────────────────────────────────────────────────────
  const mask = (val) => {
    if (!isHidden) return val;
    if (typeof val === 'string' || typeof val === 'number') return String(val).replace(/\d[\d,.]*/g, '****');
    if (Array.isArray(val)) return val.map((item, i) => {
      if (typeof item === 'string') return item.replace(/\d[\d,.]*/g, '****');
      if (React.isValidElement(item)) return React.cloneElement(item, { key: i }, mask(item.props.children));
      return item;
    });
    return val;
  };

  const currentModel = aiInsight?.model || getAIEngineConfig().model || 'gpt-5-mini';

  // ─── Render AI insights as individual cards ─────────────────────────────────
  const renderInsightCards = (text) => {
    if (!text) return null;
    
    const lines = text.split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 5)
      // Clean up common AI markdown artifacts
      .map(l => l.replace(/^[-*•]\s*/, '').replace(/\*\*/g, ''));

    const cardStyles = [
      { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.12)', accent: '#f87171' }, // Warning
      { bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.12)', accent: '#34d399' }, // Positive
      { bg: 'rgba(99,102,241,0.06)', border: 'rgba(99,102,241,0.12)', accent: '#818cf8' }, // Tip
      { bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.12)', accent: '#fbbf24' },  // Amber - Macro/Hidden
    ];

    return lines.slice(0, 4).map((line, i) => {
      const style = cardStyles[i % cardStyles.length];
      
      // Parse: EMOJI TOPIC: Content [METRIC: VALUE]
      const emojiMatch = line.match(/^(\p{Emoji}(?:\p{Emoji_Modifier}|\u{FE0F}|\u{20E3}|\u{1F1E6}-\u{1F1FF})*)/u);
      const emoji = emojiMatch ? emojiMatch[0] : '';
      
      let remaining = line.replace(emoji, '').trim();
      
      // Extract Metric if exists: [ANYTHING: ANYTHING]
      const metricMatch = remaining.match(/\[([^\]]+)\]$/);
      let metric = metricMatch ? metricMatch[1] : null;
      if (metric) {
        remaining = remaining.replace(metricMatch[0], '').trim();
        // Just take the value part if it's KEY: VALUE
        if (metric.includes(':')) metric = metric.split(':')[1].trim();
      }
      
      // Split Topic: Insight
      const colonIndex = remaining.indexOf(':');
      let topic = '';
      let insight = remaining;
      
      if (colonIndex > 0 && colonIndex < 30) {
        topic = remaining.substring(0, colonIndex).trim();
        insight = remaining.substring(colonIndex + 1).trim();
      }

      return (
        <div key={i} className="insight-card" style={{
          background: style.bg,
          border: `1px solid ${style.border}`,
          borderRadius: 14,
          padding: '12px 14px',
          marginBottom: 10,
          animation: `fadeIn 0.4s ease ${i * 0.12}s both`,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.2s ease'
        }}>
          {/* Subtle background glow */}
          <div style={{ position: 'absolute', top: -10, right: -10, width: 40, height: 40, background: style.accent, filter: 'blur(30px)', opacity: 0.15, borderRadius: '50%' }}></div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))' }}>{emoji || (i === 0 ? '⚠️' : i === 1 ? '✅' : '💡')}</span>
              <span style={{ fontSize: 10, fontWeight: 900, color: style.accent, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {topic || (i === 0 ? 'Risk Alert' : i === 1 ? 'Growth Trend' : 'Strategic Tip')}
              </span>
            </div>
            {metric && (
              <div style={{ 
                padding: '3px 8px', 
                borderRadius: 6, 
                background: 'rgba(255,255,255,0.05)', 
                border: `1px solid ${style.border}`,
                color: style.accent, 
                fontSize: 9, 
                fontWeight: 900, 
                fontFamily: 'var(--font-mono, monospace)',
                boxShadow: '0 2px 5px rgba(0,0,0,0.1)'
              }}>
                {mask(metric)}
              </div>
            )}
          </div>
          
          <div style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--text-primary)', fontWeight: 500, letterSpacing: '-0.01em', position: 'relative', zIndex: 1 }}>
            {mask(insight)}
          </div>
        </div>
      );
    });
  };

  // ─── JSX ────────────────────────────────────────────────────────────────────
  return (
    <div style={{ height: '100%', position: 'relative', display: 'flex', flexDirection: 'column', boxSizing: 'border-box', borderRadius: '1.25rem', overflow: 'hidden' }}>
      {showSettings && <AIEngineSettings onClose={() => setShowSettings(false)} />}

      {/* HEADER */}
      <div style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.1)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 15px rgba(99, 102, 241, 0.3)' }}>
            <span style={{ fontSize: 16 }}>🧠</span>
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.01em' }}>Financial Pulse</div>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }}></span>
              {currentModel}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => { if (!loading && coreMetrics) { setAiInsight(null); mountReloadDone.current = false; generatePulse(); } }}
            disabled={loading || !coreMetrics}
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: 6, color: 'var(--accent)', cursor: (loading || !coreMetrics) ? 'not-allowed' : 'pointer', opacity: (loading || !coreMetrics) ? 0.5 : 1 }}
            title="Refresh Pulse"
          >
            <RefreshCw size={13} style={{ animation: loading ? 'spin 0.8s linear infinite' : 'none' }} />
          </button>
          <button onClick={() => setShowSettings(true)} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: 6, color: 'var(--text-muted)', cursor: 'pointer' }}>
            <Settings size={13} />
          </button>
        </div>
      </div>

      {/* BODY */}
      <div style={{ padding: '14px', flex: 1, overflowY: 'auto', minHeight: 0 }} className="custom-scrollbar">

        {/* Always show visuals if coreMetrics is available */}
        {coreMetrics ? (
          <>
            {/* 1️⃣ Food Budget */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }}>
              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 8, letterSpacing: '0.1em' }}>
                🍱 Food Budget — NT${FOOD_LIMIT}/day
              </div>
              <div style={{ fontSize: 14, fontFamily: 'monospace', letterSpacing: 1, marginBottom: 6 }}>
                {progressBar} <span style={{ fontSize: 11, color: overBudget ? '#ef4444' : '#10b981' }}>{Math.round(foodPct)}%</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-primary)' }}>
                Today: <b style={{ color: overBudget ? '#ef4444' : '#10b981' }}>NT${mask(Math.round(coreMetrics.todayFood))}</b>
                <span style={{ color: 'var(--text-muted)', margin: '0 6px' }}>·</span>
                Left: <b>NT${mask(Math.round(FOOD_LIMIT - coreMetrics.todayFood))}</b>
              </div>
            </div>

            {/* 2️⃣ Buffer */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }}>
              <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 8, letterSpacing: '0.1em' }}>
                🛡️ Monthly Buffer
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-primary)', marginBottom: 4 }}>
                Buffer: <b style={{ color: coreMetrics.buffer >= 0 ? '#10b981' : '#ef4444' }}>NT${mask(Math.round(coreMetrics.buffer))}</b>
                <span style={{ color: 'var(--text-muted)', margin: '0 6px' }}>·</span>
                +NT${mask(Math.round(coreMetrics.extraPerDay))}/day remaining
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                ✅ {coreMetrics.underDays} days under · ⚠️ {coreMetrics.overDays} days over
              </div>
            </div>

            {/* 3️⃣ AI Strategic Insights */}
            {loading && !aiInsight ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', background: 'rgba(255,255,255,0.02)', borderRadius: 14, color: 'var(--text-muted)', fontSize: 11 }}>
                <RefreshCw size={12} className="spin" style={{ color: 'var(--accent)' }} />
                Generating AI insights...
              </div>
            ) : aiInsight ? (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    🧠 Strategic Insights
                  </div>
                  {aiInsight.score && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 8px', borderRadius: 20, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: 8, fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.05em' }}>HEALTH</span>
                      <span style={{ fontSize: 11, fontWeight: 900, color: aiInsight.score > 70 ? '#10b981' : aiInsight.score > 40 ? '#f59e0b' : '#ef4444', fontFamily: 'var(--font-mono, monospace)' }}>{aiInsight.score}</span>
                    </div>
                  )}
                </div>
                {renderInsightCards(aiInsight.text)}
              </div>
            ) : null}
          </>
        ) : loading ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
            <RefreshCw size={24} className="spin" style={{ marginBottom: 12, color: 'var(--accent)' }} />
            <div style={{ fontSize: 12, fontWeight: 600 }}>Loading data...</div>
          </div>
        ) : (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🔮</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>No data available</div>
            <div style={{ fontSize: 11, marginTop: 4 }}>Transactions are needed to generate insights</div>
          </div>
        )}

        {aiInsight && (
          <div style={{ marginTop: 12, textAlign: 'center', fontSize: 9, color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: 10 }}>
            Updated {relTime || aiInsight.time || 'Live'}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div style={{ background: 'rgba(0,0,0,0.12)', borderTop: '1px solid rgba(255,255,255,0.05)', flexShrink: 0 }}>
        <button
          onClick={() => { if (typeof window !== 'undefined') window.location.hash = 'insights'; }}
          className="pulse-footer-btn"
          style={{ width: '100%', padding: '12px', border: 'none', background: 'none', color: 'var(--accent)', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
        >
          VIEW COMPREHENSIVE INTELLIGENCE <ChevronRight size={14} />
        </button>
      </div>

      <style jsx>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity:0; transform: translateY(12px); } to { opacity:1; transform: translateY(0); } }
        .spin { animation: spin 1s linear infinite; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 10px; }
        .pulse-footer-btn:hover { background: rgba(99, 102, 241, 0.05) !important; color: white !important; }
        .insight-card:hover { border-color: rgba(255,255,255,0.15) !important; transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
      `}</style>
    </div>
  );
}
