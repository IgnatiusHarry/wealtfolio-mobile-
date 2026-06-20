// lib/supabaseServer.js — Server-side Supabase client (service role, bypasses RLS)
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error('[supabaseServer] Missing env vars:', {
    hasUrl: !!url,
    hasKey: !!key,
  });
}

const supabase = (url && key)
  ? createClient(url, key)
  : null;

export default supabase;
