import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    const { error: deleteError } = await supabase
      .from('ai_insights')
      .delete()
      .eq('id', 1);

    if (deleteError) {
      throw deleteError;
    }

    return res.status(200).json({ message: 'AI insights cache wiped successfully' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
