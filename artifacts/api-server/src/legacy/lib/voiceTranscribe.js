// lib/voiceTranscribe.js — Transcribe + parse a spoken expense via OpenRouter.
//
// OpenRouter has no dedicated speech-to-text endpoint, but multimodal models
// (Google Gemini) accept audio directly through the chat-completions API. We
// send the recorded clip and ask the model to (1) transcribe it verbatim and
// (2) extract a structured transaction. The structured output is normalized to
// the same shape telegramParser produces, so it flows through assistantCore.

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = process.env.OPENROUTER_VOICE_MODEL || 'google/gemini-2.5-flash';

const SYSTEM_PROMPT = `Kamu mesin pencatat keuangan untuk aplikasi WealthFolio (Bahasa Indonesia).
Tugasmu: dengarkan rekaman suara pengguna, transkripsikan apa adanya, lalu ekstrak jadi transaksi.

Aturan:
- "type": "outflow" untuk pengeluaran/beli barang, "inflow" untuk pemasukan/gaji, "buy" untuk beli saham/aset, "sell" untuk jual saham/aset.
- Pahami angka lisan & singkatan Indonesia: "lima puluh ribu"=50000, "50rb"=50000, "2jt"/"dua juta"=2000000, "1,5jt"=1500000.
- "amount" dalam angka penuh (tanpa pemisah ribuan). "currency" default "IDR".
- Untuk beli/jual saham: isi "symbol" (uppercase), "quantity", "price" jika disebut.
- "category" singkat (mis. "Makanan", "Transport", "Gaji", "Investment"). "description" ringkas.
- Jika rekaman BUKAN transaksi (mis. pertanyaan), set "is_transaction": false dan isi "reply" jawaban singkat & ramah dalam Bahasa Indonesia.
- Jika tidak ada nominal yang jelas pada transaksi, set "is_transaction": false dan minta pengguna mengulang dengan menyebut nominal di "reply".

Balas HANYA JSON valid dengan bentuk:
{"transcript": string, "is_transaction": boolean, "type": "outflow"|"inflow"|"buy"|"sell"|null, "amount": number|null, "currency": string, "category": string|null, "description": string|null, "symbol": string|null, "quantity": number|null, "price": number|null, "amount_idr": number|null, "reply": string|null}`;

// Best-effort JSON extraction. Handles plain JSON, ```json fenced blocks, and
// JSON embedded in surrounding prose. Always returns an object (never throws);
// on total failure returns {} so the caller falls back to a friendly reply.
function safeParseJson(text) {
  const str = String(text || '').trim();
  if (!str) return {};
  try {
    return JSON.parse(str);
  } catch {
    // ignore — try unwrapping below
  }
  const fenced = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // ignore
    }
  }
  const first = str.indexOf('{');
  const last = str.lastIndexOf('}');
  if (first !== -1 && last > first) {
    try {
      return JSON.parse(str.slice(first, last + 1));
    } catch {
      // ignore
    }
  }
  return {};
}

/**
 * transcribeAndParse — sends base64 audio to OpenRouter Gemini.
 * @param {string} audioBase64 - base64-encoded audio (no data: prefix)
 * @param {string} format - audio format hint, e.g. "wav", "mp3", "m4a"
 * @returns {Promise<{transcript: string, parsed: object|null, reply: string|null, raw: object}>}
 */
export async function transcribeAndParse(audioBase64, format = 'wav') {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not configured');

  const resp = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://replit.com',
      'X-Title': 'WealthFolio Voice',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8192,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Transkripsikan dan ekstrak transaksi dari rekaman ini.' },
            { type: 'input_audio', input_audio: { data: audioBase64, format } },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(58000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`OpenRouter ${resp.status}: ${errText.slice(0, 300)}`);
  }

  const data = await resp.json();

  // message.content may be a plain string, or (with some providers) an array
  // of content blocks like [{ type: 'text', text: '...' }].
  const rawContent = data?.choices?.[0]?.message?.content;
  let content = '';
  if (typeof rawContent === 'string') {
    content = rawContent;
  } else if (Array.isArray(rawContent)) {
    content = rawContent
      .map((b) => (typeof b === 'string' ? b : b?.text || ''))
      .join('');
  }

  const json = safeParseJson(content);

  const transcript = String(json.transcript || '').trim();

  const parsed = json.is_transaction
    ? {
        intent: 'transaction',
        transactionType: json.type,
        amount: json.amount,
        currency: json.currency || 'IDR',
        category: json.category,
        description: json.description,
        symbol: json.symbol,
        quantity: json.quantity,
        price: json.price,
        amountIDR: json.amount_idr,
      }
    : null;

  return { transcript, parsed, reply: json.reply || null, raw: json };
}
