import { withAuth } from '../../lib/authMiddleware';
import { getDummyTradeMatches } from '../../lib/dummyData';

async function handler(req, res) {
  if (req.isDemo) {
    return res.json(getDummyTradeMatches());
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    // Get all buy/sell transactions from investment_transactions table.
    // Join with investment_assets to get symbol and name.
    const { data: tx, error } = await db.from('investment_transactions')
      .select(`
        *,
        investment_assets (
          symbol,
          asset_name
        )
      `)
      .in('type', ['buy', 'sell'])
      .order('created_at', { ascending: true })
      .limit(2000);
    if (error) return res.status(500).json({ error: error.message });

    // FIFO matching
    const buys = {}; // symbol -> [buy transactions]
    const matches = [];
    const unmatched = [];

    (tx || []).forEach(t => {
      const asset = t.investment_assets || {};
      const sym = (asset.symbol || '').toUpperCase();
      if (!sym) return;
      if (!buys[sym]) buys[sym] = [];

      if ((t.type || '').toLowerCase() === 'buy') {
        buys[sym].push(t);
      } else if ((t.type || '').toLowerCase() === 'sell') {
        let sellQty = Number(t.quantity) || 0;
        let sellAmount = Number(t.total_idr) || Number(t.total) || 0;
        const sellDate = t.created_at;

        while (sellQty > 0 && buys[sym].length > 0) {
          const buy = buys[sym][0];
          const buyQty = Number(buy.remainingQty ?? buy.quantity) || 0;
          const buyTotal = Number(buy.total_idr) || Number(buy.total) || 0;
          const buyOrigQty = Number(buy.quantity) || 1;
          const buyAmount = (buyTotal / buyOrigQty) * buyQty;

          const matchedQty = Math.min(sellQty, buyQty);
          const matchedBuyAmt = buyQty > 0 ? (buyAmount / buyQty * matchedQty) : 0;
          const matchedSellAmt = sellQty > 0 ? (sellAmount / sellQty * matchedQty) : 0;
          const pnl = matchedSellAmt - matchedBuyAmt;
          const pnlPct = matchedBuyAmt > 0 ? ((matchedSellAmt / matchedBuyAmt - 1) * 100) : 0;

          matches.push({
            symbol: sym,
            assetName: asset.asset_name || sym,
            qty: matchedQty,
            buyDate: buy.created_at,
            sellDate: sellDate,
            buyPrice: Number(buy.price) || (buyTotal / buyOrigQty),
            sellPrice: Number(t.price) || (sellAmount / (Number(t.quantity) || 1)),
            buyAmount: matchedBuyAmt,
            sellAmount: matchedSellAmt,
            pnl,
            pnlPct: parseFloat(pnlPct.toFixed(2)),
            holdingDays: buy.created_at ? Math.floor((new Date(sellDate) - new Date(buy.created_at)) / 86400000) : null,
            broker: t.broker || buy.broker,
          });

          sellQty -= matchedQty;
          if (matchedQty >= buyQty) {
            buys[sym].shift();
          } else {
            // Update remaining quantity for next match
            buy.remainingQty = buyQty - matchedQty;
          }
        }

        if (sellQty > 0) {
          unmatched.push({ type: 'sell', symbol: sym, remainingQty: sellQty, date: sellDate });
        }
      }
    });

    // Stats
    const wins = matches.filter(m => m.pnl > 0).length;
    const losses = matches.filter(m => m.pnl < 0).length;
    const totalRealized = matches.reduce((s, m) => s + m.pnl, 0);
    const winRate = matches.length > 0 ? (wins / matches.length * 100) : 0;

    // By symbol
    const bySymbol = {};
    matches.forEach(m => {
      if (!bySymbol[m.symbol]) bySymbol[m.symbol] = { symbol: m.symbol, totalPnl: 0, winCount: 0, lossCount: 0, totalQty: 0 };
      bySymbol[m.symbol].totalPnl += m.pnl;
      bySymbol[m.symbol].totalQty += m.qty;
      if (m.pnl > 0) bySymbol[m.symbol].winCount++;
      else if (m.pnl < 0) bySymbol[m.symbol].lossCount++;
    });

    return res.json({
      matches: matches.sort((a, b) => new Date(b.sellDate) - new Date(a.sellDate)),
      stats: {
        total: matches.length,
        wins,
        losses,
        winRate: parseFloat(winRate.toFixed(1)),
        totalRealized,
        bySymbol: Object.values(bySymbol).sort((a, b) => b.totalPnl - a.totalPnl),
      },
      unmatched,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

export default withAuth(handler, { requireAuth: true, allowDemo: true, allowedMethods: ['GET'] });
