// pages/api/ai-insights.js
// GET: return cached insight from Supabase (Instant Load)
// POST: manual refresh - generate new + save
import { createClient } from '@supabase/supabase-js';
import { callAI } from '../../lib/callAI';
import { getDummyInsight } from '../../lib/dummyData';

export const config = { maxDuration: 60 };

// --- Wealth Data Context Generator (Fast Raw Tables) ---
async function getWealthContext() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const sixtyDaysAgo = new Date(); sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

  const [accRes, portRes, assetsRes, txRes] = await Promise.all([
    db.from('accounts').select('name,balance,currency,balance_idr').limit(100),
    db.from('portfolio').select('*').limit(300),
    db.from('investment_assets').select('*').limit(300),
    db.from('v_transactions_idr').select('date,type,category,amount_idr,amount,currency,description')
      .gte('date', sixtyDaysAgo.toISOString().split('T')[0])
      .order('date', { ascending: false }).limit(500)
  ]);

  const invAssets = assetsRes.data || [];
  const assetMap = Object.fromEntries(invAssets.map(a => [a.id, a]));

  const accounts = accRes.data || [];
  const portfolio = (portRes.data || []).map(p => ({
    asset: assetMap[p.asset_id]?.asset_name || 'Unknown',
    symbol: assetMap[p.asset_id]?.symbol || p.symbol || 'N/A',
    valueIdr: p.current_value_idr,
    pnlIdr: p.unrealized_pnl_idr
  }));

  const cashTotal = accounts.reduce((s, a) => s + (a.balance_idr || 0), 0);
  const portTotal = portfolio.reduce((s, p) => s + (p.valueIdr || 0), 0);

  return {
    summary: {
      netWorth: cashTotal + portTotal,
      cash: cashTotal,
      invested: portTotal,
      assetCount: portfolio.length,
      cashAccountCount: accounts.length
    },
    holdings: portfolio,
    cashAccounts: accounts.map(a => ({ name: a.name, balance: a.balance_idr })),
    recentSpending: (txRes.data || []).slice(0, 10).map(t => `${t.date}: ${t.description} (${t.amount_idr.toLocaleString()} IDR)`)
  };
}

// --- Generate Intelligence ---
async function generateInsight(model = 'gpt-5-mini') {
  const contextData = await getWealthContext();

  const systemPrompt = `You are a Senior Strategic Wealth Advisor (CFO-level).
Berikan analisa finansial yang TAJAM, RINGKAS, dan STRATEGIS untuk Harry.
Laporan: "Comprehensive Financial Intelligence Report".

STRICT RULES:
1. JANGAN basa-basi. Langsung ke data dan aksi spesifik.
2. MACRO & PATTERNS: Analisa pola pengeluaran (belanja elektronik, kenaikan biaya makan), Trend IHSG, Berita Global (Rate Cut, Geopolitik/Selat Hormuz dan lain lain), Commodity Cycles, dan Inflow Asing.
3. SPECIFIC RECOMMENDATIONS: Sebutkan ticker spesifik Harry (contoh: BBCA, TLKM, BULL, ICLN dan ticker yang lagi ada lainnya) dan efek berita makro tersebut terhadap harga sahamnya.
4. TARGET PRICES: Berikan angka psikologis/teknikal spesifik untuk "Take Profit" dan "Cut Loss".
5. Gunakan TABEL untuk perbandingan data.
6. BOLD setiap angka penting dan rekomendasi.
7. Gunakan bahasa yang cerdas namun sangat "to the point". Jawab minimal 6 hingga 10 poin utama.

STRUCTURE:
1. ### 🏢 EXECUTIVE SUMMARY: Skor (1-100) & Status Utama.
2. ### 📊 ALLOCATION & RISK: Tabel alokasi & mitigasi risiko konsentrasi.
3. ### 📈 PERFORMANCE AUDIT: Analisa P&L dan tren pertumbuhan.
4. ### 🏗️ STRATEGIC REBALANCING: Langkah konkret (Buy/Sell/Hold) dengan angka pasti.
5. ### 🎯 30-DAY ACTION PLAN: Checklist prioritas bulan ini.
6. ### 💡 OPPORTUNITY CORNER: 3 Ide investasi spesifik berdasarkan profil.`;

  const { content, model: usedModel } = await callAI({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Analyze this wealth profile and provide deep financial intelligence: ${JSON.stringify(contextData, null, 2)}` }
    ],
    model: model || 'gpt-5-mini',
    max_tokens: 3500,
    temperature: 0.7,
    caller: 'AI-Intelligence'
  });

  return { content, model: usedModel };
}

// --- Main Handler ---
export default async function handler(req, res) {
  // Demo mode: no Supabase configured → return a ready-made advisory report.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }
    return res.json(getDummyInsight());
  }

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (req.method === 'GET') {
    try {
      const { data } = await db.from('ai_insights').select('*').eq('id', 1).maybeSingle();
      if (!data) return res.json({ cached: false });
      return res.json({ cached: true, content: data.content, model: data.model, generatedAt: data.generated_at });
    } catch (e) {
      return res.json({ cached: false, error: e.message });
    }
  }

  if (req.method === 'POST') {
    const { model = 'gpt-5-mini' } = req.body || {};
    try {
      const { content, model: usedModel } = await generateInsight(model);
      await db.from('ai_insights').upsert({ id: 1, content, model: usedModel, generated_at: new Date().toISOString() });
      return res.json({ content, model: usedModel, generatedAt: new Date().toISOString() });
    } catch (e) {
      return res.status(503).json({ error: e.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
