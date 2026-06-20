// lib/stockData.js
// Fetch stock data from Google Finance (free, no API key, no rate limit issues)

const GOOGLE_FINANCE_BASE = 'https://www.google.com/finance/quote';

/**
 * Map symbol to Google Finance exchange
 */
function getExchange(symbol) {
  if (symbol.endsWith('.JK')) return 'IDX';
  if (symbol === 'XLE') return 'NYSEARCA';
  if (symbol === 'ICLN') return 'NASDAQ';
  if (symbol === 'BULL.JK' || symbol === 'MEDC.JK' || symbol === 'ELSA.JK' || symbol === 'BBCA.JK') return 'IDX';
  return 'NASDAQ'; // default
}

/**
 * Fetch real-time price from Google Finance
 * Uses SSR (server-side) so no CORS issues
 */
export async function fetchQuote(symbol) {
  try {
    const exchange = getExchange(symbol);
    const url = `${GOOGLE_FINANCE_BASE}/${symbol.replace('.JK', '')}:${exchange}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64)' },
      next: { revalidate: 60 }, // cache 1 minute
    });
    const html = await resp.text();
    
    // Extract price from HTML
    const match = html.match(/data-last-price="([\d.]+)"/);
    if (match) {
      return {
        symbol,
        price: parseFloat(match[1]),
        currency: symbol.endsWith('.JK') ? 'IDR' : 'USD',
        exchange,
      };
    }
    return null;
  } catch (err) {
    console.error(`Error fetching ${symbol}:`, err.message);
    return null;
  }
}

/**
 * Fetch multiple quotes in parallel
 */
export async function fetchMultipleQuotes(symbols) {
  const results = await Promise.all(symbols.map(s => fetchQuote(s)));
  return results.filter(Boolean);
}

/**
 * Default watchlist symbols
 */
export const DEFAULT_WATCHLIST = ['XLE', 'ICLN', 'MEDC.JK', 'ELSA.JK', 'BBCA.JK', 'BULL.JK'];
