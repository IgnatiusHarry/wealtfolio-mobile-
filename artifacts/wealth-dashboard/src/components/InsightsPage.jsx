import { useState, useEffect, useRef } from 'react';
import {
  Home, UtensilsCrossed, Car, ShoppingBag, Gift, HeartPulse,
  Zap, CreditCard, HelpCircle, Coffee, ChevronDown
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import PrivacyText from "./PrivacyText";
import GaugeChart from './GaugeChart';
import AreaChart from './AreaChart';
import AdvancedAllocationChart from './AdvancedAllocationChart';
import TreemapChart from './TreemapChart';
import WaterfallChart from './WaterfallChart';
import { useSettings } from '../lib/settings';
import SparkLine from './SparkLine';
import { formatMoney, FALLBACK_RATES_IDR } from '../lib/settings';
import { getAIModel, getAIEngineConfig, createAIClient } from '../lib/aiEngineConfig';

import DateFilter, { getPeriodDates } from './DateFilter';

// Renders AI response markdown as styled JSX matching the site theme
function renderAIMarkdown(text, privacyActive = false) {
  if (!text) return null;

  const isDark = typeof window !== 'undefined' && document.documentElement.classList.contains('dark');

  const colors = {
    heading1: 'var(--accent)',
    heading2: 'var(--accent-yellow)',
    heading3: 'var(--text-primary)',
    positive: 'var(--accent-green)',
    negative: 'var(--accent-red)',
    neutral: 'var(--accent-yellow)',
    text: 'var(--text-secondary)',
    muted: 'var(--text-muted)',
    border: 'var(--border-color)',
    cardBg: 'var(--card-bg, hsla(0,0%,100%,0.03))',
    tagBg: 'hsla(38,95%,50%,0.08)',
    tagBorder: 'hsla(38,95%,50%,0.25)',
    addColor: 'var(--accent-green)',
    reduceColor: 'var(--accent-red)',
    holdColor: 'var(--accent-yellow)',
  };

  function getActionColor(text) {
    if (!text) return colors.text;
    if (/add|buy|increase|\+/i.test(text)) return colors.addColor;
    if (/reduce|sell|decrease|trim/i.test(text)) return colors.reduceColor;
    if (/hold|maintain|keep/i.test(text)) return colors.holdColor;
    return colors.text;
  }

  function renderInline(str) {
    if (!str) return str;

    // Mask numbers if privacy mode is active
    let processed = str;
    if (privacyActive) {
      processed = processed.replace(/\d[\d,.]*/g, '****');
    }

    const parts = processed.split(/(\*\*[^*\n]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const inner = part.slice(2, -2);
        const isPos = /\+|gain|profit|opportunit|buy|add|increase|grow/i.test(inner);
        const isNeg = /risk|loss|reduce|sell|decrease|danger|warning|caution/i.test(inner);
        const color = isPos ? colors.positive : isNeg ? colors.negative : colors.neutral;
        return <strong key={idx} style={{ color, fontWeight: 700 }}>{inner}</strong>;
      }
      return part;
    });
  }

  const lines = text.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed === '' || /^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) { i++; continue; }

    // H1 — Executive Summary / Main Title
    if (trimmed.startsWith('# ')) {
      elements.push(
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 12, paddingBottom: 8, borderBottom: '2px solid var(--accent-yellow)' }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: colors.heading1, letterSpacing: '-0.01em' }}>
            {trimmed.slice(2).replace(/\*\*/g, '')}
          </div>
        </div>
      );
      i++; continue;
    }

    // H2 — Section Headers
    if (trimmed.startsWith('## ')) {
      const label = trimmed.slice(3).replace(/\*\*/g, '');
      elements.push(
        <div key={i} style={{ marginTop: 20, marginBottom: 8 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', background: colors.tagBg, border: `1px solid ${colors.tagBorder}`, borderRadius: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: colors.heading2, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{label}</span>
          </div>
        </div>
      );
      i++; continue;
    }

    // H3 — Subsection
    if (trimmed.startsWith('### ') || trimmed.startsWith('#### ')) {
      elements.push(
        <div key={i} style={{ fontSize: 11, fontWeight: 700, color: colors.heading3, marginTop: 12, marginBottom: 4, paddingLeft: 8, borderLeft: '2px solid var(--accent-yellow)' }}>
          {trimmed.replace(/^#{3,}\s*/, '').replace(/\*\*/g, '')}
        </div>
      );
      i++; continue;
    }

    // Table — Professional styled
    if (trimmed.startsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { tableLines.push(lines[i].trim()); i++; }
      const parseRow = row => row.split('|').slice(1, -1).map(c => c.trim());
      if (tableLines.length >= 2) {
        const headerCols = parseRow(tableLines[0]);
        const bodyRows = tableLines.slice(2).filter(l => l.startsWith('|') && !/^[|\-: ]+$/.test(l));
        elements.push(
          <div key={`tbl-${i}`} style={{ overflowX: 'auto', marginTop: 12, marginBottom: 12, borderRadius: 8, border: '1px solid var(--border-color)', boxShadow: '0 1px 4px hsla(0,0%,0%,0.06)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ background: 'hsla(38,95%,50%,0.06)' }}>
                  {headerCols.map((col, ci) => (
                    <th key={ci} style={{ padding: '8px 12px', textAlign: ci === 0 ? 'left' : 'right', borderBottom: '1px solid hsla(38,95%,50%,0.3)', color: colors.heading2, fontWeight: 700, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
                      {col.replace(/\*\*/g, '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, ri) => {
                  const cols = parseRow(row);
                  const actionCol = cols[cols.length - 1] || '';
                  const actionColor = getActionColor(actionCol);
                  return (
                    <tr key={ri} style={{ borderBottom: ri < bodyRows.length - 1 ? '1px solid var(--border-color)' : 'none', transition: 'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'hsla(38,95%,50%,0.03)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      {cols.map((col, ci) => {
                        const isAction = ci === cols.length - 1;
                        const isFirst = ci === 0;
                        return (
                          <td key={ci} style={{
                            padding: '7px 12px',
                            textAlign: isFirst ? 'left' : 'right',
                            color: isAction ? actionColor : isFirst ? colors.text : colors.muted,
                            fontWeight: isFirst ? 600 : isAction ? 700 : 400,
                            fontSize: 11,
                            fontFamily: isFirst ? 'inherit' : 'monospace',
                            verticalAlign: 'middle',
                          }}>
                            {renderInline(col)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Priority Action block
    if (/priority action/i.test(trimmed) || (trimmed.includes('🎯') && !trimmed.startsWith('###'))) {
      const actionText = trimmed
        .replace(/^\*?\*?🎯?\s*Priority Action\s*(This Week)?\s*[:\-]?\*?\*?\s*/i, '')
        .replace(/^\*\*/, '').replace(/\*\*$/, '');
      elements.push(
        <div key={i} style={{ marginTop: 16, marginBottom: 8, padding: '12px 16px', background: 'hsla(38,95%,50%,0.07)', border: '1px solid hsla(38,95%,50%,0.3)', borderLeft: '4px solid var(--accent-yellow)', borderRadius: '0 8px 8px 0' }}>
          <div style={{ fontSize: 9, fontWeight: 700, color: colors.heading2, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 5 }}>🎯 Priority Action This Week</div>
          <div style={{ color: colors.text, fontSize: 11, lineHeight: 1.7, fontWeight: 500 }}>{renderInline(actionText)}</div>
        </div>
      );
      i++; continue;
    }

    // Executive Summary / Score box
    if (/score.*\/10|health score/i.test(trimmed)) {
      elements.push(
        <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px', background: 'hsla(142,71%,45%,0.1)', border: '1px solid hsla(142,71%,45%,0.3)', borderRadius: 20, marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: colors.positive }}>{trimmed.replace(/\*\*/g, '')}</span>
        </div>
      );
      i++; continue;
    }

    // Bullet list
    if (/^[-*•]\s/.test(trimmed)) {
      const bullets = [];
      while (i < lines.length && /^[-*•]\s/.test(lines[i].trim())) {
        bullets.push(lines[i].trim().replace(/^[-*•]\s/, ''));
        i++;
      }
      elements.push(
        <div key={`ul-${i}`} style={{ margin: '6px 0 8px 0' }}>
          {bullets.map((b, bi) => (
            <div key={bi} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 5, paddingLeft: 4 }}>
              <span style={{ marginTop: 7, flexShrink: 0, width: 5, height: 5, borderRadius: '50%', background: colors.neutral, display: 'inline-block', opacity: 0.8 }} />
              <span style={{ color: colors.text, fontSize: 11, lineHeight: 1.7 }}>{renderInline(b)}</span>
            </div>
          ))}
        </div>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
        const match = lines[i].trim().match(/^(\d+)\.\s(.*)/);
        items.push({ n: match ? parseInt(match[1], 10) : items.length + 1, text: match ? match[2] : lines[i].trim() });
        i++;
      }
      elements.push(
        <div key={`ol-${i}`} style={{ margin: '6px 0 10px 0' }}>
          {items.map((item, ii) => (
            <div key={ii} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 7, padding: '6px 10px', background: 'hsla(0,0%,50%,0.03)', borderRadius: 6 }}>
              <span style={{ color: colors.heading2, fontWeight: 800, fontSize: 10, minWidth: 18, flexShrink: 0, fontFamily: 'monospace', paddingTop: 2, textAlign: 'right' }}>{item.n}.</span>
              <span style={{ color: colors.text, fontSize: 11, lineHeight: 1.7 }}>{renderInline(item.text)}</span>
            </div>
          ))}
        </div>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={i} style={{ color: colors.text, fontSize: 11, lineHeight: 1.75, margin: '2px 0 6px 0' }}>
        {renderInline(trimmed)}
      </p>
    );
    i++;
  }

  return <div style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>{elements}</div>;
}

export default function InsightsPage() {
  const { currency, settings } = useSettings();
  const [portfolio, setPortfolio] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [assets, setAssets] = useState([]);
  const [fxRates, setFxRates] = useState(FALLBACK_RATES_IDR);
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [tab, setTab] = useState('overview');
  const [selectedCat, setSelectedCat] = useState(null);
  const [spendFilterPeriod, setSpendFilterPeriod] = useState('6M');
  const [spendFilterDates, setSpendFilterDates] = useState(getPeriodDates('6M'));
  const [fxLive, setFxLive] = useState({});
  const [aiGeneratedAt, setAiGeneratedAt] = useState(null);
  const [aiGeneratedModel, setAiGeneratedModel] = useState(null);
  const [aiBackground, setAiBackground] = useState(false);
  const aiInitRef = useRef(false);
  const prevModelRef = useRef(null);
  const privacyActive = settings.privacyMode;

  // Sync state... (rest of the code)

  // Money formatter using base currency
  const fmt = (valueIDR) => formatMoney(valueIDR, currency, fxRates);
  const [hoveredDay, setHoveredDay] = useState(null);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const [pricesRes, tRes, fxLiveRes, accRes, portRes, asRes] = await Promise.all([
        fetch('/api/prices'),
        fetch(`/api/dashboard-data?table=v_transactions_idr&limit=2000&order=date&asc=false&t=${Date.now()}`),
        fetch('/api/fx-live'),
        fetch('/api/dashboard-data?table=accounts&limit=100'),
        fetch('/api/dashboard-data?table=portfolio&limit=500'),
        fetch('/api/dashboard-data?table=investment_assets&limit=500'),
      ]);

      const pricesData = pricesRes.ok ? await pricesRes.json() : null;
      const tData = tRes.ok ? await tRes.json() : null;
      const fxLiveData = fxLiveRes.ok ? await fxLiveRes.json() : null;

      const accData = accRes.ok ? (await accRes.json()).data || [] : [];
      const portRawData = portRes.ok ? (await portRes.json()).data || [] : [];
      const asData = asRes.ok ? (await asRes.json()).data || [] : [];

      if (fxLiveData?.rates) setFxLive(fxLiveData.rates);

      // Merge price data with raw portfolio data if available
      const portfolioData = pricesData?.portfolio || portRawData;
      const txData = tData?.data || [];

      setPortfolio(portfolioData);
      setTransactions(txData);
      setAccounts(accData);
      setAssets(asData);


      if (pricesData?.fxRates) {
        setFxRates({ IDR: 1, ...pricesData.fxRates });
      }
    } catch (e) {
      console.error('InsightsPage load error:', e);
    }
    finally { setLoading(false); }
  };

  // --- Calculations ---
  const assetMap = Object.fromEntries(assets.map(a => [a.id, a]));
  const totalValue = portfolio.reduce((s, p) => s + (p.current_value_idr || p.total_invested_idr || 0), 0);
  const totalInvested = portfolio.reduce((s, p) => s + (p.total_invested_idr || 0), 0);
  const totalPnl = portfolio.reduce((s, p) => s + (p.unrealized_pnl_idr || 0), 0);
  const totalCash = accounts.reduce((s, a) => {
    const rate = fxRates[a.currency] || 1;
    return s + (a.balance || 0) * rate;
  }, 0);
  const netWorth = totalValue + totalCash;
  const returnPct = totalInvested > 0 ? ((totalValue / totalInvested - 1) * 100) : 0;

  // Treemap data
  const treemapData = portfolio.map(p => {
    const asset = assetMap[p.asset_id] || {};
    const val = p.current_value_idr || 0;
    const name = p.symbol || p.asset_name || asset.symbol || asset.asset || asset.asset_name || '?';
    return {
      name,
      value: netWorth > 0 ? (val / netWorth * 100) : 0,
    };
  }).filter(d => d.value > 0).sort((a, b) => b.value - a.value);

  // Allocation by type — use p.asset_type from v_portfolio_live directly (most accurate)
  const allocByType = {};
  portfolio.forEach(p => {
    // Prioritize: portfolio row direct field > assetMap fallback > 'Other'
    const asset = assetMap[p.asset_id] || {};
    const type = p.asset_type || asset.asset_type || 'Other';
    if (!allocByType[type]) allocByType[type] = 0;
    allocByType[type] += p.current_value_idr || p.total_invested_idr || 0;
  });


  // Currency exposure — includes both cash accounts AND portfolio holdings
  const currExposure = {};
  accounts.forEach(a => {
    const curr = a.currency || 'IDR';
    const rate = fxRates[curr] || 1;
    if (!currExposure[curr]) currExposure[curr] = 0;
    currExposure[curr] += (a.balance || 0) * rate;
  });
  portfolio.forEach(p => {
    const asset = assetMap[p.asset_id] || {};
    const curr = asset.currency || 'IDR';
    if (!currExposure[curr]) currExposure[curr] = 0;
    currExposure[curr] += p.current_value_idr || p.total_invested_idr || 0;
  });

  // Diversification score (Herfindahl index — normalized weights 0-1)
  const hhi = treemapData.reduce((s, d) => s + Math.pow(d.value / 100, 2), 0);
  const diversScore = Math.max(0, Math.round((1 - hhi) * 100));

  const isTransferOrExchange = (t) =>
    t.transfer_id ||
    ['TRANSFER', 'CURRENCY EXCHANGE', 'MUTASI', 'INVESTMENT'].includes((t.category || '').toUpperCase()) ||
    (t.type || '').toUpperCase() === 'TRANSFER';

  const expenses = transactions.filter(t =>
    ['outflow', 'expense'].includes((t.type || '').toLowerCase()) &&
    !isTransferOrExchange(t) &&
    (t.date && t.date >= spendFilterDates.startDate && t.date <= spendFilterDates.endDate));
  const income = transactions.filter(t =>
    ['inflow', 'income'].includes((t.type || '').toLowerCase()) &&
    !isTransferOrExchange(t) &&
    (t.date && t.date >= spendFilterDates.startDate && t.date <= spendFilterDates.endDate));
  const totalExpense = expenses.reduce((s, t) => s + (Number(t.amount_idr) || Number(t.amount) || 0), 0);
  const totalIncome = income.reduce((s, t) => s + (Number(t.amount_idr) || Number(t.amount) || 0), 0);



  // Monthly trend
  const monthlyData = {};
  transactions.forEach(t => {
    const m = t.date ? t.date.substring(0, 7) : null;
    if (!m) return;
    if (!monthlyData[m]) monthlyData[m] = { month: m, income: 0, expense: 0 };
    const type = (t.type || '').toLowerCase();
    const isInc = ['inflow', 'income'].includes(type);
    const isExp = ['outflow', 'expense'].includes(type);
    if (isInc && !isTransferOrExchange(t)) monthlyData[m].income += Number(t.amount_idr) || Number(t.amount) || 0;
    if (isExp && !isTransferOrExchange(t)) monthlyData[m].expense += Number(t.amount_idr) || Number(t.amount) || 0;

  });
  const trendData = Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);

  // Expense by category (with transactions)
  const expByCat = {};
  expenses.forEach(t => {
    const cat = t.category || 'Other';
    if (!expByCat[cat]) expByCat[cat] = { category: cat, total: 0, transactions: [] };
    expByCat[cat].total += Number(t.amount_idr) || Number(t.amount) || 0;

    expByCat[cat].transactions.push(t);
  });
  const topExp = Object.values(expByCat).sort((a, b) => b.total - a.total).slice(0, 8);

  // Daily spending (based on filter period) with category breakdown
  const dailyData = {};
  const spendStart = new Date(spendFilterDates.startDate);
  const spendEnd = new Date(spendFilterDates.endDate);
  for (let d = new Date(spendStart); d <= spendEnd;) {
    const key = d.toISOString().substring(0, 10);
    dailyData[key] = { date: key, amount: 0, transactions: [], byCategory: {} };
    d.setDate(d.getDate() + 1);
  }
  expenses.forEach(t => {
    if (!t.date) return;
    const key = t.date.substring(0, 10);
    if (dailyData[key]) {
      const amt = Number(t.amount_idr) || Number(t.amount) || 0;

      const cat = t.category || 'Other';
      dailyData[key].amount += amt;
      dailyData[key].transactions.push(t);
      if (!dailyData[key].byCategory[cat]) {
        dailyData[key].byCategory[cat] = 0;
      }
      dailyData[key].byCategory[cat] += amt;
    }
  });
  const dailyArr = Object.values(dailyData);
  const maxDaily = Math.max(...dailyArr.map(d => d.amount), 1);

  // Get all unique categories for color coding
  const allCategories = [...new Set(expenses.map(t => t.category || 'Other'))];
  const categoryColors = {
    'FOOD': '#f59e0b',
    'SHOPPING': '#8b5cf6',
    'TRANSPORT': '#06b6d4',
    'ENTERTAINMENT': '#ec4899',
    'UTILITIES': '#10b981',
    'HEALTH': '#ef4444',
    'EDUCATION': '#3b82f6',
    'OTHER': '#6b7280',
  };
  const getCatColor = (cat) => categoryColors[cat?.toUpperCase()] || '#9ca3af';

  // Waterfall data: income → each category
  const waterfallData = [
    { label: 'Income', value: totalIncome, type: 'income' },
    ...topExp.slice(0, 6).map(e => ({ label: e.category, value: -e.total, type: 'expense' })),
    { label: 'Net', value: totalIncome - totalExpense, type: 'net' },
  ];

  // Risk metrics
  const concentrationRisk = treemapData[0]?.value || 0;
  const foreignExposure = (currExposure.USD || 0) + (currExposure.SGD || 0) + (currExposure.NTD || 0) + (currExposure.HKD || 0);
  const foreignPct = totalValue > 0 ? (foreignExposure / totalValue * 100) : 0;
  const cashBuffer = totalExpense > 0 ? (totalCash / totalExpense * 12) : 999;
  const riskScore = Math.max(0, 100 - (concentrationRisk > 50 ? 20 : 0) - (foreignPct > 40 ? 15 : 0) - (portfolio.length < 3 ? 20 : 0) - (cashBuffer < 3 ? 15 : 0));

  // --- AI caching helpers ---
  const AI_CACHE_KEY = 'ai_insight_v1';
  const getCachedInsight = () => {
    try {
      const raw = localStorage.getItem(AI_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };
  const saveCachedInsight = (content, model) => {
    try {
      localStorage.setItem(AI_CACHE_KEY, JSON.stringify({ content, model, generatedAt: new Date().toISOString() }));
    } catch { }
  };
  const timeAgo = (iso) => {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const h = Math.floor(diffMs / 3600000);
    const m = Math.floor(diffMs / 60000);
    if (h > 48) return `${Math.floor(h / 24)}d ago`;
    if (h > 0) return `${h}h ago`;
    return `${m || 1}m ago`;
  };

  // Load cached insight after portfolio data loads; auto-refresh if stale or model changed
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (loading || aiInitRef.current) return;
    aiInitRef.current = true;

    // Check for cached AI insight
    fetch('/api/ai-insights')
      .then(r => r.json())
      .then(j => {
        if (j.cached) {
          setAiInsight(j.content);
          setAiGeneratedModel(j.model);
          setAiGeneratedAt(j.generatedAt);

          // Auto-refresh in background ONLY if older than 12h
          const ageH = (Date.now() - new Date(j.generatedAt).getTime()) / 3600000;
          if (ageH > 12) generateAI(true);
        } else {
          // No cache found, trigger fresh generation
          generateAI(false);
        }
      })
      .catch(() => {
        // Fallback to local cache if server fails
        const local = getCachedInsight();
        if (local) {
          setAiInsight(local.content);
          setAiGeneratedModel(local.model);
          setAiGeneratedAt(local.generatedAt);
        } else {
          generateAI(false);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Re-analyze when selected model changes in Settings
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const config = getAIEngineConfig();
    const model = config.model === 'auto' ? 'gpt-5-mini' : config.model;
    if (prevModelRef.current !== null && prevModelRef.current !== model && !loading && aiInitRef.current) {
      generateAI(true); // background re-analyze with new model
    }
    prevModelRef.current = model;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.aiModel]);

  // --- AI Analysis ---
  const generateAI = async (background = false) => {
    if (background) {
      setAiBackground(true);
    } else {
      setAiLoading(true);
      if (!aiInsight) setAiInsight('🔄 Analyzing your portfolio...');
    }

    let selectedModel = 'gpt-5-mini';
    try {
      const client = createAIClient();
      selectedModel = getAIModel() || settings?.aiModel || 'gpt-5-mini';

      const allocDenom = totalValue > 0 ? totalValue : (netWorth > 0 ? netWorth : 1);
      const currDenom = Object.values(currExposure).reduce((s, v) => s + (v || 0), 0) || 1;

      const context = ` Harry Financial Intelligence Context:
- Net Worth: Rp ${netWorth.toLocaleString()}
- Cash: Rp ${totalCash.toLocaleString()}
- Invested: Rp ${totalValue.toLocaleString()}
- P&L: Rp ${totalPnl.toLocaleString()} (${returnPct.toFixed(2)}%)
- Distribution (Type): ${Object.entries(allocByType).map(([t, v]) => `${t}: Rp ${Number(v).toLocaleString()}`).join(', ')}
- Distribution (Currency): ${Object.entries(currExposure).map(([c, v]) => `${c}: Rp ${Number(v).toLocaleString()}`).join(', ')}
- Holdings: ${portfolio.map(p => `${p.symbol || p.asset_name}: Rp ${(p.current_value_idr || 0).toLocaleString()}`).join(', ')}

STRATEGIC INSTRUCTION:
Provide a MASSIVE, DETAILED, and COMPREHENSIVE Financial Intelligence Report.
Expectation: High-level corporate CFO tone.

MANDATORY SECTIONS:
1. ### 🏢 STRATEGIC EXECUTIVE SUMMARY: Holistic health check and macro-score (1-100).
2. ### 📊 SECTORAL CONCENTRATION MATRIX: Technical breakdown of asset allocation.
3. ### 📈 HOLDINGS DYNAMICS & AUDIT: Deep-dive into top performing and lagging holdings.
4. ### 🛡️ MULTI-DIMENSIONAL RISK PROFILE: Mapping market, sector, and currency headwinds.
5. ### 🏗️ WEALTH ARCHITECTURE REBALANCING: Exact actions to take (Buy, Sell, Re-allocate).
6. ### 🎯 30-DAY STRATEGIC CHECKLIST: Concrete steps for the coming month.
7. ### 💸 TAX & FEE EFFICIENCY OPTIMIZATION: Strategy to improve net yield.
8. ### 💡 GLOBAL MARKET OPPORTUNITIES: 3 High-conviction ideas based on profile.

RULES:
- Be EXTREMELY LONG-FORM AND DETAILED.
- Use professional Markdown sub-headers (###).
- Use Markdown Tables for numerical comparisons.
- Authoritative, strategic, and data-backed tone.`;

      // Use the server-side AI Intelligence endpoint (handles context + VPS proxy)
      const response = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: selectedModel }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${response.status}`);
      }

      const result = await response.json();
      setAiInsight(result.content);
      setAiGeneratedModel(result.model);
      setAiGeneratedAt(result.generatedAt || new Date().toISOString());
      saveCachedInsight(result.content, result.model);
    } catch (e) {
      console.error('AI Analysis failed:', e);
      setAiInsight(`❌ Analysis request failed (${selectedModel}): ${e.message}\n\nPlease check your AI provider setting or refresh to try again.`);
    } finally {
      setAiLoading(false);
      setAiBackground(false);
    }
  };

  if (loading) return <div className="card text-center p-6 text-muted">
    <div className="font-mono text-xs font-bold uppercase tracking-wide">Loading Intelligence...</div>
  </div>;

  const tabs = [
    { id: 'overview', label: 'Command Center' },
    { id: 'spending', label: 'Spending' },
    { id: 'risk', label: 'Risk' },
  ];

  return (
    <div>
      {/* Tab bar */}
      <div className="tab-group mb-4">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <>
          {/* KPI strip with sparklines */}
          <div className="kpi-row mb-2">
            <div className="kpi-card">
              <div className="kpi-label">Net Worth</div>
              <div className="kpi-value text-accent"><PrivacyText value={fmt(netWorth)} /></div>
              <div className="kpi-sub">{portfolio.length} positions · {accounts.length} accounts</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Return</div>
              <div className={`kpi-value ${returnPct >= 0 ? 'text-success' : 'text-danger'}`}>
                {returnPct >= 0 ? '+' : ''}{returnPct.toFixed(2)}%
              </div>
              <div className="kpi-sub">{returnPct >= 0 ? '▲' : '▼'} <PrivacyText value={fmt(Math.abs(totalPnl))} /></div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Diversification</div>
              <div className={`kpi-value ${diversScore >= 60 ? 'text-success' : 'text-accent'}`}>
                {diversScore.toFixed(0)}
              </div>
              <div className="kpi-sub">{treemapData.length} assets · {Object.keys(currExposure).length} currencies</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Risk Score</div>
              <div className={`kpi-value ${riskScore >= 60 ? 'text-success' : riskScore >= 40 ? 'text-accent' : 'text-danger'}`}>
                {riskScore.toFixed(0)}
              </div>
              <div className="kpi-sub">{riskScore >= 60 ? 'Low' : riskScore >= 40 ? 'Medium' : 'High'} risk</div>
            </div>
          </div>

          <div className="grid-3 mb-4">
            <div className="card">
              <div className="section-title">Portfolio Composition</div>
              <TreemapChart key={privacyActive} data={treemapData} height={180} />
              <div className="mt-2">
                {treemapData.slice(0, 5).map((d, i) => (
                  <div key={i} className="flex justify-between text-xs font-mono" style={{ padding: '3px 0', borderBottom: '1px solid var(--border-color)' }}>
                    <span className="font-bold">{d.name}</span>
                    <span className="text-muted">{d.value.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="section-title">By Asset Type</div>
              <AdvancedAllocationChart
                key={privacyActive}
                data={Object.entries(allocByType).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)}
                height={240}
              />
            </div>

            <div className="card">
              <div className="flex justify-between items-center mb-3">
                <div className="section-title" style={{ margin: 0 }}>Currency Exposure</div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>vs IDR · 7d</div>
              </div>
              {Object.entries(currExposure).sort((a, b) => b[1] - a[1]).map(([ccy, val], i) => {
                const totalExposure = Object.values(currExposure).reduce((s, v) => s + v, 0);
                const pct = totalExposure > 0 ? (val / totalExposure * 100) : 0;
                const FLAG = { IDR: '🇮🇩', USD: '🇺🇸', SGD: '🇸🇬', NTD: '🇹🇼', TWD: '🇹🇼', HKD: '🇭🇰', EUR: '🇪🇺', JPY: '🇯🇵', CNY: '🇨🇳' };
                const BAR_COLORS = ['#6366f1', '#06b6d4', '#10b981', '#a855f7', '#ef4444', '#f59e0b', '#818cf8', '#22d3ee'];
                const fx = fxLive[ccy];
                const change = fx?.changePct;
                const trend = fx?.trend;
                const rateDisplay = ccy === 'IDR' ? '1' : fx ? `Rp ${fx.rate?.toLocaleString()}` : '';
                return (
                  <div key={ccy} style={{ marginBottom: 12 }}>
                    <div className="flex justify-between items-center mb-1" style={{ fontSize: 11 }}>
                      <div className="flex items-center gap-2">
                        <span style={{ fontSize: 14 }}>{FLAG[ccy] || '💱'}</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{ccy}</span>
                        {rateDisplay && (
                          <span style={{ fontSize: 9, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{rateDisplay}</span>
                        )}
                        {ccy !== 'IDR' && change !== undefined && (
                          <span style={{ fontSize: 9, fontWeight: 700, color: trend === 'up' ? 'var(--accent-green)' : trend === 'down' ? 'var(--accent-red)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 1 }}>
                            {trend === 'up' ? '▲' : trend === 'down' ? '▼' : '—'}
                            {Math.abs(change).toFixed(2)}%
                          </span>
                        )}
                      </div>
                      <span style={{ fontWeight: 600, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{pct.toFixed(1)}%</span>
                    </div>
                    <div style={{ height: 5, background: 'var(--track-color)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: BAR_COLORS[i % BAR_COLORS.length], transition: 'width 0.5s ease' }} />
                    </div>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'monospace' }}>
                      <PrivacyText value={`Rp ${Math.round(val).toLocaleString()}`} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>


          {/* AI Intelligence — full width */}
          <div className="card mb-4" style={{ border: '1px solid hsla(38,95%,50%,0.2)' }}>
            <div className="flex justify-between items-center mb-3">
              <div>
                <div className="section-title mb-0 text-accent" style={{ margin: 0 }}>AI Intelligence</div>
                {aiGeneratedAt && (
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                    {aiBackground ? '🔄 Refreshing...' : `🕐 ${timeAgo(aiGeneratedAt) || 'just now'} · ${aiGeneratedModel || (getAIEngineConfig().model === 'auto' ? 'Global Engine' : getAIEngineConfig().model)}`}
                  </div>
                )}
              </div>
              <button onClick={() => generateAI(false)} disabled={aiLoading || aiBackground} className="btn-amber" style={{ fontSize: 9, padding: '4px 10px' }}>
                {aiLoading ? 'Analyzing...' : aiBackground ? 'Updating...' : 'Refresh'}
              </button>
            </div>
            {aiInsight ? (
              <div>{renderAIMarkdown(aiInsight, privacyActive)}</div>
            ) : (
              <div className="text-xs text-muted text-center p-4 font-sans">
                Click Analyze for AI-powered portfolio intelligence
              </div>
            )}
          </div>

        </>
      )}

      {/* SPENDING */}
      {tab === 'spending' && (
        <>
          {/* Period Filter */}
          <DateFilter period={spendFilterPeriod} onChange={({ period, startDate, endDate }) => {
            setSpendFilterPeriod(period);
            setSpendFilterDates({ startDate, endDate });
          }} periods={['1W', '1M', '3M', '6M', 'YTD', '1Y', 'ALL']} />

          {/* KPI Row */}
          <div className="kpi-row mb-2">
            <div className="kpi-card">
              <div className="kpi-label">Income</div>
              <div className="kpi-value text-up"><PrivacyText value={`Rp ${Math.round(totalIncome).toLocaleString()}`} /></div>
              <div className="kpi-sub">{income.length} transactions</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Expense</div>
              <div className="kpi-value text-down"><PrivacyText value={`Rp ${Math.round(totalExpense).toLocaleString()}`} /></div>
              <div className="kpi-sub">{expenses.length} transactions</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Net Cashflow</div>
              <div className={`kpi-value ${totalIncome - totalExpense >= 0 ? 'text-success' : 'text-danger'}`}>
                <PrivacyText value={`${totalIncome - totalExpense >= 0 ? "+" : ""}${fmt(Math.abs(totalIncome - totalExpense))}`} />
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Biggest Day</div>
              <div className="kpi-value text-down text-md font-bold">
                <PrivacyText value={`Rp ${Math.round(maxDaily).toLocaleString()}`} />
              </div>
              <div className="kpi-sub">{dailyArr.find(d => d.amount === maxDaily)?.date || '-'}</div>
            </div>
          </div>

          {/* Daily Spending Bar Chart */}
          <div className="card mb-2">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div className="section-title mb-0">Daily Spending — {spendFilterPeriod === '1W' ? '7 Days' : spendFilterPeriod === '1M' ? '30 Days' : spendFilterPeriod === '3M' ? '90 Days' : spendFilterPeriod === '6M' ? '6 Months' : spendFilterPeriod === 'YTD' ? 'Year to Date' : spendFilterPeriod === '1Y' ? '1 Year' : 'All Time'}</div>
            </div>
            {expenses.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                <div style={{ marginBottom: 8 }}>📭</div>
                <p>No expenses found in this period</p>
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
                  <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Total</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#ef4444' }}><PrivacyText value={`Rp ${Math.round(totalExpense).toLocaleString()}`} /></div>
                  </div>
                  <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Days</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>{dailyArr.filter(d => d.amount > 0).length}</div>
                  </div>
                  <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Avg/Day</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#10b981' }}><PrivacyText value={`Rp ${Math.round(expenses.reduce((s, t) => s + (t.amount_idr || 0), 0) / Math.max(1, dailyArr.filter(d => d.amount > 0).length)).toLocaleString()}`} /></div>
                  </div>
                </div>

                <div style={{ height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart key={privacyActive} data={dailyArr} barGap={2} barSize={dailyArr.length > 30 ? 4 : 8}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                        axisLine={false}
                        tickLine={false}
                        interval={Math.max(0, Math.floor(dailyArr.length / 10))}
                        tickFormatter={(val) => val ? val.slice(5) : ''}
                      />
                      <YAxis
                        tickFormatter={(v) => privacyActive ? '●●●' : (v >= 1e6 ? 'Rp' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? 'Rp' + (v / 1e3).toFixed(0) + 'K' : 'Rp' + v)}
                        tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                        axisLine={false}
                        tickLine={false}
                        width={70}
                      />
                      <Tooltip
                        contentStyle={{
                          background: 'var(--bg-tooltip)',
                          border: '1px solid var(--border-color)',
                          borderRadius: 8,
                          fontSize: 11,
                          color: 'var(--text-primary)',
                          padding: '10px 12px'
                        }}
                        content={({ active, payload }) => {
                          if (active && payload && payload[0]?.payload) {
                            const dayData = payload[0].payload;
                            return (
                              <div>
                                <div style={{ fontWeight: 700, marginBottom: 8, color: 'var(--accent)' }}>
                                  {dayData.date}
                                </div>
                                <div style={{ marginBottom: 6, color: '#ef4444', fontWeight: 600 }}>
                                  Total: {privacyActive ? '●●●' : `Rp ${Math.round(dayData.amount).toLocaleString()}`}
                                </div>
                                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, borderTop: '1px solid var(--border-color)', paddingTop: 6 }}>
                                  <strong>By Category:</strong>
                                </div>
                                {Object.entries(dayData.byCategory || {})
                                  .sort((a, b) => b[1] - a[1])
                                  .map(([cat, amt]) => (
                                    <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 4 }}>
                                      <span style={{ color: getCatColor(cat) }}>• {cat}</span>
                                      <span style={{ color: 'var(--text-muted)' }}>{privacyActive ? '●●●' : `Rp ${Math.round(amt).toLocaleString()}`}</span>
                                    </div>
                                  ))}
                              </div>
                            );
                          }
                          return null;
                        }}
                        cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                      />
                      <Bar
                        dataKey="amount"
                        fill="#ef4444"
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={true}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>

          {/* Waterfall + Category breakdown */}
          <div className="grid-5-7">
            {/* Waterfall chart */}
            <div className="card">
              <div className="section-title mb-4">Cashflow Waterfall</div>
              <WaterfallChart data={waterfallData} height={280} />
              <div className="mt-4">
                {waterfallData.map((w, i) => (
                  <div key={i} className="flex justify-between font-mono mb-2" style={{ fontSize: 12 }}>
                    <span className="text-primary">{w.label}</span>
                    <span className={w.type === 'income' ? 'text-success' : w.type === 'net' ? (w.value >= 0 ? 'text-success' : 'text-danger') : 'text-danger'}>
                      <PrivacyText value={`${w.value >= 0 ? '+' : ''}${fmt(Math.abs(w.value)).replace(/^[^ ]+ /, '')}`} />
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Category breakdown with drilldown */}
            <div className="card">
              <div className="section-title mb-6">
                {selectedCat ? (
                  <div
                    className="flex items-center gap-2 cursor-pointer group w-fit hover:opacity-80 transition-opacity"
                    onClick={() => setSelectedCat(null)}
                  >
                    <span className="text-accent text-lg">←</span>
                    <span className="text-primary font-bold">{selectedCat} Details</span>
                    <div className="ml-2 h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="text-muted font-normal uppercase tracking-widest" style={{ fontSize: 10 }}>Overview</span>
                  </div>
                ) : (
                  'Top Expense Categories'
                )}
              </div>

              {!selectedCat ? (
                topExp.map((e, i) => {
                  const pct = totalExpense > 0 ? (e.total / totalExpense * 100) : 0;
                  const COLORS = ['hsl(0,80%,50%)', 'hsl(239,84%,67%)', 'hsl(186,80%,50%)', 'hsl(265,70%,60%)', 'hsl(142,71%,45%)', 'hsl(39,80%,55%)', 'hsl(320,70%,55%)', 'hsl(60,70%,45%)'];
                  return (
                    <div
                      key={i}
                      className="account-row-hover flex flex-col gap-4"
                      style={{
                        padding: '16px',
                        borderRadius: '16px',
                        border: '1px solid transparent',
                        transition: 'all 0.2s ease',
                        cursor: 'pointer',
                        marginBottom: '8px'
                      }}
                      onClick={() => setSelectedCat(e.category)}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-4">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                            style={{
                              background: `${COLORS[i % COLORS.length]}15`,
                              color: COLORS[i % COLORS.length],
                              border: `1px solid ${COLORS[i % COLORS.length]}30`
                            }}
                          >
                            {(() => {
                              const cat = e.category.toLowerCase();
                              const props = { size: 20, strokeWidth: 2.5 };
                              if (cat.includes('rent') || cat.includes('home')) return <Home {...props} />;
                              if (cat.includes('food') || cat.includes('dining') || cat.includes('restaurant')) return <UtensilsCrossed {...props} />;
                              if (cat.includes('transport') || cat.includes('commute') || cat.includes('car')) return <Car {...props} />;
                              if (cat.includes('shopping') || cat.includes('mall') || cat.includes('clothing')) return <ShoppingBag {...props} />;
                              if (cat.includes('gift') || cat.includes('charity')) return <Gift {...props} />;
                              if (cat.includes('health') || cat.includes('doctor') || cat.includes('medical')) return <HeartPulse {...props} />;
                              if (cat.includes('utility') || cat.includes('electric') || cat.includes('power') || cat.includes('water')) return <Zap {...props} />;
                              if (cat.includes('coffee') || cat.includes('cafe')) return <Coffee {...props} />;
                              if (cat.includes('subscription') || cat.includes('bill')) return <CreditCard {...props} />;
                              return <HelpCircle {...props} />;
                            })()}
                          </div>
                          <div>
                            <div className="text-[14px] font-bold text-primary leading-tight">{e.category}</div>
                            <div className="font-semibold text-muted uppercase tracking-wider" style={{ fontSize: 12 }}>{e.transactions.length} transactions</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[15px] font-bold" style={{ color: COLORS[i % COLORS.length] }}>
                            <PrivacyText value={fmt(e.total)} />
                          </div>
                          <div className="font-bold text-muted opacity-80" style={{ fontSize: 12 }}>{pct.toFixed(1)}%</div>
                        </div>
                      </div>

                      <div className="w-full bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden" style={{ height: 6 }}>
                        <div
                          className="h-full transition-all duration-700 ease-out"
                          style={{
                            width: `${pct}%`,
                            background: COLORS[i % COLORS.length],
                            boxShadow: `0 0 10px ${COLORS[i % COLORS.length]}44`,
                            opacity: 0.8
                          }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                  {(expByCat[selectedCat]?.transactions || [])
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .map((t, i) => (
                      <div
                        key={i}
                        className="flex justify-between items-center py-6 px-4 -mx-4 font-mono border-b border-slate-100 dark:border-white/5 last:border-0 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer group"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-muted mb-3 tracking-widest uppercase" style={{ fontSize: 8 }}>{t.date?.substring(0, 10)}</div>
                          <div className="text-primary font-bold truncate group-hover:text-accent transition-colors" style={{ fontSize: 14, maxWidth: '90%' }}>{t.description || t.category || '-'}</div>
                        </div>
                        <div className="text-right ml-4">
                          <div className="text-[10px] uppercase opacity-40 mb-1 tracking-tighter">{t.currency}</div>
                          <div className="font-bold text-danger" style={{ fontSize: 16 }}>
                            <PrivacyText value={Math.round(t.amount).toLocaleString()} />
                          </div>
                        </div>
                      </div>
                    ))}
                  {!expByCat[selectedCat]?.transactions?.length && <div className="text-muted text-xs">No transactions found</div>}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* RISK */}
      {tab === 'risk' && (
        <>
          <div className="kpi-row mb-2">
            <div className="kpi-card">
              <div className="kpi-label">Risk Score</div>
              <div className={`kpi-value ${riskScore >= 60 ? 'text-success' : riskScore >= 40 ? 'text-accent' : 'text-danger'}`}>
                {riskScore.toFixed(0)}/100
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Concentration</div>
              <div className={`kpi-value ${concentrationRisk > 50 ? 'text-danger' : 'text-success'}`}>
                {concentrationRisk.toFixed(0)}%
              </div>
              <div className="kpi-sub">Largest position</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Foreign Exposure</div>
              <div className={`kpi-value ${foreignPct > 40 ? 'text-accent' : 'text-success'}`}>
                {foreignPct.toFixed(0)}%
              </div>
              <div className="kpi-sub">USD + SGD + NTD</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Cash Buffer</div>
              <div className={`kpi-value ${cashBuffer >= 6 ? 'text-success' : cashBuffer >= 3 ? 'text-accent' : 'text-danger'}`}>
                {cashBuffer < 999 ? cashBuffer.toFixed(1) + 'mo' : '∞'}
              </div>
              <div className="kpi-sub">Months of expenses</div>
            </div>
          </div>

          <div className="grid-5-7">
            {/* Gauge */}
            <div className="card flex flex-col items-center">
              <div className="section-title">Portfolio Health</div>
              <GaugeChart value={riskScore} label="HEALTH SCORE" height={120} />
              <div className="w-full mt-4">
                <GaugeChart value={diversScore} label="DIVERSIFICATION" height={120} />
              </div>
            </div>

            {/* Risk factors */}
            <div className="card">
              <div className="section-title">Risk Factors</div>
              {[
                { name: 'Concentration', value: concentrationRisk, threshold: 50, desc: 'Largest position weight' },
                { name: 'Foreign Currency', value: foreignPct, threshold: 40, desc: 'Non-IDR exposure' },
                { name: 'Asset Count', value: portfolio.length, threshold: 3, desc: 'Number of holdings' },
                { name: 'Cash Buffer', value: cashBuffer < 999 ? cashBuffer : 12, threshold: 3, desc: 'Months of expenses covered' },
              ].map((r, i) => {
                const safe = r.name === 'Cash Buffer' ? r.value >= r.threshold : r.value <= r.threshold;
                return (
                  <div key={i} className="mb-2 p-2 rounded" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
                    <div className="flex justify-between mb-1">
                      <span className="font-mono font-bold text-xs">{r.name}</span>
                      <span className={`text-xs ${safe ? 'text-success' : 'text-danger'}`} style={{ fontSize: 10 }}>
                        {safe ? '✓ SAFE' : '⚠ WATCH'}
                      </span>
                    </div>
                    <div className="font-mono text-muted" style={{ fontSize: 9 }}>{r.desc}</div>
                    <div className="mt-1" style={{ height: 3, background: 'var(--track-color)', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(r.value / r.threshold * 100, 100)}%`, height: '100%', background: safe ? 'var(--accent-green)' : 'var(--accent-red)' }} />
                    </div>
                  </div>
                );
              })}

              {/* Recommendations */}
              <div className="mt-3">
                <div className="section-title">Mitigation</div>
                {[
                  concentrationRisk > 50 && 'Reduce top position to below 50% of portfolio',
                  foreignPct > 40 && 'Add IDR-based assets to balance currency risk',
                  portfolio.length < 3 && 'Diversify into more uncorrelated assets',
                  cashBuffer < 3 && 'Build 3-6 month expense emergency fund',
                ].filter(Boolean).map((rec, i) => (
                  <div key={i} className="py-1 font-mono text-xs text-accent border-b">
                    → {rec}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
