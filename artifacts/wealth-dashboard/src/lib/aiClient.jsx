/**
 * Browser-side fetch for /api/chat with retries on 503 / network errors.
 */

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function classifyChatError(status, bodyText, networkErr, codeHint) {
  if (codeHint === 'INVALID_CONFIG' || /invalid configuration/i.test(String(bodyText || ''))) {
    return { userMessage: 'Invalid configuration — check Base URL, API key, and model type.', code: 'INVALID_CONFIG', retryable: false };
  }
  if (networkErr) {
    return {
      userMessage: 'AI service unavailable (retrying…). Check network and try again.',
      code: 'NETWORK',
      retryable: true,
    };
  }
  if (status === 401) {
    return { userMessage: 'Invalid API key or unauthorized.', code: 'AUTH', retryable: false };
  }
  if (status === 429) {
    return { userMessage: 'Model busy, please wait — retrying…', code: 'RATE', retryable: true };
  }
  if (status === 503 || status === 502) {
    return { userMessage: 'AI service unavailable (retrying…)', code: 'UNAVAILABLE', retryable: true };
  }
  if (status >= 500) {
    return { userMessage: 'AI service error — try again shortly.', code: 'SERVER', retryable: true };
  }
  return {
    userMessage: bodyText?.slice(0, 200) || `Request failed (${status}).`,
    code: 'HTTP',
    retryable: status >= 500 || status === 429,
  };
}

/**
 * POST JSON to url; retries on network failure or retryable HTTP status.
 */
export async function fetchJsonWithRetry(url, init, options = {}) {
  const {
    maxAttempts = 3,
    retryStatuses = [429, 502, 503, 504],
    backoffMs = [1000, 2000, 5000],
  } = options;

  let lastRes;
  let lastText = '';
  let lastNetworkErr;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    lastNetworkErr = null;
    try {
      lastRes = await fetch(url, init);
      lastText = await lastRes.text();
      let data;
      try {
        data = lastText ? JSON.parse(lastText) : {};
      } catch {
        data = { _parseError: true, raw: lastText };
      }

      if (lastRes.ok) {
        return { ok: true, status: lastRes.status, data };
      }

      const hint = data?.code || (typeof data?.error === 'string' ? data.error : '');
      const classified = classifyChatError(lastRes.status, data?.error || data?.content || lastText, false, hint);
      if (!classified.retryable || !retryStatuses.includes(lastRes.status) || attempt === maxAttempts - 1) {
        return {
          ok: false,
          status: lastRes.status,
          data,
          classified,
        };
      }

      const delay = backoffMs[attempt] ?? backoffMs[backoffMs.length - 1];
      await sleep(delay + Math.random() * 200);
    } catch (e) {
      lastNetworkErr = e;
      const classified = classifyChatError(0, '', true, '');
      if (attempt === maxAttempts - 1) {
        return { ok: false, status: 0, data: {}, classified, networkError: e };
      }
      const delay = backoffMs[attempt] ?? backoffMs[backoffMs.length - 1];
      await sleep(delay + Math.random() * 200);
    }
  }

  return {
    ok: false,
    status: lastRes?.status || 0,
    data: {},
    classified: classifyChatError(lastRes?.status || 0, lastText, !!lastNetworkErr, ''),
    networkError: lastNetworkErr,
  };
}
