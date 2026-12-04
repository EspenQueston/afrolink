import crypto from 'node:crypto';

const DEFAULT_QR_TTL_SECONDS = 30 * 24 * 3600; // 30 days rotating counter QR

function getQrSigningSecret(): string {
  return (
    process.env.AFROLINK_QR_SIGNING_SECRET?.trim() ||
    process.env.AFROLINK_SESSION_SECRET?.trim() ||
    process.env.WEBHOOK_SIGNING_SECRET?.trim() ||
    'afrolink-local-partner-qr-dev-secret-2026'
  );
}

export interface PartnerQrPayload {
  slug: string;
  listingId: string;
  exp: number;
}

export function createPartnerQrToken(
  slug: string,
  listingId: string,
  ttlSeconds = DEFAULT_QR_TTL_SECONDS
): { token: string; expiresAt: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = Buffer.from(JSON.stringify({ slug, listingId, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(body, 'utf8')
    .digest('base64url');
  return {
    token: `${body}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString()
  };
}

export function verifyPartnerQrToken(
  token: string,
  expectedSlug?: string
): { valid: true; payload: PartnerQrPayload } | { valid: false; reason: string } {
  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'Malformed QR token.' };
  }
  const [body, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(body, 'utf8')
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid QR signature.' };
  }

  let parsed: PartnerQrPayload;
  try {
    parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PartnerQrPayload;
  } catch {
    return { valid: false, reason: 'Corrupted QR payload.' };
  }

  if (
    typeof parsed.slug !== 'string' ||
    typeof parsed.listingId !== 'string' ||
    typeof parsed.exp !== 'number'
  ) {
    return { valid: false, reason: 'Incomplete QR payload.' };
  }
  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    return { valid: false, reason: 'QR code has expired. Please ask the partner for a fresh code.' };
  }
  if (expectedSlug && parsed.slug !== expectedSlug) {
    return { valid: false, reason: 'QR code does not match this place.' };
  }
  return { valid: true, payload: parsed };
}
