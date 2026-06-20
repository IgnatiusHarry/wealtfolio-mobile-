/**
 * Fire-and-forget: recalc daily portfolio snapshot after mutating transactions
 * or trades so dashboard totals stay aligned.
 */
export function refreshPortfolioSnapshot() {
  if (typeof window === 'undefined') return;
  fetch('/api/portfolio-snapshot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  }).catch(() => {});
}
