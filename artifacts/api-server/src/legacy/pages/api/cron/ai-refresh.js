// pages/api/cron/ai-refresh.js — Vercel cron: generate daily AI insight + store in Supabase
// Runs at 1 AM UTC daily (configured in vercel.json)
// Vercel automatically adds Authorization: Bearer <CRON_SECRET> header

import { createClient } from '@supabase/supabase-js';
import { getCopilotToken, getCopilotApiEndpoint } from '../../../lib/copilotToken';

export const config = { maxDuration: 60 };

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_FALLBACK = process.env.OPENROUTER_FALLBACK_KEY;
const OR_PRIMARY_MODEL = 'google/gemini-2.0-flash-001';
const OR_FREE_MODELS = ['stepfun/step-3.5-flash:free', 'nvidia/nemotron-3-super-120b-a12b:free'];

async function getPortfolioContext(db, userId) {
  const [accRes, portRes, txRes, fxRes] = await Promise.all([
    db.from('accounts').select('name,balance,currency').eq('user_id', userId).limit(50),
    db.from('v_portfolio_live').select('*').eq('user_id', userId).limit(200),
    db.from('v_transactions_idr').select('date,type,category,amount_idr,amount,description').eq('user_id', userId).order('date', { ascending: false }).limit(100),
    db.from('fx_rates').select('base_currency,rate').eq('quote_currency', 'IDR').order('updated_at', { ascending: false }).limit(20),
  ]);
  const accounts = accRes.data || [];
  const portfolio = portRes.data || [];
  const transactions = txRes.data || [];
  const fxRates = fxRes.data || [];
  const fxMap = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };
  fxRates.forEach(f => { const c = f.base_currency; const r = f.rate; if (c && r) fxMap[c] = r; });
  const totalCash = accounts.reduce((s, a) => s + (a.balance || 0) * (fxMap[a.currency] || 1), 0);
  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
  const totalPnl = portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);
  const returnPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;
  const netWorth = totalCash + totalValue;
  const expenses = transactions.filter(t => (t.type || '').toLowerCase() === 'outflow');
  const income = transactions.filter(t => (t.type || '').toLowerCase() === 'inflow');
  const totalExpense = expenses.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
  const totalIncome = income.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
  const expByCat = {};
  expenses.forEach(t => { const c = t.category || 'Other'; expByCat[c] = (expByCat[c] || 0) + (t.amount_idr || t.amount || 0); });
  const topExp = Object.entries(expByCat).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `${c}: Rp ${v.toLocaleString()}`).join(', ');
  const holdings = portfolio.slice(0, 15).map(p => {
    const s = p.investment_assets?.symbol || '?';
    const pnlPct = p.total_invested_idr > 0 ? ((p.current_value_idr / p.total_invested_idr - 1) * 100).toFixed(1) : '0';
    return `${s}: Rp ${(p.current_value_idr || 0).toLocaleString()} (${pnlPct >= 0 ? '+' : ''}${pnlPct}%)`;
  }).join(', ');
  const allocByType = {};
  portfolio.forEach(p => { const t = p.investment_assets?.asset_type || 'stock'; allocByType[t] = (allocByType[t] || 0) + (p.current_value_idr || 0); });
  const allocation = Object.entries(allocByType).map(([t, v]) => `${t}: ${totalValue > 0 ? (v / totalValue * 100).toFixed(0) : 0}%`).join(', ');

  return `User Financial Portfolio – ${new Date().toDateString()}

Net Worth: Rp ${netWorth.toLocaleString()}
• Cash: Rp ${totalCash.toLocaleString()} across ${accounts.length} accounts
• Investments: Rp ${totalValue.toLocaleString()} in ${portfolio.length} positions
• Return: ${returnPct >= 0 ? '+' : ''}${returnPct.toFixed(2)}% (P&L: Rp ${totalPnl.toLocaleString()})
• Allocation: ${allocation}

Holdings: ${holdings || 'No holdings'}

Monthly Cashflow:
• Income: Rp ${totalIncome.toLocaleString()}
• Expenses: Rp ${totalExpense.toLocaleString()}
• Net: Rp ${(totalIncome - totalExpense).toLocaleString()}
• Top expenses: ${topExp || 'N/A'}`;
}
async function callAI(messages) {
  // 1) Try Copilot
  const token = await getCopilotToken();
  if (token) {
    for (const m of ['gpt-4o', 'gpt-4o-mini']) {
      try {
        const res = await fetch(`${getCopilotApiEndpoint()}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, 'Editor-Version': 'vscode/1.97.2', 'Editor-Plugin-Version': 'copilot-chat/0.24.1', 'Copilot-Integration-Id': 'vscode-chat' },
          body: JSON.stringify({ model: m, messages, max_tokens: 2048, temperature: 0.7 }),
          signal: AbortSignal.timeout(50000),
        });
        if (res.ok) {
          const data = await res.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) { console.log(`✅ Cron AI via Copilot (${m})`); return { content, model: m, provider: 'copilot' }; }
        } else { console.log(`Copilot ${m}: ${res.status}`); }
      } catch (e) { console.error(`Copilot ${m}:`, e.message); }
    }
  }

  // 2) Try OpenRouter paid
  const orKey = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_FALLBACK_KEY;
  if (orKey) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${orKey}`, 'HTTP-Referer': 'https://wealth.ignatiusharry.my.id' },
        body: JSON.stringify({ model: OR_PRIMARY_MODEL, messages, max_tokens: 2048, temperature: 0.7 }),
        signal: AbortSignal.timeout(50000),
      });
      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) { console.log(`✅ Cron AI via OpenRouter (${OR_PRIMARY_MODEL})`); return { content, model: OR_PRIMARY_MODEL, provider: 'openrouter' }; }
      } else { console.log(`OpenRouter primary: ${res.status}`); }
    } catch (e) { console.error('OpenRouter primary:', e.message); }

    // 3) Free models
    for (const freeModel of OR_FREE_MODELS) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${orKey}`, 'HTTP-Referer': 'https://wealth.ignatiusharry.my.id' },
          body: JSON.stringify({ model: freeModel, messages, max_tokens: 2048, temperature: 0.7 }),
          signal: AbortSignal.timeout(50000),
        });
        if (res.ok) {
          const data = await res.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) { console.log(`✅ Cron AI via OpenRouter free (${freeModel})`); return { content, model: freeModel, provider: 'openrouter-free' }; }
        }
      } catch (e) { console.error(`OpenRouter free ${freeModel}:`, e.message); }
    }
  }

  throw new Error('All AI providers failed');
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const cronSecret = process.env.CRON_SECRET || '';
  const accessCode = process.env.DASHBOARD_ACCESS_CODE || '';
  const authHeader = req.headers['authorization'] || '';
  const isAuthorized = (cronSecret && authHeader === `Bearer ${cronSecret}`) ||
    (accessCode && authHeader === `Bearer ${accessCode}`) ||
    req.query.key === accessCode;

  if (!isAuthorized) return res.status(401).json({ error: 'Unauthorized' });

  console.log('🤖 Starting multi-user AI insight generation...');
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    
    // Fetch all unique user IDs
    const { data: usersData, error: usersErr } = await db.from('accounts').select('user_id');
    if (usersErr) throw usersErr;
    
    const userIds = [...new Set((usersData || []).map(u => u.user_id).filter(Boolean))];
    console.log(`Found ${userIds.length} users to process.`);

    const results = [];
    for (const userId of userIds) {
      try {
        console.log(`Processing user: ${userId}`);
        const portfolioContext = await getPortfolioContext(db, userId);
        const messages = [
          { role: 'system', content: "You are Quantfolio AI — a dedicated personal financial advisor. Be specific, actionable, and reference actual numbers." },
          { role: 'user', content: `${portfolioContext}\n\nGenerate a comprehensive daily portfolio intelligence report:\n1. **Portfolio Health Score** (1-10) with brief reasoning\n2. **Top 3 Risks** — specific threats and how to mitigate each\n3. **Top 3 Opportunities** — actionable plays to consider this week\n4. **Rebalancing Targets** — specific percentage shifts to optimize\n5. **Cashflow Tips** — 2-3 ways to improve monthly financial efficiency\n\nFormat using Markdown. Be direct and specific. End with:\n**🎯 Priority Action This Week:** [single most impactful action]` },
        ];

        const { content, model, provider } = await callAI(messages);
        
        await db.from('ai_insights').upsert({ 
          user_id: userId, 
          content, 
          model, 
          generated_at: new Date().toISOString() 
        });
        
        results.push({ userId, status: 'success', provider, model });
      } catch (userErr) {
        console.error(`❌ Failed for user ${userId}:`, userErr.message);
        results.push({ userId, status: 'error', error: userErr.message });
      }
    }

    return res.json({ success: true, processed: results.length, details: results });
  } catch (err) {
    console.error('❌ Daily AI generation failed:', err.message);
    return res.status(500).json({ error: err.message });
  }
}
