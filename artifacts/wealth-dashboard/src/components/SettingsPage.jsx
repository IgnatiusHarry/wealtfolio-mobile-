// components/SettingsPage.js — Settings with backend sync + AI / models
import { useState, useEffect } from 'react';
import { useSettings } from '../lib/settings';
import { useTheme } from '../lib/theme';
import TelegramSettings from './TelegramSettings';
import {
  Palette, Shield, Sparkles, MessageCircle,
  Settings as SettingsIcon, Monitor, Moon, Sun,
  CheckCircle, Loader2, Wifi, Eye, EyeOff, RefreshCw, Zap,
} from 'lucide-react';
import { getAIEngineConfig, saveAIEngineConfig, testAIConnection } from '../lib/aiEngineConfig';

const TABS = [
  { id: 'general', label: 'General', icon: <SettingsIcon size={18} /> },
  { id: 'layout', label: 'Appearance', icon: <Palette size={18} /> },
  { id: 'security', label: 'Security', icon: <Shield size={18} /> },
  { id: 'telegram', label: 'Telegram', icon: <MessageCircle size={18} /> },
  { id: 'ai', label: 'AI & Models', icon: <Sparkles size={18} /> },
];

export default function SettingsPage() {
  const { settings, saveSettings, patchSetting } = useSettings();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('general');
  const [saved, setSaved] = useState(false);

  const [modelsCatalog, setModelsCatalog] = useState(null);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // ── Global AI Engine Config ──
  const [aiCfg, setAiCfg] = useState(() => getAIEngineConfig());
  const [aiSaved, setAiSaved] = useState(false);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiTestStatus, setAiTestStatus] = useState(null); // 'ok'|'fail'|null
  const [aiTestMsg, setAiTestMsg] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [connStatus, setConnStatus] = useState(() => {
    const c = getAIEngineConfig();
    if (c.endpoint && c.apiKey) return 'configured';
    return 'default';
  });

  const handleAiSave = () => {
    saveAIEngineConfig(aiCfg);
    // Also sync to settings for server-side use
    saveSettings({ 
      aiModel: aiCfg.model || 'gpt-5-mini', 
      aiBaseUrl: aiCfg.endpoint || '',
      aiProvider: aiCfg.provider || 'copilot',
      aiModelType: aiCfg.modelType || 'auto',
      aiVpsUrl: aiCfg.vpsUrl || ''
    });
    setAiSaved(true);
    setConnStatus(aiCfg.endpoint && aiCfg.apiKey ? 'configured' : 'default');
    setTimeout(() => setAiSaved(false), 2000);
  };

  const handleAiTest = async () => {
    setAiTesting(true); setAiTestStatus(null);
    try {
      const r = await testAIConnection(aiCfg);
      setAiTestStatus('ok'); setAiTestMsg(`✓ ${r.model}: "${r.content.substring(0, 80)}"`);
      setConnStatus('connected');
    } catch (e) {
      setAiTestStatus('fail'); setAiTestMsg(e.message.substring(0, 120));
      setConnStatus('failed');
    } finally { setAiTesting(false); }
  };

  useEffect(() => {
    if (activeTab !== 'ai') return;
    let cancelled = false;
    setModelsLoading(true);
    fetch('/api/models')
      .then(r => r.json())
      .then(data => { if (!cancelled) setModelsCatalog(data); })
      .catch(() => { if (!cancelled) setModelsCatalog(null); })
      .finally(() => { if (!cancelled) setModelsLoading(false); });
    return () => { cancelled = true; };
  }, [activeTab]);

  const handleSave = () => {
    saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const runModelTest = async () => {
    setTestLoading(true);
    setTestResult(null);
    try {
      const baseUrl = settings.aiBaseUrl || '';
      let key = '';
      try {
        const chat = JSON.parse(localStorage.getItem('harry-ai-settings') || '{}');
        key = chat.customKey || '';
      } catch {}
      if (!baseUrl.trim() || !key.trim()) {
        setTestResult({ ok: false, error: 'Set Base URL here and API key in the floating chat (⚙️).' });
        setTestLoading(false);
        return;
      }
      const res = await fetch('/api/models/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: baseUrl.trim(),
          apiKey: key,
          model: settings.aiModel || 'gpt-4o-mini',
        }),
      });
      const data = await res.json();
      setTestResult(data.ok ? { ok: true, preview: data.preview, model: data.model } : { ok: false, error: data.error || res.statusText });
    } catch (e) {
      setTestResult({ ok: false, error: e.message || 'Connection failed' });
    } finally {
      setTestLoading(false);
    }
  };

  const update = (key, value) => {
    saveSettings({ [key]: value });
  };

  return (
    <div className="settings-container" style={{ maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>Settings</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Manage your portfolio preferences and global configurations.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 32 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {TABS.map(tab => (
            <button key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 16px', borderRadius: 12, border: 'none',
                background: activeTab === tab.id ? 'var(--accent-glow)' : 'transparent',
                color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                fontWeight: 600, fontSize: 14, cursor: 'pointer',
                transition: 'all 0.2s ease', textAlign: 'left'
              }}>
              <span style={{ opacity: activeTab === tab.id ? 1 : 0.6 }}>{tab.icon}</span>
              {tab.label}
            </button>
          ))}

          <div style={{ marginTop: 'auto', paddingTop: 24, borderTop: '1px solid var(--border-color)' }}>
              <button onClick={handleSave} style={{
                width: '100%', padding: '12px', borderRadius: 12,
                background: saved ? 'var(--accent-green)' : 'var(--accent)',
                color: '#fff', border: 'none', cursor: 'pointer',
                fontWeight: 700, fontSize: 14, transition: 'all 0.2s',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
              }}>
                {saved ? <CheckCircle size={18} /> : null}
                {saved ? 'Saved' : 'Save Changes'}
              </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {activeTab === 'general' && (
            <div className="card">
              <div className="section-title">General Configuration</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <label style={labelStyle}>Base Currency</label>
                  <select value={settings.currency} onChange={e => update('currency', e.target.value)} style={controlStyle}>
                    <option value="IDR">🇮🇩 Indonesian Rupiah (IDR)</option>
                    <option value="USD">🇺🇸 US Dollar (USD)</option>
                    <option value="SGD">🇸🇬 Singapore Dollar (SGD)</option>
                    <option value="BTC">₿ Bitcoin (BTC)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <ToggleSwitch label="Auto-update asset prices" value={!!settings.autoUpdate} onChange={v => patchSetting('autoUpdate', v)} />
                  <ToggleSwitch label="Email report notifications" value={!!settings.notifEmail} onChange={v => patchSetting('notifEmail', v)} />
                  <ToggleSwitch label="Browser push alerts" value={!!settings.notifPush} onChange={v => patchSetting('notifPush', v)} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'layout' && (
            <>
              <div className="card">
                <div className="section-title">Appearance</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                  {[
                    { id: 'light', label: 'Light', icon: <Sun size={20} /> },
                    { id: 'dark', label: 'Dark', icon: <Moon size={20} /> },
                    { id: 'system', label: 'System', icon: <Monitor size={20} /> },
                  ].map(t => (
                    <button key={t.id} onClick={() => setTheme(t.id)} style={{
                      padding: '16px 12px', borderRadius: 16, cursor: 'pointer',
                      background: theme === t.id ? 'var(--accent-glow)' : 'var(--bg-root)',
                      border: `2px solid ${theme === t.id ? 'var(--accent)' : 'var(--border-color)'}`,
                      color: theme === t.id ? 'var(--accent)' : 'var(--text-secondary)',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                      transition: 'all 0.2s ease', fontWeight: 600
                    }}>
                      {t.icon}
                      <span style={{ fontSize: 13 }}>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="section-title">Visual Density</div>
                <ToggleSwitch
                  label="Compact Dashboard Mode"
                  description="Optimize spacing for data-heavy views."
                  value={!!settings.compactMode}
                  onChange={v => patchSetting('compactMode', v)}
                />
              </div>
            </>
          )}

          {activeTab === 'security' && (
            <div className="card">
              <div className="section-title">Privacy & Protection</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <ToggleSwitch
                  label="Privacy Stealth Mode"
                  description="Hide sensitive amounts by default with a subtle blur effect."
                  value={!!settings.privacyMode}
                  onChange={v => patchSetting('privacyMode', v)}
                />

                <div style={{ padding: 16, borderRadius: 12, background: 'var(--bg-root)', border: '1px solid var(--border-color)' }}>
                   <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>End-to-End Encryption</div>
                   <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                     Your financial data is never decrypted on the server. All calculations happen within your browser session.
                   </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'telegram' && <TelegramSettings />}

          {activeTab === 'ai' && (
            <>
              {/* ── STATUS BANNER ── */}
              <div style={{
                padding: '14px 20px', borderRadius: 16,
                background: connStatus === 'connected' ? 'rgba(16,185,129,0.08)' : connStatus === 'failed' ? 'rgba(239,68,68,0.08)' : connStatus === 'configured' ? 'rgba(99,102,241,0.08)' : 'rgba(255,255,255,0.04)',
                border: `1px solid ${connStatus === 'connected' ? 'rgba(16,185,129,0.25)' : connStatus === 'failed' ? 'rgba(239,68,68,0.25)' : connStatus === 'configured' ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.08)'}`,
                display: 'flex', alignItems: 'center', gap: 14
              }}>
                <div style={{ fontSize: 22 }}>
                  {connStatus === 'connected' ? '🟢' : connStatus === 'failed' ? '🔴' : connStatus === 'configured' ? '🔵' : '⚫'}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {connStatus === 'connected' ? 'Connected — Custom AI Engine Active' :
                     connStatus === 'failed' ? 'Connection Failed — Check Config' :
                     connStatus === 'configured' ? 'Configured — Not Tested Yet' :
                     'Using Default — GitHub Copilot Engine'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    Model: <strong>{aiCfg.model || 'gpt-5-mini'}</strong>
                    {aiCfg.endpoint && <> · Endpoint: <code style={{ fontSize: 10 }}>{aiCfg.endpoint.replace('https://', '').replace('http://', '').substring(0, 40)}</code></>}
                  </div>
                </div>
              </div>

              {/* ── AI ENGINE CONFIG CARD ── */}
              <div className="card">
                <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Zap size={16} /> AI Engine Configuration
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                  {/* Provider */}
                  <div>
                    <label style={labelStyle}>Provider</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {['copilot', 'openrouter', 'custom'].map(p => (
                        <button key={p} onClick={() => setAiCfg(c => ({ ...c, provider: p }))}
                          style={{ flex: 1, padding: '10px 8px', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: `2px solid ${aiCfg.provider === p ? 'var(--accent)' : 'var(--border-color)'}`, background: aiCfg.provider === p ? 'var(--accent-glow)' : 'var(--bg-root)', color: aiCfg.provider === p ? 'var(--accent)' : 'var(--text-secondary)', transition: 'all 0.2s' }}>
                          {p === 'copilot' ? '🤖 Copilot' : p === 'openrouter' ? '🌐 OpenRouter' : '⚙️ Custom'}
                        </button>
                      ))}
                    </div>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                      {aiCfg.provider === 'copilot' ? 'Uses your GitHub Copilot token automatically — no key needed.' :
                       aiCfg.provider === 'openrouter' ? 'Paste your OpenRouter API key below. Endpoint auto-set.' :
                       'Specify any OpenAI-compatible endpoint and key.'}
                    </p>
                  </div>

                  {/* Model */}
                  <div>
                    <label style={labelStyle}>Model (used globally by all AI features)</label>
                    <input
                      value={aiCfg.model}
                      onChange={e => setAiCfg(c => ({ ...c, model: e.target.value }))}
                      placeholder="gpt-5-mini, gpt-4o, gemini-2.0-flash, claude-3-5-sonnet..."
                      style={{ ...controlStyle, fontFamily: 'monospace', fontSize: 13 }}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {['gpt-5-mini','gpt-4o','gemini-2.0-flash','claude-3-5-sonnet','mistral-large'].map(m => (
                        <button key={m} onClick={() => setAiCfg(c => ({ ...c, model: m }))}
                          style={{ padding: '4px 10px', borderRadius: 20, fontSize: 10, fontWeight: 600, cursor: 'pointer', border: `1px solid ${aiCfg.model === m ? 'var(--accent)' : 'var(--border-color)'}`, background: aiCfg.model === m ? 'var(--accent-glow)' : 'var(--bg-root)', color: aiCfg.model === m ? 'var(--accent)' : 'var(--text-muted)' }}>
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Endpoint — custom/openrouter only */}
                  {aiCfg.provider !== 'copilot' && (
                    <div>
                      <label style={labelStyle}>API Endpoint</label>
                      <input
                        type="url"
                        value={aiCfg.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : aiCfg.endpoint}
                        onChange={e => setAiCfg(c => ({ ...c, endpoint: e.target.value }))}
                        placeholder="https://openrouter.ai/api/v1"
                        disabled={aiCfg.provider === 'openrouter'}
                        style={{ ...controlStyle, fontFamily: 'monospace', fontSize: 12, opacity: aiCfg.provider === 'openrouter' ? 0.5 : 1 }}
                      />
                    </div>
                  )}

                  {/* API Key — custom/openrouter only */}
                  {aiCfg.provider !== 'copilot' && (
                    <div>
                      <label style={labelStyle}>API Key <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(stored locally, never sent to our server)</span></label>
                      <div style={{ position: 'relative' }}>
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={aiCfg.apiKey}
                          onChange={e => setAiCfg(c => ({ ...c, apiKey: e.target.value }))}
                          placeholder="sk-or-v1-..."
                          style={{ ...controlStyle, fontFamily: 'monospace', fontSize: 12, paddingRight: 48 }}
                        />
                        <button type="button" onClick={() => setShowApiKey(v => !v)}
                          style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                          {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Test result */}
                  {aiTestStatus && (
                    <div style={{ padding: '12px 16px', borderRadius: 12, fontSize: 12, lineHeight: 1.6,
                      background: aiTestStatus === 'ok' ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                      border: `1px solid ${aiTestStatus === 'ok' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                      color: aiTestStatus === 'ok' ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                      {aiTestMsg}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <button type="button" onClick={handleAiTest} disabled={aiTesting}
                      style={{ padding: '11px 20px', borderRadius: 12, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border-color)', background: 'var(--bg-root)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s' }}>
                      {aiTesting ? <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Wifi size={15} />}
                      {aiTesting ? 'Connecting...' : 'Test Connection'}
                    </button>
                    <button type="button" onClick={handleAiSave}
                      style={{ padding: '11px 24px', borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer', border: 'none', background: aiSaved ? 'var(--accent-green)' : 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s' }}>
                      {aiSaved ? <CheckCircle size={15} /> : <Zap size={15} />}
                      {aiSaved ? 'Saved!' : 'Save & Apply Globally'}
                    </button>
                  </div>

                  <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-root)', border: '1px solid var(--border-color)', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    <strong style={{ color: 'var(--text-secondary)' }}>ℹ️ Global Usage:</strong> Setelah Save, model ini akan dipakai oleh semua fitur AI — Dashboard Pulse, Insights Analysis, dan AI Chat. Fallback ke <code>gpt-5-mini</code> jika tidak dikonfigurasi.
                  </div>
                </div>
              </div>

              {/* ── AVAILABLE MODELS (existing) ── */}
              <div className="card">
                <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  Available models
                  {modelsLoading && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
                </div>
                {modelsCatalog?.providers?.map(p => (
                  <div key={p.id} style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                      {p.label} — <span style={{ color: p.status === 'available' || p.status === 'configured' ? 'var(--accent-green)' : 'var(--text-muted)' }}>{p.status}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {(p.models || []).map(m => (
                        <div key={m.id} onClick={() => setAiCfg(c => ({ ...c, model: m.id }))} style={{ fontSize: 12, padding: '8px 12px', background: aiCfg.model === m.id ? 'var(--accent-glow)' : 'var(--bg-root)', borderRadius: 8, border: `1px solid ${aiCfg.model === m.id ? 'var(--accent)' : 'var(--border-color)'}`, cursor: 'pointer', transition: 'all 0.15s' }}>
                          <strong style={{ color: aiCfg.model === m.id ? 'var(--accent)' : 'var(--text-primary)' }}>{m.name || m.id}</strong>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>{m.provider}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {!modelsLoading && !modelsCatalog && (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Klik tombol Test Connection untuk memuat model yang tersedia.</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ToggleSwitch({ label, description, value, onChange }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        {description && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{description}</div>}
      </div>
      <button type="button" onClick={() => onChange(!value)} style={{
        width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
        background: value ? 'var(--accent)' : 'var(--border-color)',
        position: 'relative', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        padding: 0, flexShrink: 0
      }}>
        <div style={{
          width: 18, height: 18, borderRadius: '50%', background: 'var(--bg-card)',
          position: 'absolute', top: 3, left: value ? 23 : 3,
          transition: 'left 0.2s'
        }} />
      </button>
    </div>
  );
}

const labelStyle = {
  display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)',
  marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em'
};

const controlStyle = {
  width: '100%', padding: '12px 16px', borderRadius: 12, fontSize: 14,
  background: 'var(--bg-root)', border: '1px solid var(--border-color)',
  color: 'var(--text-primary)', outline: 'none'
};
