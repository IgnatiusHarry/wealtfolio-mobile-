// pages/api/stocks.js — Bloomberg API integration + Google Finance fallback + sentiment
const BLOOMBERG_BASE = 'https://bloomberg.ignatiusharry.my.id';
import { withAuth } from '../../lib/authMiddleware';
import { DUMMY_WATCHLIST } from '../../lib/dummyData';
const WATCHLIST = ['BBCA.JK', 'BULL.JK', 'XLE', 'ICLN', 'MEDC.JK', 'ELSA.JK'];

async function fetchBloomberg(endpoint, timeout = 15000) {
  try {
    const res = await fetch(`${BLOOMBERG_BASE}${endpoint}`, {
      signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': 'WealthDashboard/1.0' },
    });
    if (!res.ok) return null;
    const text = await res.text();
    try { return JSON.parse(text); } catch { return null; }
  } catch { return null; }
}

function safeSlice(arr, n) {
  return Array.isArray(arr) ? arr.slice(n) : [];
}

async function getGooglePrice(symbol) {
  try {
    const cleanSymbol = symbol.replace(/\.\w+$/, '');
    const suffix = (symbol.split('.')[1] || '').toUpperCase();
    const exchange = suffix === 'JK' ? 'IDX' : 'NASDAQ';
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:${exchange}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(10000),
    });
    const html = await res.text();
    const priceMatch = html.match(/data-last-price="([0-9,.]+)"/);
    const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null;
    const changeMatch = html.match(/data-last-normal-market-change-percent="([0-9.+-]+)"/);
    const changePct = changeMatch ? parseFloat(changeMatch[1]) : null;
    const currencyMatch = html.match(/data-currency-code="([^"]+)"/);
    const currency = currencyMatch ? currencyMatch[1] : 'USD';
    return { symbol, price, changePct, currency, source: 'google_finance' };
  } catch { return { symbol, price: null, source: 'error' }; }
}

function analyzeSentiment(texts) {
  if (!texts || !Array.isArray(texts) || texts.length === 0) return { score: 50, label: 'Neutral' };
  const pos = ['bullish','growth','profit','surge','rally','strong','buy','outperform','upgrade','gain','record','breakthrough'];
  const neg = ['bearish','decline','loss','crash','weak','sell','downgrade','risk','warning','concern','drop','fall'];
  const allText = texts.filter(t => typeof t === 'string').join(' ').toLowerCase();
  let bull = 0, bear = 0;
  pos.forEach(w => { if (allText.includes(w)) bull++; });
  neg.forEach(w => { if (allText.includes(w)) bear++; });
  const total = bull + bear || 1;
  const score = Math.round((bull / total) * 100);
  const label = score >= 70 ? 'Bullish' : score >= 55 ? 'Slightly Bullish' : score <= 30 ? 'Bearish' : score <= 45 ? 'Slightly Bearish' : 'Neutral';
  return { score, label, bullish: bull, bearish: bear };
}

function extractHeadlines(data) {
  if (!data || !Array.isArray(data)) return [];
  return data.map(n => n?.title || n?.headline || n?.summary || '').filter(Boolean);
}

function extractOHLCV(data) {
  if (!data || !Array.isArray(data)) return [];
  return data;
}

export default withAuth(async function handler(req, res) {
  const { action, symbol } = req.query;

  if (req.isDemo) {
    if (action === 'watchlist') return res.json({ watchlist: DUMMY_WATCHLIST, timestamp: new Date().toISOString(), demo: true });
    return res.json({ demo: true, action: action || null, timestamp: new Date().toISOString() });
  }

  try {
    if (action === 'watchlist') {
      const results = await Promise.all(WATCHLIST.map(async (s) => {
        const [bbQuotes, google, news] = await Promise.all([
          fetchBloomberg(`/api/finance/quotes?symbols=${s}`),
          getGooglePrice(s),
          fetchBloomberg(`/api/finance/news?symbol=${s}`),
        ]);
        const bb = Array.isArray(bbQuotes) && bbQuotes.length > 0 ? bbQuotes[0] : null;
        const headlines = extractHeadlines(news).slice(0, 5);
        const sentiment = analyzeSentiment(headlines);
        return {
          symbol: s,
          price: bb?.price ?? google?.price ?? null,
          change: bb?.change ?? null,
          changePct: bb?.changePercent ?? google?.changePct ?? null,
          currency: bb?.currency ?? google?.currency ?? (s.endsWith('.JK') ? 'IDR' : 'USD'),
          volume: bb?.volume ?? null,
          sentiment,
          headlines: safeSlice(headlines, 3),
          source: bb ? 'bloomberg' : 'google',
        };
      }));
      return res.json({ watchlist: results, timestamp: new Date().toISOString() });
    }

    if (action === 'recommendation' && symbol) {
      const [bbQuotes, ohlcv, news, peers] = await Promise.all([
        fetchBloomberg(`/api/finance/quotes?symbols=${symbol}`),
        fetchBloomberg(`/api/finance/ohlcv?symbol=${symbol}&range=1Y&interval=1d`),
        fetchBloomberg(`/api/finance/news?symbol=${symbol}`),
        fetchBloomberg(`/api/finance/peers?symbol=${symbol}`),
      ]);

      const quote = Array.isArray(bbQuotes) && bbQuotes.length > 0 ? bbQuotes[0] : null;
      const headlines = extractHeadlines(news).slice(0, 8);
      const sentiment = analyzeSentiment(headlines);
      const ohlcvData = extractOHLCV(ohlcv).slice(-30);

      let recAction = 'HOLD', details = '', targetPrice = null, stopLoss = null;
      if (quote?.price) {
        const p = quote.price, ch = quote.changePercent || 0;
        if (sentiment.score >= 70 && ch >= 0) {
          recAction = 'BUY'; details = `Sentiment bullish (${sentiment.score}/100), momentum +${ch.toFixed(1)}%`;
          targetPrice = +(p * 1.08).toFixed(2); stopLoss = +(p * 0.95).toFixed(2);
        } else if (sentiment.score <= 30 && ch <= 0) {
          recAction = 'SELL'; details = `Sentiment bearish (${sentiment.score}/100), momentum ${ch.toFixed(1)}%`;
          targetPrice = +(p * 0.92).toFixed(2); stopLoss = +(p * 1.05).toFixed(2);
        } else {
          details = `Sentiment ${sentiment.label.toLowerCase()} (${sentiment.score}/100). Evaluasi lebih lanjut.`;
        }
      } else {
        details = 'Data harga tidak tersedia. Coba lagi nanti.';
      }

      return res.json({
        symbol, action: recAction,
        price: quote?.price ?? null,
        currency: quote?.currency ?? (symbol.endsWith('.JK') ? 'IDR' : 'USD'),
        change: quote?.changePercent ?? null,
        sentiment,
        headlines: safeSlice(headlines, 5),
        peers: Array.isArray(peers) ? peers : [],
        details, targetPrice, stopLoss,
        ohlcv: ohlcvData,
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'analyze' && symbol) {
      const [bbQuotes, ohlcv, news, peers, sentimentData] = await Promise.all([
        fetchBloomberg(`/api/finance/quotes?symbols=${symbol}`),
        fetchBloomberg(`/api/finance/ohlcv?symbol=${symbol}&range=1Y&interval=1d`),
        fetchBloomberg(`/api/finance/news?symbol=${symbol}`),
        fetchBloomberg(`/api/finance/peers?symbol=${symbol}`),
        fetchBloomberg('/api/finance/sentiment'),
      ]);
      const quote = Array.isArray(bbQuotes) && bbQuotes.length > 0 ? bbQuotes[0] : null;
      return res.json({
        symbol,
        quote,
        ohlcv: extractOHLCV(ohlcv).slice(-30),
        sentiment: analyzeSentiment(extractHeadlines(news)),
        headlines: extractHeadlines(news).slice(0, 5),
        peers: Array.isArray(peers) ? peers : [],
        marketSentiment: sentimentData,
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'market') {
      const [gainers, losers, sentiment] = await Promise.all([
        fetchBloomberg('/api/finance/gainers'),
        fetchBloomberg('/api/finance/losers'),
        fetchBloomberg('/api/finance/sentiment'),
      ]);
      return res.json({
        gainers: Array.isArray(gainers) ? gainers : [],
        losers: Array.isArray(losers) ? losers : [],
        sentiment,
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(400).json({ error: 'Invalid action. Use: watchlist, analyze, recommendation, market' });
  } catch (e) {
    console.error('stocks.js error:', e.message);
    return res.status(500).json({ error: e.message });
  }
}, { allowDemo: true });
