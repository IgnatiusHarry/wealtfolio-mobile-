import { withAuth } from '../../lib/authMiddleware';
import { getDummyPrices } from '../../lib/dummyData';

// ─── Server-side cache (per user to avoid cross-user leakage) ───────────
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const _userCaches = new Map();

function getCached(userId) {
  const entry = _userCaches.get(userId);
  if (entry && Date.now() - entry.ts < CACHE_TTL_MS) return entry.data;
  return null;
}
function setCache(userId, data) {
  _userCaches.set(userId, { ts: Date.now(), data });
}
// ────────────────────────────────────────────────────────────────────────────

async function fetchGooglePrice(symbol) {
  try {
    const cleanSymbol = symbol.replace(/\.\w+$/, '');
    const suffix = (symbol.split('.')[1] || '').toUpperCase();
    const exchange = suffix === 'JK' ? 'IDX' : 'NASDAQ';
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:${exchange}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(8000),
    });
    const html = await res.text();
    const priceMatch = html.match(/data-last-price="([0-9,.]+)"/);
    const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null;
    const changeMatch = html.match(/data-last-normal-market-change-percent="([0-9.+-]+)"/);
    const changePct = changeMatch ? parseFloat(changeMatch[1]) : null;
    return { symbol, price, changePct, source: 'google', ts: Date.now() };
  } catch { return { symbol, price: null, source: 'error', ts: Date.now() }; }
}

async function fetchCoinGeckoPrice(symbol) {
  try {
    const coinMap = {
      'BTC': 'bitcoin', 'ETH': 'ethereum', 'BNB': 'binancecoin',
      'SOL': 'solana', 'DOGE': 'dogecoin', 'ADA': 'cardano',
      'XRP': 'ripple', 'DOT': 'polkadot', 'AVAX': 'avalanche-2',
      'MATIC': 'matic-network', 'LINK': 'chainlink', 'UNI': 'uniswap',
    };
    const coinId = coinMap[symbol.toUpperCase()] || symbol.toLowerCase();
    const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd&include_24hr_change=true`, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    const coin = data[coinId];
    if (!coin) return { symbol, price: null, source: 'error' };
    return {
      symbol,
      price: coin.usd,
      changePct: coin.usd_24h_change ? parseFloat(coin.usd_24h_change.toFixed(2)) : null,
      source: 'coingecko',
      ts: Date.now(),
    };
  } catch { return { symbol, price: null, source: 'error', ts: Date.now() }; }
}

async function fetchPrice(symbol, assetType) {
  if ((assetType || '').toLowerCase() === 'crypto') {
    return fetchCoinGeckoPrice(symbol);
  }
  return fetchGooglePrice(symbol);
}

async function handler(req, res) {
  if (req.isDemo) {
    res.setHeader('Cache-Control', 'private, max-age=60');
    return res.status(200).json(getDummyPrices());
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });
  const userId = req.user?.id;

  // Return cached response immediately if fresh
  const cached = getCached(userId);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=240');
    return res.status(200).json({ ...cached, cached: true });
  }

  try {
    // Get all portfolio assets — try live view first, fall back to raw table
    let portfolio = [];
    // RLS handles user scoping
    const { data: portfolioLive, error: liveErr } = await db.from('v_portfolio_live')
      .select('*')
      .limit(200);

    if (!liveErr && portfolioLive && portfolioLive.length > 0) {
      portfolio = portfolioLive;
    } else {
      // Fallback to raw portfolio table (e.g. if view doesn't exist yet)
      const { data: rawPortfolio } = await db.from('portfolio')
        .select('*, investment_assets(id, symbol, asset_name, asset_type, currency)')
        .limit(200);
      portfolio = (rawPortfolio || []).map(p => ({
        ...p,
        asset_id: p.asset_id,
        symbol: p.investment_assets?.symbol,
        asset_name: p.investment_assets?.asset_name,
        asset_type: p.investment_assets?.asset_type,
        currency: p.investment_assets?.currency,
      }));
    }

    // skip market price fetch if no portfolio positions
    const assetIds = [...new Set(portfolio.map(p => p.asset_id).filter(Boolean))];
    let assets = [];
    if (assetIds.length > 0) {
      const { data: assetData } = await db.from('investment_assets')
        .select('id, symbol, asset_name, asset_type, currency')
        .in('id', assetIds);
      assets = assetData || [];
    }

    const assetMap = Object.fromEntries(assets.map(a => [a.id, a]));

    // Fetch prices in parallel (max 6 concurrent to avoid rate limits)
    const symbols = [...new Set(Object.values(assetMap).map(a => a.symbol).filter(Boolean))];
    const results = await Promise.allSettled(
      symbols.map(s => {
        const a = Object.values(assetMap).find(x => x.symbol === s);
        return fetchPrice(s, a?.asset_type);
      })
    );

    const prices = {};
    results.forEach((r, i) => {
      const sym = symbols[i];
      if (r.status === 'fulfilled' && r.value.price) {
        prices[sym] = r.value;
      }
    });

    // Get FX rates
    const fxRates = { IDR: 1 };
    const { data: fxData } = await db.from('fx_rates')
      .select('base_currency, rate, updated_at')
      .eq('quote_currency', 'IDR')
      .order('updated_at', { ascending: false });

    if (fxData && fxData.length > 0) {
      fxData.forEach(f => {
        const ccy = f.base_currency;
        if (ccy && f.rate && !fxRates[ccy]) fxRates[ccy] = f.rate;
      });
    }

    // CDN Fallback if missing common currencies
    const commonCurrencies = ['USD', 'SGD', 'NTD', 'TWD', 'HKD'];
    const missingCommon = commonCurrencies.some(c => !fxRates[c]);
    
    if (missingCommon) {
      try {
        const cdnRes = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json');
        if (cdnRes.ok) {
          const cdnData = await cdnRes.json();
          const usd = cdnData.usd || {};
          const idrRate = usd['idr'];
          if (idrRate) {
            const CCY_MAP = { SGD: 'sgd', TWD: 'twd', NTD: 'twd', HKD: 'hkd', USD: 'usd' };
            Object.entries(CCY_MAP).forEach(([ccy, key]) => {
              if (!fxRates[ccy] && usd[key]) {
                fxRates[ccy] = idrRate / usd[key];
              }
            });
          }
        }
      } catch (e) {
        console.error('[prices.js] CDN Fallback failed:', e);
      }
    }

    // NTD alias: Supabase may store as TWD
    if (!fxRates['NTD'] && fxRates['TWD']) fxRates['NTD'] = fxRates['TWD'];
    if (!fxRates['TWD'] && fxRates['NTD']) fxRates['TWD'] = fxRates['NTD'];

    // Calculate updated portfolio values
    const updatedPortfolio = portfolio.map(p => {
      const asset = assetMap[String(p.asset_id)] || {};
      const symbol = p.symbol || asset.symbol;
      const assetName = p.asset_name || asset.asset_name || symbol;

      const priceData = prices[symbol];
      const newPrice = priceData?.price;
      const currency = p.currency || asset.currency || 'IDR';
      const rate = fxRates[currency] || 1;
      const assetType = (p.asset_type || asset.asset_type || 'stock').toLowerCase();
      
      const useLivePrice = newPrice && ['stock', 'etf', 'us_stock', 'crypto'].includes(assetType);
      
      let currentPrice = p.current_value_idr;
      let unrealizedPnl = p.unrealized_pnl_idr;
      let changePct = null;
      
      if (useLivePrice && (p.quantity || 0) > 0) {
        currentPrice = newPrice * p.quantity * rate;
        unrealizedPnl = currentPrice - (p.total_invested_idr || 0);
        changePct = priceData.changePct;
      }

      return {
        asset_id: p.asset_id,
        symbol: symbol || '?',
        asset_name: assetName || '?',
        asset_type: assetType,
        quantity: p.quantity,
        avg_price: p.avg_price,
        total_invested_idr: p.total_invested_idr,
        current_price: newPrice || p.current_price || 0,
        current_value_idr: currentPrice,
        unrealized_pnl_idr: unrealizedPnl,
        change_pct: changePct,
        price_source: priceData?.source || 'db',
        real_time: !!newPrice,
      };
    });

    const responseData = {
      prices,
      portfolio: updatedPortfolio,
      fxRates,
      updated: Date.now(),
      symbols,
    };

    // Cache the result for this specific user
    setCache(userId, responseData);

    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=240');
    res.status(200).json(responseData);
  } catch (err) {
    console.error('Price fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch prices' });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });
