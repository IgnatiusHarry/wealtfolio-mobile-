// POST /api/chat/process-job — internal: run stored job against /api/chat
import supabaseServer from '../../../lib/supabaseServer';
import { getAppBaseUrl } from '../../../lib/chatJobProcessor';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const secret = process.env.AI_JOB_SECRET || process.env.CRON_SECRET || process.env.DASHBOARD_ACCESS_CODE || '';
  const hdr = req.headers['x-job-secret'] || '';
  if (!secret || hdr !== secret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { jobId } = req.body || {};
  if (!jobId) return res.status(400).json({ error: 'jobId required' });

  const db = supabaseServer;
  if (!db) return res.status(503).json({ error: 'Database unavailable' });

  const { data: job, error: loadErr } = await db.from('ai_chat_jobs').select('*').eq('id', jobId).single();
  if (loadErr || !job) {
    return res.status(404).json({ error: 'Job not found' });
  }
  if (job.status !== 'pending') {
    return res.json({ ok: true, skipped: true, status: job.status });
  }

  await db.from('ai_chat_jobs').update({ status: 'processing', updated_at: new Date().toISOString() }).eq('id', jobId);

  const base = getAppBaseUrl();
  const chatUrl = `${base}/api/chat`;

  try {
    const chatRes = await fetch(chatUrl, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-job-secret': secret,
        ...(job.user_id ? { 'x-user-id': job.user_id } : {})
      },
      body: JSON.stringify({ ...job.request, _asyncJob: true }),
      signal: AbortSignal.timeout(55000),
    });
    const text = await chatRes.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { error: text?.slice(0, 1000) };
    }

    if (!chatRes.ok) {
      await db.from('ai_chat_jobs').update({
        status: 'failed',
        error: data?.error || data?.content || `HTTP ${chatRes.status}`,
        updated_at: new Date().toISOString(),
      }).eq('id', jobId);
      return res.status(200).json({ ok: false, jobId, status: 'failed' });
    }

    const resultStr = typeof data.content === 'string' ? data.content : JSON.stringify(data);
    await db.from('ai_chat_jobs').update({
      status: 'done',
      result: resultStr,
      meta: { ...(job.meta || {}), model: data.model, source: data.source },
      updated_at: new Date().toISOString(),
    }).eq('id', jobId);

    return res.json({ ok: true, jobId, status: 'done' });
  } catch (e) {
    await db.from('ai_chat_jobs').update({
      status: 'failed',
      error: e.message || 'process failed',
      updated_at: new Date().toISOString(),
    }).eq('id', jobId);
    return res.status(500).json({ error: e.message });
  }
}
