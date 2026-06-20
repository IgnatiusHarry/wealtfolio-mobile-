import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const projectRef = (() => {
  try {
    const host = new URL(supabaseUrl || '').hostname;
    return host.split('.')[0] || null;
  } catch {
    return null;
  }
})();

let supabase = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storageKey: projectRef ? `sb-${projectRef}-auth-token` : 'sb-auth-token',
    storage: {
      getItem: (key) => {
        if (typeof document === 'undefined') return null;
        const cookies = document.cookie.split(';');
        for (const cookie of cookies) {
          const [k, v] = cookie.trim().split('=');
          if (k === key) return decodeURIComponent(v);
        }
        return null;
      },
      setItem: (key, value) => {
        if (typeof document === 'undefined') return;
        document.cookie = `${key}=${encodeURIComponent(value)};path=/;max-age=86400;SameSite=Lax`;
      },
      removeItem: (key) => {
        if (typeof document === 'undefined') return;
        document.cookie = `${key}=;path=/;max-age=0`;
      },
    },
  },
});
} else {
  console.warn('Supabase credentials missing. Supabase client initialized as null.');
}

export default supabase;
