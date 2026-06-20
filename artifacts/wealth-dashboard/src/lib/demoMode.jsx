// lib/demoMode.js — client-side "Try the demo" toggle
//
// Lets visitors opt into dummy data on demand, even when a real Supabase
// project is connected. The intent is persisted as a cookie (`wf-demo=1`) so
// it is automatically sent with every same-origin `/api/*` request; the API
// middleware (wantsDemo) honors it only for unauthenticated requests, so real
// signed-in users are never served demo data.

export const DEMO_COOKIE = 'wf-demo';

export function isDemoActive() {
  if (typeof document === 'undefined') return false;
  return /(?:^|;\s*)wf-demo=1(?:;|$)/.test(document.cookie);
}

export function enableDemo() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE}=1;path=/;max-age=86400;SameSite=Lax`;
}

export function disableDemo() {
  if (typeof document === 'undefined') return;
  document.cookie = `${DEMO_COOKIE}=;path=/;max-age=0;SameSite=Lax`;
}

// Reconciles the demo flag with the URL query string. `?demo=1` (or `true`)
// turns demo on; `?demo=0` (or `false`) turns it off. Returns the resulting
// active state. Call this once on app start so a shared `?demo=1` link works
// on any route.
export function syncDemoFromUrl() {
  if (typeof window === 'undefined') return false;
  const v = new URLSearchParams(window.location.search).get('demo');
  if (v === '1' || v === 'true') {
    enableDemo();
    return true;
  }
  if (v === '0' || v === 'false') {
    disableDemo();
    return false;
  }
  return isDemoActive();
}
