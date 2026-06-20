// lib/currency.js — Currency conversion utility
// All live FX rates come from /api/fx-live → Supabase fx_rates table.
// Hardcoded FX values are NOT used for calculation.

// ─── FALLBACK_RATES (display-only, not for calculation) ──────────────────────
// Used ONLY when live rates have not loaded yet (e.g. SSR, first render).
// These are intentionally stale and should NEVER be used for financial logic.
const FALLBACK_RATES = {
  // IDR per 1 unit of each currency (used in convertToIDR fallback)
  toIdr: {
    IDR: 1,
    USD: 16300,
    SGD: 12500,
    NTD: 520,
    HKD: 2090,
    EUR: 18000,
    JPY: 110,
    GBP: 20500,
  },
  // Units of each currency per 1 IDR (used in convertFromIDR fallback)
  fromIdr: {
    IDR: 1,
    USD: 1 / 16300,
    SGD: 1 / 12500,
    NTD: 1 / 520,
    HKD: 1 / 2090,
    EUR: 1 / 18000,
    JPY: 1 / 110,
    GBP: 1 / 20500,
  },
};

// ─── In-memory live rate cache ────────────────────────────────────────────────
let _liveRatesCache = null;
let _liveRatesCachedAt = 0;
const LIVE_RATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Load live FX rates from /api/fx-live and cache for 10 minutes.
 * Returns a map like: { USD: { rate: 16300, ratePer1: 16300 }, NTD: {...}, ... }
 * Returns null if fetch fails.
 */
export async function loadLiveRates() {
  if (typeof window === 'undefined') return null; // server side — skip
  if (_liveRatesCache && Date.now() - _liveRatesCachedAt < LIVE_RATE_TTL_MS) {
    return _liveRatesCache;
  }
  try {
    const res = await fetch('/api/fx-live');
    if (!res.ok) throw new Error(`/api/fx-live returned ${res.status}`);
    const data = await res.json();
    if (data?.rates && typeof data.rates === 'object') {
      _liveRatesCache = data.rates;
      _liveRatesCachedAt = Date.now();
      return _liveRatesCache;
    }
  } catch (e) {
    console.warn('[currency.js] Failed to load live FX rates:', e.message);
  }
  return null;
}

// ─── Currency symbols ─────────────────────────────────────────────────────────
export const SYMBOLS = {
  IDR: 'Rp',
  USD: '$',
  SGD: 'S$',
  NTD: 'NT$',
  HKD: 'HK$',
  EUR: '€',
  JPY: '¥',
  GBP: '£',
};

// ─── Get base currency from settings ─────────────────────────────────────────
export function getBaseCurrency() {
  try {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hwt_settings');
      if (saved) return JSON.parse(saved).currency || 'IDR';
    }
  } catch {}
  return 'IDR';
}

/**
 * Convert an IDR amount to the target currency.
 * @param {number} amountIdr  - The amount in IDR.
 * @param {string} targetCurrency - The target currency code.
 * @param {object|null} liveRates - Live rates from loadLiveRates() or /api/fx-live.
 *   Shape: { USD: { rate: 16300, ratePer1: 16300 }, ... }
 * @returns {number}
 */
export function convertFromIDR(amountIdr, targetCurrency, liveRates) {
  if (!targetCurrency || targetCurrency === 'IDR') return amountIdr;
  const amount = Number(amountIdr) || 0;

  // Prefer live rate (IDR per 1 unit) → invert to get units per 1 IDR
  if (liveRates && liveRates[targetCurrency]) {
    const rateIdrPer1 = liveRates[targetCurrency]?.ratePer1 ?? liveRates[targetCurrency]?.rate;
    if (rateIdrPer1 && rateIdrPer1 > 0) return amount / rateIdrPer1;
  }

  // Fallback (display-only — not for financial accuracy)
  const fallbackRate = FALLBACK_RATES.fromIdr[targetCurrency];
  if (fallbackRate != null) return amount * fallbackRate;

  return amount; // unknown currency — return as-is
}

/**
 * Convert an amount in source currency to IDR.
 * @param {number} amount - The amount in source currency.
 * @param {string} sourceCurrency - The source currency code.
 * @param {object|null} liveRates - Live rates from loadLiveRates() or /api/fx-live.
 *   Shape: { USD: { rate: 16300, ratePer1: 16300 }, ... }
 * @returns {number}
 */
export function convertToIDR(amount, sourceCurrency, liveRates) {
  if (!sourceCurrency || sourceCurrency === 'IDR') return Number(amount) || 0;
  const val = Number(amount) || 0;

  // Prefer live rate: rate = IDR per 1 unit of source currency
  if (liveRates && liveRates[sourceCurrency]) {
    const rate = liveRates[sourceCurrency]?.rate ?? liveRates[sourceCurrency]?.ratePer1;
    if (rate && rate > 0) return val * rate;
  }

  // Fallback (display-only — not for financial accuracy)
  const fallbackRate = FALLBACK_RATES.toIdr[sourceCurrency];
  if (fallbackRate != null) return val * fallbackRate;

  return val; // unknown currency — return as-is
}

/**
 * Format a numeric amount as a currency string.
 * (Unchanged from original)
 */
export function formatCurrency(amount, currency) {
  const symbol = SYMBOLS[currency] || currency;
  const absAmount = Math.abs(amount);

  if (currency === 'IDR') {
    return `${symbol} ${Math.round(absAmount).toLocaleString()}`;
  }
  if (['JPY'].includes(currency)) {
    return `${symbol}${Math.round(absAmount).toLocaleString()}`;
  }
  // 2 decimal places for non-IDR
  return `${symbol}${absAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Convert from IDR to base currency and format.
 * (Unchanged from original, now passes liveRates if provided)
 */
export function formatAsBaseCurrency(amountIdr, baseCurrency, liveRates) {
  const base = baseCurrency || getBaseCurrency();
  const converted = convertFromIDR(amountIdr, base, liveRates);
  return formatCurrency(converted, base);
}
