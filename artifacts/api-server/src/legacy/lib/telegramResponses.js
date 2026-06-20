const CURRENCY_SYMBOLS = {
  IDR: 'Rp',
  USD: '$',
  SGD: 'S$',
  NTD: 'NT$',
  HKD: 'HK$',
};

function formatAmount(amount, currency = 'IDR') {
  const symbol = CURRENCY_SYMBOLS[currency] || currency || 'Rp';
  const numeric = Number(amount) || 0;
  const formatted = ['IDR', 'NTD'].includes(currency)
    ? Math.round(numeric).toLocaleString()
    : numeric.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol} ${formatted}`;
}

function joinLines(lines) {
  return lines.filter(Boolean).join('\n');
}

export function buildConnectionMessage({ language = 'id', code, expiresAt, botUsername }) {
  const botLabel = botUsername ? `@${botUsername}` : 'bot Telegram';

  if (language === 'en') {
    return joinLines([
      'Telegram connection ready.',
      `Open ${botLabel} and send /start ${code}.`,
      `This link code expires at ${expiresAt}.`,
      'After linking, you can send natural-language transactions directly from Telegram.',
    ]);
  }

  return joinLines([
    'Koneksi Telegram siap.',
    `Buka ${botLabel} lalu kirim /start ${code}.`,
    `Kode ini kedaluwarsa pada ${expiresAt}.`,
    'Setelah terhubung, Anda bisa kirim transaksi natural language langsung dari Telegram.',
  ]);
}

export function buildDisconnectMessage(language = 'id') {
  return language === 'en'
    ? 'Telegram connection has been disconnected.'
    : 'Koneksi Telegram sudah diputus.';
}

export function buildHelpMessage(language = 'id') {
  if (language === 'en') {
    return joinLines([
      'Telegram commands:',
      '/start CODE - connect account',
      '/help - show this help',
      'Examples:',
      '- buy BBCA 100 @ 9500',
      '- salary 15000000',
      '- coffee 45000',
    ]);
  }

  return joinLines([
    'Perintah Telegram:',
    '/start CODE - hubungkan akun',
    '/help - tampilkan bantuan',
    'Contoh:',
    '- beli BBCA 100 @ 9500',
    '- gaji 15000000',
    '- kopi 45000',
  ]);
}

export function buildTransactionMessage({ language = 'id', parsed, inserted = false }) {
  const amount = formatAmount(parsed.amountIDR || parsed.amount, 'IDR');
  const tradeText = parsed.symbol ? ` (${parsed.symbol}${parsed.quantity ? ` x ${parsed.quantity}` : ''})` : '';
  const status = inserted ? (language === 'en' ? 'Saved' : 'Tersimpan') : (language === 'en' ? 'Captured' : 'Tertangkap');

  if (language === 'en') {
    return joinLines([
      `${status}: ${parsed.transactionType || 'transaction'} ${amount}${tradeText}`,
      `Category: ${parsed.category || 'Other'}`,
      parsed.description ? `Note: ${parsed.description}` : null,
    ]);
  }

  return joinLines([
    `${status}: ${parsed.transactionType || 'transaksi'} ${amount}${tradeText}`,
    `Kategori: ${parsed.category || 'Other'}`,
    parsed.description ? `Catatan: ${parsed.description}` : null,
  ]);
}

export function buildFallbackMessage(language = 'id') {
  return language === 'en'
    ? 'Message received, but I could not classify it yet. Send /help for examples.'
    : 'Pesan diterima, tetapi belum bisa diklasifikasikan. Kirim /help untuk contoh.';
}
