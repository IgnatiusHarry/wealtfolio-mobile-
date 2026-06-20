const FX_RATES = {
  IDR: 1,
  USD: 16000,
  SGD: 12000,
  NTD: 500,
  HKD: 2000,
};

const CATEGORY_RULES = [
  { category: 'Salary', patterns: [/gaji/i, /salary/i, /upah/i, /payout/i] },
  { category: 'Food', patterns: [/makan/i, /coffee/i, /kopi/i, /lunch/i, /dinner/i, /sarapan/i] },
  { category: 'Transport', patterns: [/transport/i, /bensin/i, /bbm/i, /grab/i, /gocar/i, /taxi/i, /ojek/i] },
  { category: 'Rent', patterns: [/sewa/i, /rent/i, /kos/i, /kontrakan/i] },
  { category: 'Investment', patterns: [/invest/i, /saham/i, /stock/i, /etf/i, /reksa dana/i] },
  { category: 'Fee', patterns: [/fee/i, /biaya/i, /charge/i, /administrasi/i, /admin/i] },
  { category: 'Shopping', patterns: [/belanja/i, /shop/i, /shopping/i, /tokopedia/i, /shopee/i] },
];

function normalizeText(text) {
  return (text || '').toString().trim().replace(/\s+/g, ' ');
}

function parseAmount(text) {
  const compact = normalizeText(text).replace(/,/g, '.');
  const match = compact.match(/(?:rp|idr|usd|sgd|ntd|hkd)?\s*([0-9][0-9.]*?(?:\.[0-9]+)?)\s*(jt|juta|rb|ribu|k|miliar|m|usd|sgd|ntd|hkd)?/i);

  if (!match) return { amount: 0, currency: 'IDR' };

  const rawNumber = match[1].replace(/\./g, '');
  const baseValue = parseFloat(rawNumber);
  if (!Number.isFinite(baseValue)) return { amount: 0, currency: 'IDR' };

  const unit = (match[2] || '').toLowerCase();
  let multiplier = 1;
  let currency = 'IDR';

  if (unit === 'jt' || unit === 'juta') multiplier = 1000000;
  if (unit === 'rb' || unit === 'ribu' || unit === 'k') multiplier = 1000;
  if (unit === 'miliar') multiplier = 1000000000;
  if (unit === 'm') multiplier = 1000000;
  if (unit === 'usd') currency = 'USD';
  if (unit === 'sgd') currency = 'SGD';
  if (unit === 'ntd') currency = 'NTD';
  if (unit === 'hkd') currency = 'HKD';

  const explicitCurrency = compact.match(/\b(usd|sgd|ntd|hkd|idr|rp)\b/i)?.[1]?.toUpperCase();
  if (explicitCurrency === 'RP' || explicitCurrency === 'IDR') currency = 'IDR';
  if (['USD', 'SGD', 'NTD', 'HKD'].includes(explicitCurrency)) currency = explicitCurrency;

  return { amount: baseValue * multiplier, currency };
}

function extractCategory(text) {
  for (const rule of CATEGORY_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(text))) {
      return rule.category;
    }
  }
  return 'Other';
}

function extractTradeDetails(text) {
  const upper = text.toUpperCase();
  const symbol = upper.match(/\b[A-Z]{2,8}\b/)?.[0] || null;
  const quantityMatch = text.match(/([0-9][0-9.,]*)\s*(lot|lembar|pcs|unit|saham|shares?)/i);
  const priceMatch = text.match(/(?:@|harga|price|at)\s*(?:rp\s*)?([0-9][0-9.,]*)/i);
  const quantity = quantityMatch ? parseFloat(quantityMatch[1].replace(/\./g, '').replace(/,/g, '.')) : null;
  const price = priceMatch ? parseFloat(priceMatch[1].replace(/\./g, '').replace(/,/g, '.')) : null;

  return {
    symbol,
    quantity: Number.isFinite(quantity) ? quantity : null,
    price: Number.isFinite(price) ? price : null,
  };
}

function classifyIntent(text) {
  const value = text.toLowerCase();

  if (!value) {
    return { intent: 'unknown', confidence: 0 };
  }

  if (/^\/(start|help|menu)\b/.test(value)) {
    return { intent: value.startsWith('/start') ? 'connect' : 'help', confidence: 1 };
  }

  if (/\b(bantuan|help|menu|fitur|command)\b/.test(value)) {
    return { intent: 'help', confidence: 0.95 };
  }

  if (/\b(saldo|net worth|portofolio|portfolio|rekening|asset|aset)\b/.test(value)) {
    return { intent: 'query', confidence: 0.9 };
  }

  if (/\b(transfer|pindah|kirim antar|move)\b/.test(value)) {
    return { intent: 'transaction', transactionType: 'transfer', confidence: 0.92 };
  }

  if (/\b(jual|sell|exit)\b/.test(value)) {
    return { intent: 'transaction', transactionType: 'sell', confidence: 0.92 };
  }

  if (/\b(beli|buy|top up|invest|saham|stock|etf|order)\b/.test(value)) {
    return { intent: 'transaction', transactionType: 'buy', confidence: 0.9 };
  }

  if (/\b(gaji|salary|income|pemasukan|masuk|bonus|refund|dividend|bunga)\b/.test(value)) {
    return { intent: 'transaction', transactionType: 'inflow', confidence: 0.88 };
  }

  if (/\b(bayar|expense|pengeluaran|makan|belanja|jajan|transport|biaya|fee|tagihan|rent|sewa)\b/.test(value)) {
    return { intent: 'transaction', transactionType: 'outflow', confidence: 0.88 };
  }

  return { intent: 'unknown', confidence: 0.35 };
}

export function parseTelegramMessage(text) {
  const message = normalizeText(text);
  const intentData = classifyIntent(message);
  const amountData = parseAmount(message);
  const trade = extractTradeDetails(message);
  const category = extractCategory(message);

  let transactionType = intentData.transactionType || 'outflow';
  if (intentData.intent === 'transaction' && /\b(bayar|expense|pengeluaran|jajan|belanja|makan|tagihan|sewa|fee)\b/i.test(message)) {
    transactionType = 'outflow';
  }
  if (intentData.intent === 'transaction' && /\b(gaji|salary|income|bonus|refund|dividend|bunga)\b/i.test(message)) {
    transactionType = 'inflow';
  }

  if (trade.symbol && /\b(beli|buy)\b/i.test(message)) {
    transactionType = 'buy';
  }
  if (trade.symbol && /\b(jual|sell)\b/i.test(message)) {
    transactionType = 'sell';
  }

  const amount = amountData.amount || (trade.quantity && trade.price ? trade.quantity * trade.price : 0);
  const currency = amountData.currency || 'IDR';
  const amountIDR = currency === 'IDR' ? amount : amount * (FX_RATES[currency] || 1);

  const description = message
    .replace(/\b(\/(start|help|menu))\b/i, '')
    .replace(/\b(rp|idr|usd|sgd|ntd|hkd)\b/i, '')
    .trim();

  return {
    intent: intentData.intent,
    confidence: intentData.confidence,
    transactionType,
    category,
    amount,
    currency,
    amountIDR,
    symbol: trade.symbol,
    quantity: trade.quantity,
    price: trade.price,
    description: description || message,
    needsAmount: intentData.intent === 'transaction' && amount <= 0,
  };
}

export function parseStartCommand(text) {
  const match = normalizeText(text).match(/^\/start\s+([A-Z0-9-]{4,16})/i);
  return match ? match[1].toUpperCase() : null;
}
