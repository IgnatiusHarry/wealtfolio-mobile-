import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, ExternalLink, Link2, MessageCircle, Power, RefreshCw, ShieldCheck, Wifi } from 'lucide-react';

function StatusPill({ active, label }) {
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 700,
      color: active ? '#10b981' : '#f59e0b',
      background: active ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)',
      border: `1px solid ${active ? 'rgba(16,185,129,0.25)' : 'rgba(245,158,11,0.25)'}`,
    }}>
      {label}
    </span>
  );
}

export default function TelegramSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [status, setStatus] = useState(null);
  const [connection, setConnection] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);
  const [links, setLinks] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [manualLinkCode, setManualLinkCode] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('id');

  const refresh = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/telegram/status');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Unable to load Telegram status');
      setConnection(json.connection || null);
      setDiagnostics(json.diagnostics || null);
      setLinks(json.links || null);
      setRecentEvents(json.recentEvents || []);
      setStatus(json.connection?.is_active ? 'connected' : 'idle');
    } catch (error) {
      setStatus('error');
      if (!silent) {
        toast.error(error.message || 'Failed to load Telegram status');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    refresh(false);

    const intervalId = setInterval(() => {
      refresh(true);
    }, 30000);

    return () => clearInterval(intervalId);
  }, []);

  const linkCode = useMemo(() => connection?.link_code || '', [connection]);
  const telegramStartUrl = links?.telegramStart || null;
  const webhookHealth = useMemo(() => getWebhookHealth(diagnostics), [diagnostics]);

  const handleConnect = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/telegram/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: preferredLanguage,
          linkCode: manualLinkCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Unable to create Telegram link code');
      setConnection(json.connection || null);
      setDiagnostics(json.diagnostics || null);
      setLinks(json.links || null);
      setStatus('pending');
      toast.success('Telegram link code created');
    } catch (error) {
      toast.error(error.message || 'Failed to connect Telegram');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/telegram/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Unable to disconnect Telegram');
      setConnection(json.connection || null);
      setStatus('idle');
      toast.success('Telegram disconnected');
    } catch (error) {
      toast.error(error.message || 'Failed to disconnect Telegram');
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    try {
      const res = await fetch('/api/telegram/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Webhook test failed');

      if (json.ok) {
        toast.success('Webhook test passed');
      } else {
        toast.error(json.reason || 'Webhook test found issues');
      }

      await refresh(true);
    } catch (error) {
      toast.error(error.message || 'Failed to test webhook');
    } finally {
      setTestingWebhook(false);
    }
  };

  const copyCode = async () => {
    if (!linkCode) return;
    try {
      await navigator.clipboard.writeText(linkCode);
      toast.success('Link code copied');
    } catch {
      toast.error('Unable to copy link code');
    }
  };

  const connectInstruction = connection?.link_code
    ? `Send /start ${connection.link_code} to your bot.`
    : 'Generate or paste a temporary code, then send it to the bot with /start CODE.';

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div className="section-title" style={{ marginBottom: 6 }}>Telegram Integration</div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, maxWidth: 640 }}>
            Connect Telegram to capture natural-language transactions, quick balance checks, and lightweight workflow updates.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <StatusPill active={connection?.is_active} label={connection?.is_active ? 'Connected' : 'Not connected'} />
          <StatusPill active={!!diagnostics?.botTokenConfigured} label={diagnostics?.botTokenConfigured ? 'Bot ready' : 'Bot token missing'} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {[
          { label: 'Telegram username', value: connection?.telegram_username || '-' },
          { label: 'Link expires', value: connection?.link_code_expires_at ? new Date(connection.link_code_expires_at).toLocaleString() : '-' },
          { label: 'Webhook last hit', value: diagnostics?.webhookLastHitAt ? new Date(diagnostics.webhookLastHitAt).toLocaleString() : '-' },
          { label: 'Webhook secret', value: diagnostics?.webhookSecretConfigured ? 'Configured' : 'Not configured' },
          { label: 'Last seen', value: connection?.last_seen_at ? new Date(connection.last_seen_at).toLocaleString() : '-' },
          { label: 'Last error reason', value: diagnostics?.lastErrorReason || '-' },
        ].map((item) => (
          <div key={item.label} style={{ padding: 16, borderRadius: 14, border: '1px solid var(--border-color)', background: 'var(--bg-root)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{item.label}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5 }}>{item.value}</div>
          </div>
        ))}
      </div>

      <div style={{ padding: 16, borderRadius: 16, border: '1px solid rgba(245,158,11,0.2)', background: 'linear-gradient(180deg, rgba(245,158,11,0.08), rgba(6,182,212,0.05))' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, color: 'var(--text-primary)', fontWeight: 700 }}>
          <Wifi size={16} /> Connection flow
        </div>
        <div style={{ marginBottom: 10 }}>
          <span style={healthPillStyle(webhookHealth.tone)}>{webhookHealth.label}</span>
          <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>{webhookHealth.detail}</div>
        </div>
        <div style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>
          {connectInstruction}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 12 }}>
          <div>
            <div style={fieldLabelStyle}>Preferred language</div>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} style={fieldStyle}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <div style={fieldLabelStyle}>Telegram link code</div>
            <input
              value={manualLinkCode}
              onChange={(e) => setManualLinkCode(e.target.value.toUpperCase())}
              placeholder="Optional: paste CODE here"
              style={fieldStyle}
              maxLength={16}
              autoComplete="off"
            />
          </div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 12 }}>
          Bot token dan webhook secret tetap server-side. User cukup memasukkan kode pairing di sini, lalu kirim /start CODE ke bot.
        </div>
        {telegramStartUrl ? (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 12 }}>
            Quick connect link siap: klik Open Telegram untuk langsung membuka bot dengan start code akun ini.
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={handleConnect} disabled={saving} style={actionStyle('var(--accent-indigo)')}>
            {saving ? 'Working...' : manualLinkCode.trim() ? 'Save code' : 'Generate link code'}
          </button>
          <button
            onClick={handleTestWebhook}
            disabled={testingWebhook}
            style={secondaryActionStyle(testingWebhook)}
          >
            <RefreshCw size={14} /> {testingWebhook ? 'Testing...' : 'Test webhook now'}
          </button>
          <a
            href={telegramStartUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            style={secondaryActionStyle(!telegramStartUrl)}
            onClick={(e) => {
              if (!telegramStartUrl) e.preventDefault();
            }}
          >
            <ExternalLink size={14} /> Open Telegram
          </a>
          <button onClick={copyCode} disabled={!linkCode} style={secondaryActionStyle(!linkCode)}>
            <Copy size={14} /> Copy code
          </button>
          <button onClick={handleDisconnect} disabled={saving || !connection?.is_active} style={dangerActionStyle(!connection?.is_active)}>
            <Power size={14} /> Disconnect
          </button>
          <button onClick={refresh} disabled={loading} style={secondaryActionStyle(false)}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {[
          { icon: <MessageCircle size={16} />, label: 'Natural-language capture', value: 'Parse transactions from short Telegram messages.' },
          { icon: <Link2 size={16} />, label: 'Temporary pairing code', value: 'Link your account with a short-lived /start code.' },
          { icon: <ShieldCheck size={16} />, label: 'Safe logging', value: 'Every inbound and outbound message is logged with dedup keys.' },
        ].map((item) => (
          <div key={item.label} style={{ padding: 16, borderRadius: 14, border: '1px solid var(--border-color)', background: 'var(--bg-root)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 700 }}>
              {item.icon}
              {item.label}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>{item.value}</div>
          </div>
        ))}
      </div>

      <div style={{ padding: 16, borderRadius: 14, border: '1px solid var(--border-color)', background: 'var(--bg-root)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Recent Telegram Events</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Latest 10 logs</div>
        </div>
        {!recentEvents.length ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>No events yet.</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {recentEvents.map((event, idx) => (
              <div
                key={`${event.created_at}-${idx}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '140px 80px 80px 1fr',
                  gap: 8,
                  alignItems: 'center',
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(event.created_at).toLocaleString()}</div>
                <div style={eventTagStyle('dir', event.direction)}>{event.direction || '-'}</div>
                <div style={eventTagStyle('status', event.status)}>{event.status || '-'}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {(event.intent ? `[${event.intent}] ` : '') + (event.message_text || '-')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {loading ? <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading Telegram status...</div> : null}
      {status === 'error' ? <div style={{ color: 'var(--accent-red)', fontSize: 13 }}>Telegram status could not be loaded.</div> : null}
    </div>
  );
}

function eventTagStyle(kind, value) {
  if (kind === 'dir') {
    const inbound = String(value || '').toLowerCase() === 'inbound';
    return {
      fontSize: 11,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      color: inbound ? '#06b6d4' : '#a78bfa',
    };
  }

  const normalized = String(value || '').toLowerCase();
  if (normalized === 'processed') {
    return {
      fontSize: 11,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      color: '#10b981',
    };
  }
  if (normalized === 'error') {
    return {
      fontSize: 11,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      color: '#ef4444',
    };
  }
  return {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#f59e0b',
  };
}

function getWebhookHealth(diagnostics) {
  const lastHit = diagnostics?.webhookLastHitAt ? new Date(diagnostics.webhookLastHitAt) : null;
  const lastError = diagnostics?.lastErrorReason || null;

  if (lastError) {
    return {
      tone: 'error',
      label: 'Webhook Error Detected',
      detail: `Last error: ${lastError}`,
    };
  }

  if (!lastHit || Number.isNaN(lastHit.getTime())) {
    return {
      tone: 'warn',
      label: 'Webhook Waiting First Hit',
      detail: 'Belum ada request webhook inbound tercatat untuk akun ini.',
    };
  }

  const minutesAgo = Math.max(0, Math.round((Date.now() - lastHit.getTime()) / 60000));

  if (minutesAgo <= 5) {
    return {
      tone: 'good',
      label: 'Webhook Healthy',
      detail: `Webhook aktif, hit terakhir ${minutesAgo} menit lalu.`,
    };
  }

  if (minutesAgo <= 30) {
    return {
      tone: 'warn',
      label: 'Webhook Idle',
      detail: `Tidak ada hit baru dalam ${minutesAgo} menit.`,
    };
  }

  return {
    tone: 'error',
    label: 'Webhook Stale',
    detail: `Terakhir hit ${minutesAgo} menit lalu. Cek bot, webhook URL, atau traffic Telegram.`,
  };
}

function healthPillStyle(tone) {
  if (tone === 'good') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '6px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 800,
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      color: '#10b981',
      background: 'rgba(16,185,129,0.13)',
      border: '1px solid rgba(16,185,129,0.25)',
    };
  }

  if (tone === 'warn') {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '6px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 800,
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      color: '#f59e0b',
      background: 'rgba(245,158,11,0.13)',
      border: '1px solid rgba(245,158,11,0.25)',
    };
  }

  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '6px 10px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: '#ef4444',
    background: 'rgba(239,68,68,0.13)',
    border: '1px solid rgba(239,68,68,0.25)',
  };
}

function actionStyle(background) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    border: 'none',
    cursor: 'pointer',
    padding: '10px 14px',
    borderRadius: 10,
    background,
    color: '#fff',
    fontWeight: 700,
    fontSize: 13,
    opacity: 1,
  };
}

function secondaryActionStyle(disabled) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    border: '1px solid var(--border-color)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    padding: '10px 14px',
    borderRadius: 10,
    background: 'var(--bg-elevated)',
    color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
    fontWeight: 700,
    fontSize: 13,
    opacity: disabled ? 0.55 : 1,
  };
}

function dangerActionStyle(disabled) {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    border: '1px solid rgba(244,63,94,0.24)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    padding: '10px 14px',
    borderRadius: 10,
    background: 'rgba(244,63,94,0.12)',
    color: disabled ? 'var(--text-muted)' : 'var(--accent-red)',
    fontWeight: 700,
    fontSize: 13,
    opacity: disabled ? 0.55 : 1,
  };
}

const fieldLabelStyle = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--text-muted)',
  marginBottom: 6,
};

const fieldStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid var(--border-color)',
  background: 'var(--bg-root)',
  color: 'var(--text-primary)',
  fontSize: 13,
  outline: 'none',
};
