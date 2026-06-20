/**
 * Run the same AI resolution as /api/chat using internal HTTP call (keeps single implementation).
 */
export async function processChatJobRequest(baseUrl, chatPayload, secret) {
  const url = `${baseUrl.replace(/\/$/, '')}/api/chat`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(secret ? { 'x-ai-job-secret': secret } : {}),
    },
    body: JSON.stringify({ ...chatPayload, _jobInternal: true }),
    signal: AbortSignal.timeout(55000),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text?.slice(0, 500) };
  }
  return { ok: res.ok, status: res.status, data };
}

export function getAppBaseUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, '')}`;
  return 'http://localhost:3000';
}
