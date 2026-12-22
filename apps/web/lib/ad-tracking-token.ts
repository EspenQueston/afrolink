import crypto from 'node:crypto';

const TOKEN_TTL_SECONDS = 10 * 60; // 10 minutes

function getSigningSecret(): string {
  const configured =
    process.env.AFROLINK_SESSION_SECRET?.trim() ||
    process.env.WEBHOOK_SIGNING_SECRET?.trim();
  if (configured) return configured;
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  if (env === 'production' || env === 'staging') {
    throw new Error('[SECURITY] AFROLINK_SESSION_SECRET must be configured in production.');
  }
  return 'afrolink-local-ad-track-secret-2026';
}

export interface SignedAdTokenPayload {
  campaignId: string;
  clearingCpcUsd: number;
  exp: number;
}

export function signAdTrackingToken(campaignId: string, clearingCpcUsd: number): string {
  const payload: SignedAdTokenPayload = {
    campaignId,
    clearingCpcUsd: Number(Math.max(0.05, Math.min(20, clearingCpcUsd)).toFixed(2)),
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAdTrackingToken(
  token: string,
  expectedCampaignId: string
): SignedAdTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedAdTokenPayload;
    if (
      parsed.campaignId !== expectedCampaignId ||
      typeof parsed.clearingCpcUsd !== 'number' ||
      !Number.isFinite(parsed.clearingCpcUsd) ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
