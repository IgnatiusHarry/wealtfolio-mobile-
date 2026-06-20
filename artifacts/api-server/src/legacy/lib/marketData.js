// lib/marketData.js
// Comprehensive market data fetcher - Google Finance + Stockbit + News Sentiment
// No API keys needed

/**
 * Fetch price from Google Finance
 */
export async function getGooglePrice(symbol) {
  try {
    const exchange = symbol.endsWith('.JK') ? 'IDX' : 
                     symbol === 'XLE' ? 'NYSEARCA' :
                     symbol === 'ICLN' ? 'NASDAQ' : 'NASDAQ';
    const cleanSymbol = symbol.replace('.JK', '');
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:${exchange}`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      next: { revalidate: 60 },
    });
    const html = await resp.text();
    
    // Extract price
    const priceMatch = html.match(/data-last-price="([\d.]+)"/);
    // Extract currency
    const currencyMatch = html.match(/data-currency-code="(\w+)"/);
    // Extract previous close
    const prevMatch = html.match(/Previous close.*?data-last-price="([\d.]+)"/s);
    // Extract market cap
    const mcapMatch = html.match(/Market cap.*?<div[^>]*>([^<]+)<\/div>/s);
    // Extract 52-week range
    const rangeMatch = html.match(/Year range.*?<div[^>]*>([^<]+)<\/div>/s);
    // Extract volume
    const volumeMatch = html.match(/Volume.*?<div[^>]*>([^<]+)<\/div>/s);
    // Extract PE ratio
    const peMatch = html.match(/P\/E ratio.*?<div[^>]*>([^<]+)<\/div>/s);
    // Extract dividend yield
    const divMatch = html.match(/Dividend yield.*?<div[^>]*>([^<]+)<\/div>/s);
    
    if (!priceMatch) return null;
    
    return {
      symbol,
      price: parseFloat(priceMatch[1]),
      currency: currencyMatch ? currencyMatch[1] : (symbol.endsWith('.JK') ? 'IDR' : 'USD'),
      previousClose: prevMatch ? parseFloat(prevMatch[1]) : null,
      marketCap: mcapMatch ? mcapMatch[1].trim() : null,
      yearRange: rangeMatch ? rangeMatch[1].trim() : null,
      volume: volumeMatch ? volumeMatch[1].trim() : null,
      peRatio: peMatch ? peMatch[1].trim() : null,
      dividendYield: divMatch ? divMatch[1].trim() : null,
      source: 'google_finance',
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    console.error(`Google Finance error for ${symbol}:`, err.message);
    return null;
  }
}

/**
 * Fetch news sentiment for a stock
 */
export async function getNewsSentiment(symbol) {
  try {
    const cleanSymbol = symbol.replace('.JK', '');
    const queries = [
      `${cleanSymbol} stock`,
      symbol.endsWith('.JK') ? `${cleanSymbol} saham indonesia` : `${cleanSymbol} stock market`,
    ];
    
    const articles = [];
    
    // Use Google News RSS
    for (const q of queries) {
      try {
        const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en&gl=US&ceid=US:en`;
        const resp = await fetch(rssUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          next: { revalidate: 300 }, // cache 5 min
        });
        const xml = await resp.text();
        
        // Parse RSS items
        const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
        for (const item of items.slice(0, 5)) {
          const title = item.match(/<title>(.*?)<\/title>/)?.[1] || '';
          const link = item.match(/<link>(.*?)<\/link>/)?.[1] || '';
          const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || '';
          const source = item.match(/<source[^>]*>(.*?)<\/source>/)?.[1] || '';
          
          if (title) {
            articles.push({
              title: title.replace(/<!\[CDATA\[(.*?)\]\]>/, '$1'),
              link,
              publishedAt: pubDate,
              source,
            });
          }
        }
      } catch (e) {
        // Continue to next query
      }
    }
    
    // Simple sentiment analysis
    const sentiment = analyzeSentiment(articles.map(a => a.title).join(' '));
    
    return {
      symbol,
      articles: articles.slice(0, 10),
      sentiment,
      totalArticles: articles.length,
      source: 'google_news',
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    console.error(`News sentiment error for ${symbol}:`, err.message);
    return { symbol, articles: [], sentiment: { score: 0, label: 'neutral' }, source: 'error' };
  }
}

/**
 * Simple keyword-based sentiment analysis
 */
function analyzeSentiment(text) {
  const lower = text.toLowerCase();
  
  const bullish = ['bullish', 'surge', 'rally', 'gain', 'up', 'high', 'growth', 'profit', 'buy', 'strong', 'outperform', 'upgrade', 'breakout', 'record', 'soar', 'jump', 'jumped', 'bull', 'naik', 'positif', 'menguat', 'tertinggi', 'laba'];
  const bearish = ['bearish', 'drop', 'fall', 'down', 'low', 'loss', 'sell', 'weak', 'underperform', 'downgrade', 'crash', 'plunge', 'decline', 'sink', 'bear', 'turun', 'negatif', 'melemah', 'terendah', 'rugi'];
  
  let bullishScore = 0;
  let bearishScore = 0;
  
  for (const word of bullish) {
    const matches = lower.match(new RegExp(word, 'g'));
    if (matches) bullishScore += matches.length;
  }
  for (const word of bearish) {
    const matches = lower.match(new RegExp(word, 'g'));
    if (matches) bearishScore += matches.length;
  }
  
  const total = bullishScore + bearishScore;
  if (total === 0) return { score: 0, label: 'neutral', bullish: 0, bearish: 0 };
  
  const score = ((bullishScore - bearishScore) / total * 100).toFixed(1);
  let label = 'neutral';
  if (score > 20) label = 'bullish';
  else if (score > 40) label = 'very bullish';
  else if (score < -20) label = 'bearish';
  else if (score < -40) label = 'very bearish';
  
  return {
    score: parseFloat(score),
    label,
    bullish: bullishScore,
    bearish: bearishScore,
  };
}

/**
 * Fetch economic indicators from reliable sources
 */
export async function getEconomicIndicators() {
  try {
    // Get USD/IDR rate
    const fxUrl = 'https://www.google.com/finance/quote/USD-IDR';
    const resp = await fetch(fxUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 3600 },
    });
    const html = await resp.text();
    const priceMatch = html.match(/data-last-price="([\d.]+)"/);
    
    return {
      usdIdr: priceMatch ? parseFloat(priceMatch[1]) : null,
      source: 'google_finance',
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return { usdIdr: null, source: 'error' };
  }
}

/**
 * Get comprehensive stock data (price + sentiment + news)
 */
export async function getStockAnalysis(symbol) {
  const [price, news] = await Promise.all([
    getGooglePrice(symbol),
    getNewsSentiment(symbol),
  ]);
  
  return {
    symbol,
    price,
    news,
    analysis: {
      sentiment: news.sentiment,
      sentimentLabel: news.sentiment.label,
      sentimentScore: news.sentiment.score,
      newsCount: news.totalArticles,
    },
  };
}
