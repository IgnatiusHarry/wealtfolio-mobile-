import supabaseServer from './supabaseServer';
import { safeString, safeNumber } from './inputValidator';
import { buildLinkCodeExpiry, generateLinkCode, isLinkCodeExpired, normalizeLinkCode } from './telegramTokens';
import { buildConnectionMessage, buildDisconnectMessage, buildFallbackMessage, buildHelpMessage, buildTransactionMessage } from './telegramResponses';
import { parseStartCommand, parseTelegramMessage } from './telegramParser';

function getWebhookSecret(req) {
  return req.headers['x-telegram-bot-api-secret-token'] || req.headers['x-telegram-webhook-secret-token'] || '';
}

function getBotToken() {
  return process.env.TELEGRAM_BOT_TOKEN || '';
}

function getBotUsername() {
  return process.env.TELEGRAM_BOT_USERNAME || '';
}

function getBaseUrl() {
  return (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_APP_BASE_URL || '').replace(/\/$/, '');
}

function buildTelegramStartLink(botUsername, linkCode) {
  if (!botUsername || !linkCode) return null;
  const username = String(botUsername).replace(/^@/, '').trim();
  if (!username) return null;
  return `https://t.me/${username}?start=${encodeURIComponent(linkCode)}`;
}

async function sendTelegramMessage(chatId, text) {
  const token = getBotToken();
  if (!token || !chatId || !text) return { sent: false };

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });

  return { sent: response.ok, status: response.status };
}

export function validateTelegramWebhook(req) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  if (!expected) return { valid: true, reason: 'not_configured' };
  const actual = getWebhookSecret(req);
  return { valid: actual === expected, reason: actual === expected ? null : 'invalid_secret' };
}

export async function generateTelegramConnection(userId, language = 'id', manualLinkCode = null) {
  const db = supabaseServer;
  const preferredCode = manualLinkCode || generateLinkCode();
  const expiresAt = buildLinkCodeExpiry(30);

  const { data: existing } = await db.from('telegram_connections').select('*').eq('user_id', String(userId)).maybeSingle();
  let linkCode = preferredCode;

  const { data: codeOwner } = await db
    .from('telegram_connections')
    .select('user_id')
    .eq('link_code', preferredCode)
    .maybeSingle();

  const occupiedByOtherUser = codeOwner?.user_id && String(codeOwner.user_id) !== String(userId);
  if (occupiedByOtherUser && manualLinkCode) {
    throw new Error('Link code already used by another account');
  }

  if (occupiedByOtherUser && !manualLinkCode) {
    linkCode = generateLinkCode();
  }

  const payload = {
    user_id: String(userId),
    link_code: linkCode,
    link_code_expires_at: expiresAt,
    is_active: existing?.is_active || false,
    language: language || existing?.language || 'id',
    updated_at: new Date().toISOString(),
  };

  const query = existing
    ? db.from('telegram_connections').update(payload).eq('user_id', String(userId)).select('*').maybeSingle()
    : db.from('telegram_connections').insert(payload).select('*').single();

  const { data, error } = await query;
  if (error) throw error;

  return data;
}

export async function getTelegramConnectionStatus(userId) {
  const db = supabaseServer;
  const { data: connection, error } = await db.from('telegram_connections').select('*').eq('user_id', String(userId)).maybeSingle();
  if (error) throw error;

  let session = null;
  if (connection?.id) {
    const sessionRes = await db.from('telegram_sessions').select('*').eq('connection_id', connection.id).maybeSingle();
    session = sessionRes.data || null;
  }

  let webhookLastHitAt = null;
  let lastErrorReason = null;
  let recentEvents = [];
  if (connection?.id) {
    const [lastWebhookRes, lastErrorRes, recentEventsRes] = await Promise.all([
      db
        .from('telegram_messages_log')
        .select('created_at,direction,status')
        .eq('connection_id', connection.id)
        .eq('direction', 'inbound')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('telegram_messages_log')
        .select('created_at,message_text,parsed_payload')
        .eq('connection_id', connection.id)
        .eq('status', 'error')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('telegram_messages_log')
        .select('created_at,direction,status,intent,message_text')
        .eq('connection_id', connection.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    webhookLastHitAt = lastWebhookRes.data?.created_at || null;

    const errorPayload = lastErrorRes.data?.parsed_payload || {};
    const payloadReason = errorPayload.error || errorPayload.reason || null;
    lastErrorReason = payloadReason || lastErrorRes.data?.message_text || null;
    recentEvents = recentEventsRes.data || [];
  }

  const botUsername = getBotUsername() || null;
  const startLink = buildTelegramStartLink(botUsername, connection?.link_code);

  return {
    connection,
    session,
    diagnostics: {
      botTokenConfigured: !!getBotToken(),
      webhookSecretConfigured: !!process.env.TELEGRAM_WEBHOOK_SECRET,
      baseUrlConfigured: !!getBaseUrl(),
      botUsername,
      webhookLastHitAt,
      lastErrorReason,
    },
    links: {
      telegramStart: startLink,
    },
    recentEvents,
  };
}

export async function runTelegramWebhookTest(userId) {
  const db = supabaseServer;
  const { data: connection, error } = await db.from('telegram_connections').select('*').eq('user_id', String(userId)).maybeSingle();
  if (error) throw error;
  if (!connection) {
    throw new Error('Telegram connection not initialized for this user');
  }

  const token = getBotToken();
  if (!token) {
    throw new Error('Telegram bot token is not configured on server');
  }

  const [meResponse, webhookInfoResponse] = await Promise.all([
    fetch(`https://api.telegram.org/bot${token}/getMe`, { method: 'GET' }),
    fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`, { method: 'GET' }),
  ]);

  const meBody = await meResponse.json().catch(() => ({}));
  const webhookBody = await webhookInfoResponse.json().catch(() => ({}));
  const webhookInfo = webhookBody?.result || {};

  const baseUrl = getBaseUrl();
  const expectedWebhookPath = '/api/telegram/webhook';
  const expectedWebhookUrl = baseUrl ? `${baseUrl}${expectedWebhookPath}` : null;
  const actualWebhookUrl = webhookInfo.url || null;

  const isBotReachable = meResponse.ok && !!meBody?.ok;
  const isWebhookConfigured = !!actualWebhookUrl;
  const isWebhookMatching = expectedWebhookUrl ? actualWebhookUrl === expectedWebhookUrl : isWebhookConfigured;
  const ok = isBotReachable && isWebhookConfigured && isWebhookMatching;

  const reason = !isBotReachable
    ? `getMe failed: HTTP ${meResponse.status}`
    : !isWebhookConfigured
      ? 'Webhook URL is empty on Telegram side'
      : !isWebhookMatching
        ? `Webhook URL mismatch. expected=${expectedWebhookUrl || 'n/a'} actual=${actualWebhookUrl}`
        : null;

  await logTelegramMessage({
    connection_id: connection.id,
    telegram_user_id: connection.telegram_user_id,
    telegram_chat_id: connection.telegram_chat_id,
    direction: 'outbound',
    message_text: reason || 'Webhook test passed',
    intent: 'webhook_test',
    parsed_payload: {
      isBotReachable,
      isWebhookConfigured,
      isWebhookMatching,
      expectedWebhookUrl,
      actualWebhookUrl,
      pendingUpdateCount: webhookInfo.pending_update_count ?? null,
      lastErrorDate: webhookInfo.last_error_date ?? null,
      lastErrorMessage: webhookInfo.last_error_message || null,
      reason,
    },
    status: ok ? 'processed' : 'error',
  });

  return {
    ok,
    reason,
    checks: {
      isBotReachable,
      isWebhookConfigured,
      isWebhookMatching,
    },
    webhook: {
      expectedWebhookUrl,
      actualWebhookUrl,
      pendingUpdateCount: webhookInfo.pending_update_count ?? 0,
      lastErrorMessage: webhookInfo.last_error_message || null,
      hasCustomCertificate: !!webhookInfo.has_custom_certificate,
    },
  };
}

export async function disconnectTelegramConnection(userId) {
  const db = supabaseServer;
  const { data: connection, error } = await db.from('telegram_connections').select('*').eq('user_id', String(userId)).maybeSingle();
  if (error) throw error;
  if (!connection) return { connection: null };

  const updatePayload = {
    is_active: false,
    link_code: null,
    link_code_expires_at: null,
    telegram_user_id: null,
    telegram_chat_id: null,
    telegram_username: null,
    bot_username: null,
    last_seen_at: null,
    updated_at: new Date().toISOString(),
  };

  const sessionDelete = db.from('telegram_sessions').delete().eq('connection_id', connection.id);
  const connectionUpdate = db.from('telegram_connections').update(updatePayload).eq('id', connection.id).select('*').maybeSingle();
  const [sessionResult, connectionResult] = await Promise.all([sessionDelete, connectionUpdate]);

  if (connectionResult.error) throw connectionResult.error;
  if (sessionResult.error) throw sessionResult.error;

  return { connection: connectionResult.data };
}

async function upsertSession(connectionId, values) {
  const db = supabaseServer;
  const payload = {
    connection_id: connectionId,
    ...values,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await db.from('telegram_sessions').select('*').eq('connection_id', connectionId).maybeSingle();
  if (existing) {
    const { data, error } = await db.from('telegram_sessions').update(payload).eq('connection_id', connectionId).select('*').maybeSingle();
    if (error) throw error;
    return data;
  }

  const { data, error } = await db.from('telegram_sessions').insert(payload).select('*').single();
  if (error) throw error;
  return data;
}

async function logTelegramMessage(entry) {
  const db = supabaseServer;
  const payload = {
    connection_id: entry.connection_id || null,
    telegram_update_id: entry.telegram_update_id ?? null,
    telegram_message_id: entry.telegram_message_id ?? null,
    telegram_user_id: entry.telegram_user_id ?? null,
    telegram_chat_id: entry.telegram_chat_id ?? null,
    direction: entry.direction,
    message_text: safeString(entry.message_text || '', 4000),
    intent: entry.intent || null,
    parsed_payload: entry.parsed_payload || {},
    status: entry.status || 'processed',
  };

  const { data, error } = await db.from('telegram_messages_log').insert(payload).select('*').single();
  if (error) {
    if (/unique/i.test(error.message) || /duplicate/i.test(error.message)) {
      return { duplicate: true };
    }
    throw error;
  }

  return { data, duplicate: false };
}

async function insertTransactionFromTelegram(connection, parsed, messageText) {
  const db = supabaseServer;
  const today = new Date().toISOString().slice(0, 10);
  const record = {
    date: today,
    type: parsed.transactionType || 'outflow',
    category: parsed.category || 'Other',
    subcategory: null,
    description: safeString(parsed.description || messageText || '', 255),
    amount: safeNumber(parsed.amount, 0, 999999999999),
    currency: parsed.currency || 'IDR',
    fx_rate: 1,
    amount_idr: safeNumber(parsed.amountIDR || parsed.amount, 0, 999999999999999),
    account: null,
    symbol: parsed.symbol || null,
    qty: parsed.quantity != null ? safeNumber(parsed.quantity, 0, 999999999) : null,
    price: parsed.price != null ? safeNumber(parsed.price, 0, 999999999999) : null,
    broker: null,
    notes: safeString(messageText || '', 500),
    user_id: String(connection.user_id),
  };

  const { data, error } = await db.from('transactions').insert(record).select('*').single();
  
  if (error) {
    console.error('[Telegram] Transaction insert failed:', error.message, record);
    return { inserted: false, error };
  }

  if (['buy', 'sell'].includes(record.type) && record.symbol) {
    await db.from('investment_transactions').insert({
      user_id: record.user_id,
      type: record.type,
      symbol: record.symbol,
      qty: record.qty,
      price: record.price,
      amount_idr: record.amount_idr,
      broker: record.broker,
      date: record.date,
      notes: record.notes,
    }).catch((e) => console.error('[Telegram] Investment sync failed:', e.message));
  }

  return { inserted: true, data };
}

export async function handleTelegramUpdate(update) {
  const db = supabaseServer;
  const message = update?.message || update?.edited_message || update?.callback_query?.message || null;
  if (!message) {
    return { status: 'ignored', reason: 'no_message' };
  }

  const telegramUserId = message.from?.id || update?.message?.from?.id || null;
  const telegramChatId = message.chat?.id || null;
  const telegramMessageId = message.message_id || null;
  const telegramUpdateId = update?.update_id ?? null;
  const messageText = safeString(message.text || message.caption || '', 4000);
  const language = (message.from?.language_code || 'id').toLowerCase().startsWith('en') ? 'en' : 'id';

  let connection = null;

  if (telegramUserId || telegramChatId) {
    const { data } = await db
      .from('telegram_connections')
      .select('*')
      .or(`telegram_user_id.eq.${telegramUserId || 0},telegram_chat_id.eq.${telegramChatId || 0}`)
      .maybeSingle();
    connection = data || null;
  }

  if (!connection && messageText) {
    const startCode = parseStartCommand(messageText);
    if (startCode) {
      const normalizedCode = normalizeLinkCode(startCode);
      const { data: pendingConnection } = await db
        .from('telegram_connections')
        .select('*')
        .eq('link_code', normalizedCode)
        .maybeSingle();

      if (pendingConnection && !isLinkCodeExpired(pendingConnection.link_code_expires_at)) {
        const updatedConnection = await db.from('telegram_connections').update({
          telegram_user_id: telegramUserId,
          telegram_chat_id: telegramChatId,
          telegram_username: message.from?.username || null,
          bot_username: getBotUsername() || null,
          is_active: true,
          last_seen_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq('id', pendingConnection.id).select('*').maybeSingle();

        if (updatedConnection.error) throw updatedConnection.error;
        connection = updatedConnection.data;

        await upsertSession(connection.id, {
          state: 'idle',
          pending_intent: null,
          pending_payload: {},
          last_input: messageText,
          last_interaction_at: new Date().toISOString(),
        });

        await logTelegramMessage({
          connection_id: connection.id,
          telegram_update_id: telegramUpdateId,
          telegram_message_id: telegramMessageId,
          telegram_user_id: telegramUserId,
          telegram_chat_id: telegramChatId,
          direction: 'inbound',
          message_text: messageText,
          intent: 'connect',
          parsed_payload: { code: normalizedCode },
          status: 'processed',
        });

        const responseText = buildConnectionMessage({
          language: connection.language || language,
          code: normalizedCode,
          expiresAt: connection.link_code_expires_at,
          botUsername: getBotUsername(),
        });
        await sendTelegramMessage(telegramChatId, responseText);

        await logTelegramMessage({
          connection_id: connection.id,
          telegram_user_id: telegramUserId,
          telegram_chat_id: telegramChatId,
          direction: 'outbound',
          message_text: responseText,
          intent: 'connect_ack',
          parsed_payload: { code: normalizedCode },
          status: 'processed',
        });

        return { status: 'connected', responseText, connection };
      }

      return { status: 'invalid_code', responseText: buildFallbackMessage(language) };
    }
  }

  if (!connection) {
    if (telegramUserId || telegramChatId) {
      await logTelegramMessage({
        connection_id: null,
        telegram_update_id: telegramUpdateId,
        telegram_message_id: telegramMessageId,
        telegram_user_id: telegramUserId,
        telegram_chat_id: telegramChatId,
        direction: 'inbound',
        message_text: messageText,
        intent: 'unlinked',
        parsed_payload: {},
        status: 'ignored',
      }).catch(() => {});
    }

    return { status: 'ignored', reason: 'no_connection' };
  }

  await db.from('telegram_connections').update({ last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', connection.id);

  const inboundLog = await logTelegramMessage({
    connection_id: connection.id,
    telegram_update_id: telegramUpdateId,
    telegram_message_id: telegramMessageId,
    telegram_user_id: telegramUserId,
    telegram_chat_id: telegramChatId,
    direction: 'inbound',
    message_text: messageText,
    intent: null,
    parsed_payload: {},
    status: 'processed',
  });

  if (inboundLog?.duplicate) {
    return { status: 'duplicate' };
  }

  const normalizedText = messageText.trim();
  if (!normalizedText) {
    return { status: 'ignored', reason: 'empty_message' };
  }

  if (/^\/(help|menu)\b/i.test(normalizedText)) {
    const responseText = buildHelpMessage(connection.language || language);
    await sendTelegramMessage(telegramChatId, responseText);
    await logTelegramMessage({
      connection_id: connection.id,
      telegram_user_id: telegramUserId,
      telegram_chat_id: telegramChatId,
      direction: 'outbound',
      message_text: responseText,
      intent: 'help',
      parsed_payload: {},
      status: 'processed',
    });
    return { status: 'handled', responseText };
  }

  if (/^\/(disconnect|stop)\b/i.test(normalizedText)) {
    const responseText = buildDisconnectMessage(connection.language || language);
    await sendTelegramMessage(telegramChatId, responseText);
    await db.from('telegram_connections').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', connection.id);
    await logTelegramMessage({
      connection_id: connection.id,
      telegram_user_id: telegramUserId,
      telegram_chat_id: telegramChatId,
      direction: 'outbound',
      message_text: responseText,
      intent: 'disconnect',
      parsed_payload: {},
      status: 'processed',
    });
    return { status: 'handled', responseText };
  }

  const parsed = parseTelegramMessage(normalizedText);

  if (parsed.intent === 'transaction' && !parsed.needsAmount) {
    const inserted = await insertTransactionFromTelegram(connection, parsed, normalizedText);
    const responseText = buildTransactionMessage({
      language: connection.language || language,
      parsed,
      inserted: !!inserted.inserted,
    });

    await sendTelegramMessage(telegramChatId, responseText);
    await logTelegramMessage({
      connection_id: connection.id,
      telegram_user_id: telegramUserId,
      telegram_chat_id: telegramChatId,
      direction: 'outbound',
      message_text: responseText,
      intent: parsed.transactionType,
      parsed_payload: {
        ...parsed,
        error: inserted.error?.message || (!inserted.inserted ? 'Transaction insert failed' : null),
      },
      status: inserted.inserted ? 'processed' : 'error',
    });

    await upsertSession(connection.id, {
      state: 'idle',
      pending_intent: null,
      pending_payload: {},
      last_input: normalizedText,
      last_interaction_at: new Date().toISOString(),
    });

    return { status: 'handled', parsed, inserted: !!inserted.inserted, responseText };
  }

  const responseText = parsed.intent === 'help'
    ? buildHelpMessage(connection.language || language)
    : buildFallbackMessage(connection.language || language);

  await sendTelegramMessage(telegramChatId, responseText);
  await logTelegramMessage({
    connection_id: connection.id,
    telegram_user_id: telegramUserId,
    telegram_chat_id: telegramChatId,
    direction: 'outbound',
    message_text: responseText,
    intent: parsed.intent,
    parsed_payload: parsed,
    status: 'processed',
  });

  await upsertSession(connection.id, {
    state: 'idle',
    pending_intent: parsed.intent,
    pending_payload: parsed,
    last_input: normalizedText,
    last_interaction_at: new Date().toISOString(),
  });

  return { status: 'handled', parsed, responseText };
}
