// pages/api/fx-live.js — Live FX rates + 24h change vs IDR
// Primary: Supabase fx_rates table (milik sendiri, reliable)
// Fallback: fawazahmed0 CDN (kalau Supabase gagal)
// changePct & trend: selalu dari CDN (karena DB tidak simpan historis)
import { getDummyFxLive } from '../../lib/dummyData';

export const config = { maxDuration: 15 };

let _cache = null;
let _cacheAt = 0;
const CACHE_TTL = 10 * 60 * 1000; // 10 min

// ─── Supabase ────────────────────────────────────────────────────────────────

async function fetchFromSupabase() {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/fx_rates?select=base_currency,rate&quote_currency=eq.IDR&order=updated_at.desc`;
  const res = await fetch(url, {
    headers: {
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Supabase error ${res.status}`);
  const rows = await res.json();
  // rows = [{ from_ccy: 'USD', rate: 16300 }, ...]
  // rate di DB = IDR per 1 unit currency
  const map = {};
  for (const row of rows) {
    if (row.base_currency) {
      map[row.base_currency] = row.rate; 
    }
  }
  return map; // { USD: 16300, HKD: 2090, NTD: 510, SGD: 12100, IDR: 1 }
}

// ─── CDN (fawazahmed0) ────────────────────────────────────────────────────────

function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  return d.toISOString().slice(0, 10);
}

async function fetchCDN(dateStr = 'latest') {
  const url = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/usd.json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`CDN error ${res.status}`);
  const data = await res.json();
  return data.usd || {};
}

// ─── Handler ──────────────────────────────────────────────────────────────────

// fawazahmed0 pakai 'twd' untuk NTD
const CCY_MAP = {
  USD: 'usd',
  SGD: 'sgd',
  NTD: 'twd',
  HKD: 'hkd',
  EUR: 'eur',
  JPY: 'jpy',
  CNY: 'cny',
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  // Demo mode: no Supabase configured → return static FX rates.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return res.status(200).json(getDummyFxLive());
  }

  // Serve cache
  if (_cache && Date.now() - _cacheAt < CACHE_TTL) {
    return res.status(200).json({ ..._cache, cached: true });
  }

  try {
    // Ambil data CDN untuk changePct & trend (7d window)
    // Supabase diambil paralel
    const [dbRates, todayRates, prevRates] = await Promise.allSettled([
      fetchFromSupabase(),
      fetchCDN('latest'),
      fetchCDN(daysAgo(7)),
    ]);

    const db = dbRates.status === 'fulfilled' ? dbRates.value : null;
    const today = todayRates.status === 'fulfilled' ? todayRates.value : null;
    const prev = prevRates.status === 'fulfilled' ? prevRates.value : null;

    // Kalau CDN today juga gagal dan DB juga gagal → error total
    if (!db && !today) throw new Error('Both Supabase and CDN unavailable');

    // Hitung IDR base dari CDN (untuk changePct)
    const idrToday = today?.['idr'];
    const idrPrev = prev?.['idr'] || idrToday;

    const result = {};

    // IDR selalu 1
    result['IDR'] = { rate: 1, ratePer1: 1, changePct: 0, trend: 'flat', source: 'static' };

    for (const [symbol, cdnKey] of Object.entries(CCY_MAP)) {
      // Rate: ambil dari DB kalau ada, fallback ke CDN
      let rateToday = null;
      let source = 'cdn';

      if (db && db[symbol]) {
        rateToday = db[symbol];
        source = 'db';
      } else if (today && idrToday && today[cdnKey]) {
        rateToday = idrToday / today[cdnKey];
        source = 'cdn_fallback';
      }

      if (!rateToday) continue;

      // changePct: selalu dari CDN kalau tersedia
      let changePct = 0;
      let ratePrev = null;

      if (idrToday && today?.[cdnKey] && prev?.[cdnKey]) {
        const rateFromCDN = idrToday / today[cdnKey];
        const rateFromCDNPrev = idrPrev / prev[cdnKey];
        changePct = rateFromCDNPrev > 0
          ? ((rateFromCDN - rateFromCDNPrev) / rateFromCDNPrev) * 100
          : 0;
        ratePrev = Math.round(rateFromCDNPrev);
      }

      result[symbol] = {
        rate: Math.round(rateToday),
        ratePer1: rateToday,
        ...(ratePrev && { ratePrev }),
        changePct: parseFloat(changePct.toFixed(2)),
        trend: changePct > 0.05 ? 'up' : changePct < -0.05 ? 'down' : 'flat',
        window: '7d',
        source, // 'db' | 'cdn_fallback'
      };
    }

    _cache = { rates: result, updatedAt: new Date().toISOString() };
    _cacheAt = Date.now();

    return res.status(200).json({ rates: result, updatedAt: _cache.updatedAt, cached: false });

  } catch (err) {
    console.error('fx-live error:', err.message);
    if (_cache) return res.status(200).json({ ..._cache, cached: true, stale: true });
    return res.status(200).json({ rates: {}, error: 'FX data unavailable', cached: false });
  }
}