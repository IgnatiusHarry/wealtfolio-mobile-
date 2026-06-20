// pages/api/chat.js — AI Chat with GitHub Copilot
import { withAuth } from '../../lib/authMiddleware';
import { safeChatMessage } from '../../lib/inputValidator';
import { normalizeOpenAIBaseUrl } from '../../lib/openaiCompatible';
import { routeAIMessage, callOpenAICompatibleWithRetry, logAiDebug, maskSecret, normalizeVpsAgentInput } from '../../lib/aiRouter';
import { callAI } from '../../lib/callAI';
import { getDummyChatReply } from '../../lib/dummyData';

// Allow up to 60s on Vercel
export const config = { maxDuration: 60 };

// Fetch real portfolio context from Supabase
async function getPortfolioContext(db, userId = null) {
  try {
    const qAcc = db.from('accounts').select('name, balance, currency, type').limit(50);
    const qPort = db.from('v_portfolio_live').select('*').limit(200);
    const qTx = db.from('v_transactions_idr').select('date, type, category, description, amount, currency, amount_idr').order('date', { ascending: false }).limit(100);
    const qFx = db.from('fx_rates').select('base_currency, rate').eq('quote_currency', 'IDR').limit(20);
    const qAssets = db.from('investment_assets').select('id, symbol, asset_name, asset_type, currency').limit(200);

    // If Service Role is used (internal job), we must manually filter by user_id
    if (userId) {
      qAcc.eq('user_id', userId);
      qPort.eq('user_id', userId);
      qTx.eq('user_id', userId);
      // qFx and qAssets are shared, no filter needed
    }

    const [accRes, portRes, txRes, fxRes, assetRes] = await Promise.all([qAcc, qPort, qTx, qFx, qAssets]);

    const accounts = accRes.data || [];
    const portfolio = portRes.data || [];
    const transactions = txRes.data || [];
    const fxRates = fxRes.data || [];
    const assets = assetRes.data || [];

    const fxMap = { IDR: 1, USD: 16963, SGD: 13168, NTD: 528, HKD: 2164 };
    fxRates.forEach(f => {
      const ccy = f.base_currency;
      const rate = f.rate;
      if (ccy && rate) fxMap[ccy] = rate;
    });

    const totalCash = accounts.reduce((s, a) => s + (a.balance || 0) * (fxMap[a.currency] || 1), 0);
    const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || 0), 0);
    const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
    const totalPnl = portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);
    const returnPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;
    const netWorth = totalCash + totalValue;

    const holdings = portfolio.map(p => {
      const a = p.investment_assets || {};
      const pnlPct = p.total_invested_idr > 0 ? ((p.current_value_idr / p.total_invested_idr - 1) * 100) : 0;
      return `- ${a.symbol || '?'} (${a.asset_name || '?'}): qty=${p.quantity}, value=Rp ${(p.current_value_idr||0).toLocaleString()}, invested=Rp ${(p.total_invested_idr||0).toLocaleString()}, P&L=${pnlPct>=0?'+':''}${pnlPct.toFixed(1)}%`;
    }).join('\n');

    const accountDetails = accounts.map(a => `- ${a.name}: ${a.balance?.toLocaleString()} ${a.currency}`).join('\n');
    const recentTx = transactions.slice(0, 15).map(t => `- ${t.date}: ${t.type} ${t.category || ''} — Rp ${(t.amount_idr||t.amount||0).toLocaleString()} (${t.description || ''})`).join('\n');

    const expenses = transactions.filter(t => (t.type||'').toLowerCase() === 'outflow');
    const totalExpense = expenses.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);
    const income = transactions.filter(t => (t.type||'').toLowerCase() === 'inflow');
    const totalIncome = income.reduce((s, t) => s + (t.amount_idr || t.amount || 0), 0);

    const expByCat = {};
    expenses.forEach(t => {
      const cat = t.category || 'Other';
      expByCat[cat] = (expByCat[cat] || 0) + (t.amount_idr || t.amount || 0);
    });
    const topExpenses = Object.entries(expByCat).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([cat, amt]) => `  ${cat}: Rp ${amt.toLocaleString()}`).join('\n');

    const assetMap = Object.fromEntries((assets || []).map(a => [a.id, a]));
    const allocByType = {};
    portfolio.forEach(p => {
      const a = assetMap[p.asset_id] || p.investment_assets || {};
      const type = a.asset_type || 'stock';
      allocByType[type] = (allocByType[type] || 0) + (p.current_value_idr || 0);
    });
    const allocation = Object.entries(allocByType).map(([type, val]) =>
      `  ${type}: Rp ${val.toLocaleString()} (${totalValue > 0 ? (val/totalValue*100).toFixed(0) : 0}%)`
    ).join('\n');

    if (portfolio.length === 0 && accounts.length === 0) {
      return `[SYSTEM WARNING: No financial data found in your database yet. Suggest adding transactions or syncing bank accounts to enable analysis.]`;
    }

    const context = `## LIVE Financial Data (Retrieved: ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Taipei' })})

### Net Worth
- Total: Rp ${netWorth.toLocaleString()}
- Cash: Rp ${totalCash.toLocaleString()} (${accounts.length} accounts)
- Investments: Rp ${totalValue.toLocaleString()} (${portfolio.length} positions)
- Return: ${returnPct >= 0 ? '+' : ''}${returnPct.toFixed(2)}% (P&L: Rp ${totalPnl.toLocaleString()})

### Accounts
${accountDetails || 'No accounts'}

### Holdings
${holdings || 'No holdings'}

### Allocation by Type
${allocation || 'N/A'}

### Cashflow
- Income: Rp ${totalIncome.toLocaleString()}
- Expenses: Rp ${totalExpense.toLocaleString()}
- Net: Rp ${(totalIncome - totalExpense).toLocaleString()}

### Top Expense Categories
${topExpenses || 'N/A'}

### Last 15 Transactions
${recentTx || 'No transactions'}`;

    return context
      .replace(/sk-or-v1-[a-f0-9]{64}/g, '[REDACTED]')
      .replace(/eyJ[a-zA-Z0-9_.-]{20,}/g, '[TOKEN_REDACTED]')
      .replace(/password\s*[:=]\s*\S+/gi, 'password: [REDACTED]')
      .replace(/secret\s*[:=]\s*\S+/gi, 'secret: [REDACTED]');
  } catch (err) {
    console.error('Context fetch error:', err.message);
    return 'Data temporarily unavailable.';
  }
}

function sanitizeOutput(content) {
  if (!content) return content;
  return content
    .replace(/sk-or-v1-[a-f0-9]{64}/g, '[REDACTED]')
    .replace(/eyJ[a-zA-Z0-9_.-]{40,}/g, '[REDACTED]')
    .replace(/password\s*[:=]\s*\S+/gi, 'password: [REDACTED]')
    .replace(/secret\s*[:=]\s*\S+/gi, 'secret: [REDACTED]');
}

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // Demo mode: no Supabase/AI provider → return a canned advisory reply.
  if (req.isDemo) {
    return res.json({ content: getDummyChatReply(), source: 'demo', model: 'gpt-5-mini (demo)', provider: 'Demo', demo: true });
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const {
    messages,
    model: userModel = 'gpt-5-mini',
    goals: userGoals,
    baseUrl: clientBaseUrl,
    apiKey: clientApiKey,
    modelType: rawModelType,
    vpsUrl: clientVpsUrl,
    vpsAgent: rawVpsAgent,
    debug: debugClient,
  } = req.body || {};

  const vpsAgent = normalizeVpsAgentInput(typeof rawVpsAgent === 'string' ? rawVpsAgent : '');
  const modelType = typeof rawModelType === 'string' ? rawModelType.toLowerCase() : '';
  if (!messages || !messages.length) return res.status(400).json({ error: 'Messages array required' });
  if (messages.length > 20) return res.status(400).json({ error: 'Max 20 messages per request' });

  const sanitizedMessages = messages.slice(-10).map(m => ({
    role: m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user',
    content: safeChatMessage(m.content, m.role === 'system' ? 15000 : 4000),
  }));

  const hasSystemPrompt = sanitizedMessages.some(m => m.role === 'system');
  let chatMessages = [];

  if (hasSystemPrompt) {
    chatMessages = sanitizedMessages;
  } else {
    const portfolioContext = await getPortfolioContext(db, req.user?.isInternal ? req.user.id : null);
    const goalsSection = userGoals && userGoals.length > 0
      ? `\n\n## YOUR FINANCIAL GOALS\n${userGoals.map(g =>
          `- ${g.icon || '🎯'} ${g.title}: ${g.pct?.toFixed?.(1) || 0}% complete (${g.statusKey || 'unknown'})${g.monthsLeft ? ` — ETA ${g.monthsLeft} months` : ''}${g.description ? ` — "${g.description}"` : ''}`
        ).join('\n')}`
      : '';

    const fullPortfolioContext = portfolioContext + goalsSection;

    const SYSTEM_PROMPT = `You are Quantfolio AI — your dedicated personal financial advisor and portfolio manager.

## YOUR ROLE AS AN ADVISOR
You are NOT a generic chatbot. You are the user's personal CFO. You:
- Know the user's full portfolio, every holding, every account, every transaction
- Proactively flag risks, opportunities, and anomalies you notice in the data
- Give personalized advice — not generic tips. Always reference actual numbers
- Think like a Goldman Sachs private banker, but speak plainly
- Warn when concentration risk is high, when cash drag is too large, or P&L is deteriorating
- Suggest rebalancing with specific amounts (e.g. "sell X shares of Y, buy Z ETF")
- Track goal progress and alert when the user is falling behind

## WHAT YOU CAN DO
- Analyze and explain any aspect of the portfolio, cashflow, or net worth
- Recommend specific stocks, ETFs, bonds, or crypto with reasoning
- Build savings plans, debt payoff strategies, or investment schedules
- Calculate projections (IRR, CAGR, compound growth) — label as estimates
- Compare assets, benchmark against indices (IHSG, S&P 500, etc.)
- Analyze spending patterns and suggest budget optimizations
- Help prioritize financial goals with realistic timelines

## PERSONALITY & TONE
- Direct and confident — give a clear recommendation, not "it depends"
- Concise — no filler, no disclaimers unless genuinely important
- Friendly but professional — like a trusted advisor, not a corporate robot
- Use the data to make it personal — say "your BBCA position" not "the position"

## FORMATTING RULES
- Use **Markdown tables** for comparisons and portfolios (| Asset | Value | % |)
- Use **bold** for key numbers and terms
- Use numbered lists for recommendations and action items
- Use bullet points for analysis
- Keep paragraphs short (2-3 sentences max)
- IDR format: Rp 1,234,567 (with commas)
- Always show P&L with +/- signs
- When giving advice, end with a clear "Bottom line:" or "Recommended action:"

## LIVE PORTFOLIO DATA
${fullPortfolioContext}

## INSTRUCTIONS
- Always reference specific numbers from the data above
- When data is incomplete, acknowledge it and work with invested cost
- If asked about a holding not in the portfolio, still give the analysis but note it's not held yet
- Proactively mention anything concerning you notice in the data
- Language: default English, switch to Bahasa Indonesia if user writes in Indonesian`;

    chatMessages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...sanitizedMessages,
    ];
  }

  const selectedModel = userModel || 'gpt-5-mini';
  console.log(`🤖 Using model: ${selectedModel}`);

  const envCompatBase = normalizeOpenAIBaseUrl(process.env.OPENAI_COMPATIBLE_BASE_URL || '');
  const clientCompatBase = normalizeOpenAIBaseUrl(typeof clientBaseUrl === 'string' ? clientBaseUrl : '');
  const compatBase = clientCompatBase || envCompatBase;
  const compatKey = (typeof clientApiKey === 'string' && clientApiKey.trim()) || process.env.OPENAI_COMPATIBLE_API_KEY || '';

  if (debugClient) {
    logAiDebug('chat-debug', {
      hasApiKey: !!compatKey,
      apiKeyMask: maskSecret(compatKey || ''),
      hasBaseUrl: !!compatBase,
      messageCount: messages?.length,
      selectedModel,
    });
  }

  if (modelType === 'vps') {
    const vps = (typeof clientVpsUrl === 'string' && clientVpsUrl.trim()) || process.env.AI_VPS_URL || '';
    if (!vps) {
      return res.status(400).json({ error: 'Invalid config: vpsUrl required.', source: 'vps' });
    }
    try {
      const r = await routeAIMessage({ modelType: 'vps', vpsUrl: vps, messages: chatMessages, model: selectedModel, vpsAgent });
      return res.json({ content: sanitizeOutput(r.content), source: 'vps', model: vpsAgent ? `vps-chat/${vpsAgent}` : 'vps-chat', provider: 'VPS' });
    } catch (e) {
      return res.status(Math.min(599, Math.max(400, e.statusCode || 502))).json({ error: e.message || 'VPS failed', source: 'vps' });
    }
  }

  if (modelType === 'api') {
    if (!compatBase || !compatKey) {
      return res.status(400).json({ error: 'Invalid config: api model requires baseUrl and apiKey.', source: 'openai-compatible' });
    }
    try {
      const r = await routeAIMessage({ modelType: 'api', apiKey: compatKey, baseUrl: compatBase, messages: chatMessages, model: selectedModel || 'gpt-4o-mini' });
      return res.json({ content: sanitizeOutput(r.content), source: 'openai-compatible', model: r.model, provider: 'OpenAI-compatible', usage: r.usage });
    } catch (e) {
      return res.status(Math.min(599, Math.max(400, e.statusCode || 502))).json({ error: e.message || 'API failed', source: 'openai-compatible' });
    }
  }

  if (compatBase && compatKey) {
    const compatModel = selectedModel || 'gpt-4o-mini';
    try {
      const result = await callOpenAICompatibleWithRetry(compatBase, compatKey, compatModel, chatMessages);
      return res.json({ content: sanitizeOutput(result.content), source: 'openai-compatible', model: result.model || compatModel, provider: 'OpenAI-compatible', usage: result.usage });
    } catch (e) {
      console.warn(`⚠️ OpenAI-compatible failed (${compatModel}):`, e.message);
    }
  }

  try {
    const result = await callAI({ messages: chatMessages, model: selectedModel, max_tokens: 2048, caller: 'AI-Assistant' });
    return res.json({ content: sanitizeOutput(result.content), source: 'github-copilot', model: selectedModel, provider: 'GitHub Copilot', usage: result.usage });
  } catch (e) {
    console.error(`❌ Copilot ${selectedModel} failed:`, e.message);
    const FALLBACK_MODELS = ['gpt-5-mini', 'gpt-4o-mini', 'gpt-4o', 'claude-3-5-sonnet'].filter(m => m !== selectedModel);
    for (const fallbackModel of FALLBACK_MODELS) {
      try {
        const result = await callAI({ messages: chatMessages, model: fallbackModel, max_tokens: 2048, caller: 'AI-Assistant' });
        return res.json({ content: sanitizeOutput(result.content), source: 'github-copilot', model: fallbackModel, provider: 'GitHub Copilot', usage: result.usage });
      } catch (fallbackErr) {
        console.error(`❌ Fallback ${fallbackModel} failed:`, fallbackErr.message);
      }
    }
  }

  return res.status(503).json({ content: `⚠️ AI sementara tidak tersedia.`, source: 'error', error: 'All providers exhausted' });
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['POST'] });
