// pages/login.js — Quantfolio premium login (matches marketing layout)
import { useState, useEffect, useMemo } from 'react';
import Head from '@/lib/next-shim/head';
import supabase from '../lib/supabaseClient';
import { enableDemo } from '../lib/demoMode';

const ACCENT_PURPLE = '#8B5CF6';
const ACCENT_BLUE = '#3B82F6';
const BG_DEEP = '#050510';
const BG_MID = '#0f1022';

function getRedirectUrl() {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/login`;
}

function oauthProviderList() {
  const raw = import.meta.env.VITE_AUTH_PROVIDERS || 'google,github';
  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function ProviderIcon({ provider }) {
  if (provider === 'google') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.908 3.152-1.932 4.176-1.128 1.128-2.604 1.932-5.908 1.932-5.412 0-9.84-4.38-9.84-9.84s4.428-9.84 9.84-9.84c2.928 0 5.124 1.152 6.756 2.688l2.316-2.316c-1.92-1.84-4.524-3.216-9.072-3.216-7.86 0-14.364 6.432-14.364 14.34s6.504 14.34 14.364 14.34c4.2 0 7.356-1.392 9.792-3.96 2.508-2.508 3.3-6.036 3.3-8.82 0-.828-.06-1.596-.192-2.304h-12.9z" />
      </svg>
    );
  }
  if (provider === 'github') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
    );
  }
  return <span style={{ fontWeight: 800 }}>{provider.slice(0, 1).toUpperCase()}</span>;
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState('dark');
  const [narrow, setNarrow] = useState(false);
  const [mode, setMode] = useState('login');
  const providers = useMemo(() => oauthProviderList(), []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hwt_theme');
      if (saved === 'light' || saved === 'dark') setTheme(saved);
    }
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (typeof window === 'undefined') return;
      setNarrow(window.innerWidth < 960);
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) window.location.href = '/';
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) window.location.href = '/';
    });
    return () => subscription.unsubscribe();
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (typeof window !== 'undefined') localStorage.setItem('hwt_theme', next);
  };

  const isDark = theme === 'dark';

  const pageBg = isDark
    ? `linear-gradient(165deg, ${BG_DEEP} 0%, ${BG_MID} 40%, #12102a 70%, ${BG_DEEP} 100%)`
    : 'linear-gradient(165deg, #f8fafc 0%, #eef2ff 50%, #f1f5f9 100%)';

  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const textSecondary = isDark ? 'rgba(226,232,240,0.72)' : '#475569';
  const textMuted = isDark ? 'rgba(148,163,184,0.9)' : '#64748b';
  const cardBg = isDark ? 'rgba(15, 16, 35, 0.72)' : 'rgba(255,255,255,0.85)';
  const cardBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
  const inputBg = isDark ? 'rgba(6, 8, 20, 0.65)' : '#fff';
  const inputBorder = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)';

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'signup') {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: getRedirectUrl() },
        });
        if (signUpError) throw signUpError;
        setMessage('Account created. Check your email to verify, then sign in.');
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        window.location.href = '/';
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider) => {
    setError('');
    setMessage('');
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: getRedirectUrl() },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err.message || `Could not start ${provider} sign-in.`);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setMessage('');
    if (!email) {
      setError('Enter your email first to reset your password.');
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getRedirectUrl(),
      });
      if (resetError) throw resetError;
      setMessage('Password reset link sent to your email.');
    } catch (err) {
      setError(err.message || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = () => {
    enableDemo();
    window.location.href = '/';
  };

  const btnGradient = `linear-gradient(135deg, ${ACCENT_PURPLE} 0%, #6366f1 45%, ${ACCENT_BLUE} 100%)`;
  const headlineGrad = `linear-gradient(90deg, ${ACCENT_PURPLE}, ${ACCENT_BLUE})`;

  return (
    <>
      <Head>
        <title>Quantfolio — Sign In</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </Head>

      <div
        style={{
          minHeight: '100vh',
          background: pageBg,
          color: textPrimary,
          fontFamily: "'Inter', 'DM Sans', system-ui, sans-serif",
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Ambient glow */}
        <div
          style={{
            position: 'absolute',
            top: '10%',
            right: '5%',
            width: 'min(520px, 55vw)',
            height: 'min(520px, 55vw)',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${ACCENT_PURPLE}22 0%, transparent 65%)`,
            filter: 'blur(40px)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: '5%',
            left: '-5%',
            width: '40vw',
            height: '40vw',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${ACCENT_BLUE}18 0%, transparent 70%)`,
            filter: 'blur(50px)',
            pointerEvents: 'none',
          }}
        />

        <div
          style={{
            display: 'flex',
            flexDirection: narrow ? 'column' : 'row',
            minHeight: '100vh',
            maxWidth: 1200,
            margin: '0 auto',
            position: 'relative',
            zIndex: 1,
            paddingBottom: 56,
          }}
        >
          {/* Left — hero */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              padding: narrow ? '40px 28px 24px' : '48px 48px 48px 56px',
              order: narrow ? 2 : 0,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 14px',
                borderRadius: 999,
                background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)',
                border: `1px solid ${cardBorder}`,
                width: 'fit-content',
                marginBottom: 28,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: ACCENT_PURPLE,
                  boxShadow: `0 0 12px ${ACCENT_PURPLE}`,
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: textMuted,
                  textTransform: 'uppercase',
                }}
              >
                Intelligence Platform v2.0
              </span>
            </div>

            <h1
              style={{
                fontFamily: "'Space Grotesk', 'Inter', sans-serif",
                fontSize: narrow ? 34 : 46,
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                marginBottom: 20,
              }}
            >
              <span style={{ color: textPrimary }}>Master your wealth.</span>
              <br />
              <span
                style={{
                  background: headlineGrad,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                Predict the future.
              </span>
            </h1>

            <p
              style={{
                fontSize: 15,
                lineHeight: 1.65,
                color: textSecondary,
                maxWidth: 440,
                marginBottom: 40,
              }}
            >
              Quantfolio provides institution-grade insights and real-time portfolio management for the modern investor.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: narrow ? 16 : 32,
                maxWidth: 520,
              }}
            >
              {[
                { big: '24/7', small: 'Market Tracking' },
                { big: 'AI', small: 'Driven Analysis' },
                { big: '99.9%', small: 'Data Accuracy' },
              ].map((s) => (
                <div key={s.small}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: textPrimary, marginBottom: 4 }}>{s.big}</div>
                  <div style={{ fontSize: 12, color: textMuted, fontWeight: 500 }}>{s.small}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — card */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: narrow ? '12px 24px 32px' : '40px 56px',
              position: 'relative',
              order: narrow ? 1 : 0,
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: narrow ? 'auto auto 10% 10%' : '15% 8% auto auto',
                width: narrow ? '90%' : 420,
                height: narrow ? 360 : 420,
                background: `radial-gradient(ellipse at center, ${ACCENT_PURPLE}28 0%, transparent 70%)`,
                filter: 'blur(28px)',
                pointerEvents: 'none',
                borderRadius: 32,
              }}
            />

            <div
              style={{
                width: '100%',
                maxWidth: 420,
                background: cardBg,
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: `1px solid ${cardBorder}`,
                borderRadius: 24,
                padding: '40px 36px 36px',
                boxShadow: isDark ? '0 24px 80px rgba(0,0,0,0.45)' : '0 20px 60px rgba(15,23,42,0.08)',
                position: 'relative',
                zIndex: 1,
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: 28 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    margin: '0 auto 20px',
                    background: btnGradient,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: 26,
                    fontWeight: 800,
                    fontFamily: "'Space Grotesk', sans-serif",
                    boxShadow: `0 8px 32px ${ACCENT_PURPLE}44`,
                  }}
                >
                  Q
                </div>
                <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8, color: textPrimary }}>
                  {mode === 'signup' ? 'Create your account' : 'Welcome Back'}
                </h2>
                <p style={{ fontSize: 14, color: textMuted, lineHeight: 1.5, margin: 0 }}>
                  {mode === 'signup'
                    ? 'Enter your details to get started.'
                    : 'Enter your details to access your dashboard'}
                </p>
              </div>

              <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: textMuted, marginBottom: 8 }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    style={{
                      width: '100%',
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: inputBg,
                      border: `1px solid ${inputBorder}`,
                      color: textPrimary,
                      fontSize: 14,
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: textMuted }}>Password</label>
                    {mode === 'login' ? (
                      <button
                        type="button"
                        onClick={handleResetPassword}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: ACCENT_PURPLE,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        Forgot password?
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder="••••••••"
                    style={{
                      width: '100%',
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: inputBg,
                      border: `1px solid ${inputBorder}`,
                      color: textPrimary,
                      fontSize: 14,
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                {error ? (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'rgba(239,68,68,0.12)',
                      border: '1px solid rgba(239,68,68,0.25)',
                      color: '#fca5a5',
                      fontSize: 13,
                      textAlign: 'center',
                    }}
                  >
                    {error}
                  </div>
                ) : null}
                {message ? (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'rgba(16,185,129,0.12)',
                      border: '1px solid rgba(16,185,129,0.25)',
                      color: '#6ee7b7',
                      fontSize: 13,
                      textAlign: 'center',
                    }}
                  >
                    {message}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    width: '100%',
                    padding: '15px 20px',
                    borderRadius: 12,
                    border: 'none',
                    background: loading ? 'rgba(139,92,246,0.35)' : btnGradient,
                    color: '#fff',
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    marginTop: 4,
                    boxShadow: loading ? 'none' : `0 10px 40px ${ACCENT_PURPLE}55`,
                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                  }}
                >
                  {loading
                    ? 'Please wait…'
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Sign In to Quantfolio'}
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '6px 0 2px' }}>
                  <div style={{ flex: 1, height: 1, background: cardBorder }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: textMuted, letterSpacing: '0.08em' }}>OR</span>
                  <div style={{ flex: 1, height: 1, background: cardBorder }} />
                </div>

                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {providers.map((provider) => (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => handleOAuth(provider)}
                      style={{
                        flex: '1 1 140px',
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                        border: `1px solid ${cardBorder}`,
                        color: textPrimary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        fontSize: 14,
                        fontWeight: 600,
                      }}
                    >
                      <ProviderIcon provider={provider} />
                      <span style={{ textTransform: 'capitalize' }}>{provider}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleDemo}
                  style={{
                    width: '100%',
                    padding: '13px 18px',
                    borderRadius: 12,
                    background: 'transparent',
                    border: `1px dashed ${ACCENT_PURPLE}66`,
                    color: ACCENT_PURPLE,
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer',
                    marginTop: 2,
                  }}
                >
                  Explore the demo — no account needed
                </button>
              </form>

              <p style={{ textAlign: 'center', fontSize: 14, color: textMuted, marginTop: 24, marginBottom: 0 }}>
                {mode === 'signup' ? 'Already have an account?' : 'Don\u2019t have an account?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'signup' ? 'login' : 'signup');
                    setError('');
                    setMessage('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: ACCENT_PURPLE,
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                    fontSize: 14,
                  }}
                >
                  {mode === 'signup' ? 'Sign in' : 'Start free trial'}
                </button>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '14px 24px',
            paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 20,
            fontSize: 11,
            color: textMuted,
            letterSpacing: '0.04em',
          }}
        >
          <span>© 2026 QUANTFOLIO • PREMIUM EDITION</span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)',
              border: `1px solid ${cardBorder}`,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
            }}
          >
            {isDark ? '☀️' : '🌙'}
          </button>
        </div>
      </div>
    </>
  );
}