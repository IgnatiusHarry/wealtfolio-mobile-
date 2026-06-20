import { withAuth } from '../../../lib/authMiddleware';
import { getAppBaseUrl } from '../../../lib/chatJobProcessor';

export const config = { maxDuration: 60 };

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });

  const payload = req.body;
  if (!payload?.messages?.length) {
    return res.status(400).json({ error: 'messages required' });
  }

  // Insert using user-scoped client. user_id will be set by DB default/RLS.
  const { data: row, error } = await db
    .from('ai_chat_jobs')
    .insert({
      request: payload,
      status: 'pending',
      meta: { enqueuedAt: new Date().toISOString() },
    })
    .select('id')
    .single();

  if (error) {
    console.error('[chat/async] insert failed:', error.message);
    return res.status(500).json({ error: 'Failed to create job', details: error.message });
  }

  const jobId = row.id;
  const secret = process.env.AI_JOB_SECRET || process.env.CRON_SECRET || process.env.DASHBOARD_ACCESS_CODE || '';

  const base = getAppBaseUrl();
  const processUrl = `${base}/api/chat/process-job`;

  fetch(processUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(secret ? { 'x-job-secret': secret } : {}),
    },
    body: JSON.stringify({ jobId }),
  }).catch(e => console.error('[chat/async] trigger process-job failed:', e.message));

  return res.json({ jobId, status: 'pending', pollUrl: `/api/chat/job/${jobId}` });
}

export default withAuth(handler, { requireAuth: true, allowedMethods: ['POST'] });
