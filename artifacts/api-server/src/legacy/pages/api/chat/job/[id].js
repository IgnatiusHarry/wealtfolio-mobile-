import { withAuth } from '../../../../lib/authMiddleware';

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'id required' });

  // req.db enforces RLS, so users can only fetch their own jobs
  const { data: job, error } = await db.from('ai_chat_jobs').select('*').eq('id', id).single();
  if (error || !job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  let meta = job.meta || {};
  const secret = process.env.AI_JOB_SECRET || process.env.CRON_SECRET || process.env.DASHBOARD_ACCESS_CODE || '';
  const ageSec = (Date.now() - new Date(job.created_at).getTime()) / 1000;

  if (job.status === 'pending' && ageSec > 3 && !meta._lazyTriggered) {
    meta = { ...meta, _lazyTriggered: true };
    await db.from('ai_chat_jobs').update({ meta }).eq('id', id);
    const base =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.replace(/\/$/, '')}` : '');
    if (base && secret) {
      fetch(`${base}/api/chat/process-job`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          'x-job-secret': secret,
          ...(job.user_id ? { 'x-user-id': job.user_id } : {})
        },
        body: JSON.stringify({ jobId: id }),
      }).catch(() => {});
    }
  }

  return res.json({
    id: job.id,
    status: job.status,
    result: job.result,
    error: job.error,
    meta: job.meta,
    createdAt: job.created_at,
    updatedAt: job.updated_at,
  });
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['GET'] });
