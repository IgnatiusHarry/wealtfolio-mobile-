// pages/api/fx-rates-backfill.js
// Backfill + dedupe fx_rates so updates overwrite existing pair rows.
// Schema: base_currency, quote_currency, rate, updated_at

import { createClient } from '@supabase/supabase-js';

const MAX_BATCH = 200;

function normalizePair(row) {
  const from = (row.base_currency || 'IDR').toUpperCase();
  const to = (row.quote_currency || 'IDR').toUpperCase();
  return { from, to };
}

function rowTime(row) {
  const t = row.updated_at || row.created_at;
  const v = Date.parse(t || '');
  return Number.isNaN(v) ? 0 : v;
}

async function deleteInChunks(db, ids) {
  for (let i = 0; i < ids.length; i += MAX_BATCH) {
    const chunk = ids.slice(i, i + MAX_BATCH);
    const { error } = await db.from('fx_rates').delete().in('id', chunk);
    if (error) throw error;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(500).json({ error: 'Supabase environment is not configured on server.' });
  }

  const adminSecret = process.env.FX_ADMIN_SECRET;
  if (adminSecret) {
    const token = req.headers['x-admin-secret'];
    if (!token || token !== adminSecret) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  const db = createClient(url, key);

  try {
    // ── Step 1: Load all existing fx_rates rows ─────────────────────────────
    const { data: fxRows, error: fxErr } = await db
      .from('fx_rates')
      .select('id, base_currency, quote_currency, rate, updated_at')
      .limit(10000);

    if (fxErr) throw fxErr;

    const rows = fxRows || [];
    const keepByPair = new Map();
    const updates = [];
    const deleteIds = [];

    for (const row of rows) {
      const { from, to } = normalizePair(row);
      const keyPair = `${from}->${to}`;
      const current = keepByPair.get(keyPair);

      // Normalize columns in-place if case differs
      if (
        row.base_currency !== from ||
        (row.quote_currency || 'IDR').toUpperCase() !== to
      ) {
        updates.push({
          id: row.id,
          base_currency: from,
          quote_currency: to,
          updated_at: row.updated_at || new Date().toISOString(),
        });
      }

      if (!current) {
        keepByPair.set(keyPair, row);
        continue;
      }

      const rowTs = rowTime(row);
      const curTs = rowTime(current);
      if (rowTs > curTs || (rowTs === curTs && Number(row.id) > Number(current.id))) {
        deleteIds.push(current.id);
        keepByPair.set(keyPair, row);
      } else {
        deleteIds.push(row.id);
      }
    }

    // ── Step 2: Apply normalization updates ──────────────────────────────────
    for (let i = 0; i < updates.length; i += MAX_BATCH) {
      const chunk = updates.slice(i, i + MAX_BATCH);
      for (const u of chunk) {
        const { error } = await db.from('fx_rates').update({
          base_currency: u.base_currency,
          quote_currency: u.quote_currency,
          updated_at: u.updated_at,
        }).eq('id', u.id);
        if (error) throw error;
      }
    }

    // ── Step 3: Delete duplicates ────────────────────────────────────────────
    if (deleteIds.length > 0) {
      await deleteInChunks(db, deleteIds);
    }

    // ── Step 4: Seed from fx_history if it exists ────────────────────────────
    // Check if fx_history table exists before querying it.
    let historyUpserts = 0;
    const seedFromHistory = req.body?.seedFromHistory !== false;

    if (seedFromHistory) {
      const { data: histRows, error: histErr } = await db
        .from('fx_history')
        .select('base_currency, quote_currency, rate, created_at, updated_at')
        .order('created_at', { ascending: false })
        .limit(10000);

      // If fx_history doesn't exist (42P01) or has old schema, skip gracefully
      const isMissingTable =
        histErr?.code === '42P01' ||
        (histErr?.message && /does not exist/i.test(histErr.message));

      if (isMissingTable) {
        console.warn('[fx-rates-backfill] fx_history table not found — skipping seed step.');
      } else if (histErr) {
        throw histErr;
      } else {
        const latestByCurrency = new Map();
        for (const h of histRows || []) {
          const ccy = (h.base_currency || '').toUpperCase();
          if (!ccy) continue;
          if (!latestByCurrency.has(ccy)) latestByCurrency.set(ccy, h);
        }

        for (const [ccy, h] of latestByCurrency.entries()) {
          const keyPair = `${ccy}->IDR`;
          const existing = keepByPair.get(keyPair);
          const rate = Number(h.rate || 0);
          const updatedAt = h.updated_at || h.created_at || new Date().toISOString();

          if (existing) {
            const { error } = await db.from('fx_rates').update({
              base_currency: ccy,
              quote_currency: 'IDR',
              rate,
              updated_at: updatedAt,
            }).eq('id', existing.id);
            if (error) throw error;
          } else {
            const { data: inserted, error } = await db.from('fx_rates').insert({
              base_currency: ccy,
              quote_currency: 'IDR',
              rate,
              updated_at: updatedAt,
            }).select('id').single();
            if (error) throw error;
            if (inserted?.id) {
              keepByPair.set(keyPair, {
                id: inserted.id,
                base_currency: ccy,
                quote_currency: 'IDR',
                updated_at: updatedAt,
              });
            }
          }

          historyUpserts += 1;
        }
      }
    }

    return res.status(200).json({
      ok: true,
      scanned: rows.length,
      normalized: updates.length,
      deletedDuplicates: deleteIds.length,
      uniquePairsAfter: keepByPair.size,
      seededFromHistory: historyUpserts,
      note: 'fx_rates now keeps one active row per currency pair. Daily updates should update the same row ID.',
    });
  } catch (e) {
    console.error('fx-rates-backfill error:', e);
    return res.status(500).json({ error: e.message || 'Backfill failed' });
  }
}
