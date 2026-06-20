// lib/assistantCore.js — Shared assistant pipeline (parse + persist a transaction).
//
// Extracted from pages/api/assistant/chat.js so BOTH the text assistant
// (/api/assistant/chat) and the voice assistant (/api/assistant/voice) save
// transactions identically. The insert mirrors the canonical shape used by
// pages/api/transactions.js and lib/telegramService.js so records show up the
// same in the web dashboard.
import { parseTelegramMessage } from './telegramParser';
import { callAI } from './callAI';
import { safeString, safeNumber } from './inputValidator';

const TYPE_LABELS = {
  inflow: 'Pemasukan',
  outflow: 'Pengeluaran',
  buy: 'Beli',
  sell: 'Jual',
};

export function buildReply(record, { demo = false } = {}) {
  const label = TYPE_LABELS[record.type] || 'Transaksi';
  const amt = `${record.currency} ${Number(record.amount || 0).toLocaleString('id-ID')}`;
  const suffix = demo ? ' (mode demo — sambungkan Supabase untuk menyimpan)' : '';
  if (['buy', 'sell'].includes(record.type) && record.symbol) {
    const qty = record.qty != null ? record.qty : '';
    const price = record.price != null ? record.price : '';
    return `✅ ${label} ${record.symbol} ${qty} @ ${price} tercatat (${amt})${suffix}.`;
  }
  const cat = record.category ? ` · ${record.category}` : '';
  return `✅ ${label} ${amt}${cat} tercatat${suffix}.`;
}

// Normalize a parsed object (from telegramParser OR the voice LLM) into a check
// for whether it represents a transaction with a usable value.
function isTransactionParsed(parsed) {
  const isTxn =
    parsed &&
    parsed.intent === 'transaction' &&
    ['inflow', 'outflow', 'buy', 'sell'].includes(parsed.transactionType);
  const hasValue =
    parsed &&
    (Number(parsed.amount) > 0 ||
      (Number(parsed.quantity) > 0 && Number(parsed.price) > 0));
  return Boolean(isTxn && hasValue);
}

// Build the canonical transactions row from a parsed object + source text.
export function buildRecord(parsed, sourceText, userId) {
  const isTrade = ['buy', 'sell'].includes(parsed.transactionType);
  const amount =
    isTrade && (parsed.amount == null || Number(parsed.amount) === 0)
      ? safeNumber(parsed.quantity, 0, 1e12) * safeNumber(parsed.price, 0, 1e12)
      : safeNumber(parsed.amount, 0, 999999999999);

  return {
    date: new Date().toISOString().slice(0, 10),
    type: parsed.transactionType,
    category: parsed.category || (isTrade ? 'Investment' : 'Other'),
    subcategory: null,
    description: safeString(parsed.description || sourceText, 255),
    amount,
    currency: (parsed.currency || 'IDR').toUpperCase(),
    fx_rate: 1,
    amount_idr: safeNumber(parsed.amountIDR || amount, 0, 999999999999999),
    account: null,
    symbol: parsed.symbol || null,
    qty: parsed.quantity != null ? safeNumber(parsed.quantity, 0, 999999999) : null,
    price: parsed.price != null ? safeNumber(parsed.price, 0, 999999999999) : null,
    broker: null,
    notes: safeString(sourceText, 500),
    user_id: userId,
  };
}

// Persist a record (+ mirror trades into investment_transactions).
// Returns { error } on failure, or { data } on success.
async function persistRecord(db, userId, record) {
  const { data, error } = await db
    .from('transactions')
    .insert(record)
    .select()
    .single();
  if (error) return { error };

  if (['buy', 'sell'].includes(record.type) && record.symbol) {
    await db
      .from('investment_transactions')
      .insert({
        user_id: userId,
        type: record.type,
        symbol: record.symbol,
        qty: record.qty,
        price: record.price,
        amount_idr: record.amount_idr,
        broker: null,
        date: record.date,
        notes: record.notes,
      })
      .catch(() => {});
  }
  return { data };
}

/**
 * processParsed — given an already-parsed object, persist it if it's a
 * transaction. Returns the assistant result, or null if it's not a transaction
 * (so the caller can fall back to a general AI answer).
 *
 * In demo mode (no db), it still parses and returns a friendly reply WITHOUT
 * persisting, so the flow is testable before Supabase is connected.
 */
export async function processParsed({ db, userId, isDemo = false, parsed, sourceText }) {
  if (!isTransactionParsed(parsed)) return null;

  const record = buildRecord(parsed, sourceText, userId);

  if (isDemo || !db) {
    return { kind: 'transaction', reply: buildReply(record, { demo: true }), transaction: { ...record } };
  }

  const { data, error } = await persistRecord(db, userId, record);
  if (error) return { kind: 'error', reply: `Gagal menyimpan: ${error.message}`, error: error.message };
  return { kind: 'transaction', reply: buildReply(record), transaction: data };
}

/**
 * processTextMessage — full text pipeline used by /api/assistant/chat:
 * regex-parse the message; if it's a transaction, persist it; otherwise fall
 * back to the shared AI provider for a general answer.
 */
export async function processTextMessage({ db, userId, isDemo = false, message }) {
  const clean = safeString(message || '', 1000).trim();
  if (!clean) return { kind: 'error', reply: 'message is required', status: 400 };

  let parsed = null;
  try {
    parsed = parseTelegramMessage(clean);
  } catch {
    parsed = null;
  }

  const txnResult = await processParsed({ db, userId, isDemo, parsed, sourceText: clean });
  if (txnResult) return txnResult;

  // Not a transaction → best-effort general answer via the shared AI provider.
  try {
    const ai = await callAI({
      messages: [
        {
          role: 'system',
          content:
            'Kamu asisten keuangan WealthFolio. Jawab singkat, jelas, dan ramah dalam Bahasa Indonesia. Jika pengguna ingin mencatat transaksi, ingatkan format contoh: "keluar 50rb makan siang" atau "beli BBCA 100 @ 9500".',
        },
        { role: 'user', content: clean },
      ],
      caller: 'Assistant',
      max_tokens: 600,
    });
    return {
      kind: 'answer',
      reply: ai?.content || 'Maaf, aku belum bisa menjawab itu sekarang.',
    };
  } catch {
    return {
      kind: 'answer',
      reply:
        'Aku bisa langsung mencatat transaksimu. Coba ketik, misalnya: "keluar 50rb makan siang", "masuk gaji 8jt", atau "beli BBCA 100 @ 9500".',
    };
  }
}
