/**
 * Pure portfolio math for holdings rows (IDR base) and optional sell flow aggregates.
 */

/** @param {object} row — position row with quantity, avg_price, total_invested_idr, current_value_idr, unrealized_pnl_idr */
export function costBasisIdr(row) {
  // Always prioritize the standardized IDR column from our centralized DB system
  if (row.total_invested_idr != null && row.total_invested_idr !== '') {
    return Number(row.total_invested_idr) || 0;
  }
  // Fallback if the view is not used, but note this may missing FX conversion for non-IDR assets
  const q = Number(row.quantity) || 0;
  const ap = Number(row.avg_price) || 0;
  return q * ap; 
}

export function marketValueIdr(row) {
  return Number(row.current_value_idr) || 0;
}

export function unrealizedIdr(row) {
  if (row.unrealized_pnl_idr != null && row.unrealized_pnl_idr !== '') {
    return Number(row.unrealized_pnl_idr) || 0;
  }
  return marketValueIdr(row) - costBasisIdr(row);
}

export function unrealizedPct(row) {
  const c = costBasisIdr(row);
  if (c <= 0) return 0;
  return ((marketValueIdr(row) / c) - 1) * 100;
}

/**
 * Aggregate list of position rows (with same currency / IDR display).
 */
export function aggregateHoldingsMetrics(rows) {
  const cost = rows.reduce((s, r) => s + costBasisIdr(r), 0);
  const mkt = rows.reduce((s, r) => s + marketValueIdr(r), 0);
  const unreal = rows.reduce((s, r) => s + unrealizedIdr(r), 0);
  return {
    symbolCount: rows.length,
    costBasisIdr: cost,
    marketValueIdr: mkt,
    unrealizedIdr: unreal,
    unrealizedPct: cost > 0 ? ((mkt / cost) - 1) * 100 : 0,
  };
}

/**
 * Rough sell proceeds from investment_transactions (not FIFO cost-adjusted realized PnL).
 */
export function sumSellProceedsIdr(txs) {
  if (!Array.isArray(txs)) return 0;
  return txs
    .filter(t => String(t.type || '').toLowerCase() === 'sell')
    .reduce((s, t) => s + (Number(t.amount_idr) || 0), 0);
}
