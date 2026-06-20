import crypto from 'crypto';

const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeLinkCode(code) {
  if (!code || typeof code !== 'string') return '';
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export function isValidLinkCode(code) {
  const normalized = normalizeLinkCode(code);
  if (!normalized) return false;
  if (normalized.length < 6 || normalized.length > 16) return false;
  return /^[A-Z0-9]+$/.test(normalized);
}

export function generateLinkCode(length = 8) {
  const bytes = crypto.randomBytes(length);
  let code = '';

  for (let i = 0; i < length; i += 1) {
    code += LINK_CODE_ALPHABET[bytes[i] % LINK_CODE_ALPHABET.length];
  }

  return code;
}

export function buildLinkCodeExpiry(minutes = 30) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

export function isLinkCodeExpired(expiresAt) {
  if (!expiresAt) return true;
  const expires = new Date(expiresAt);
  if (Number.isNaN(expires.getTime())) return true;
  return expires.getTime() <= Date.now();
}
