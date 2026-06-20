import { createClient } from '@supabase/supabase-js';
export default async function handler(req, res) {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: fx } = await supabase.from('fx_rates').select('*');
  res.json({ fx });
}
