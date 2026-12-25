import QRCode from 'qrcode';
import {
  assertDemoAuthAllowed,
  isAuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseEnrollTotp
} from '@afrolink/auth';
import { NextResponse } from 'next/server';
import { authRoute, DEMO_TOTP_SECRET, requireActor, withRotatedRefresh } from '@/lib/auth-api';

function isLocalDev(): boolean {
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  return env !== 'production' && env !== 'staging';
}

async function buildLocalEnrollment(email: string | null | undefined, flag: 'demo' | 'offlineDevFallback') {
  const label = encodeURIComponent(email ?? 'partner');
  const uri = `otpauth://totp/AfroLink:${label}?secret=${DEMO_TOTP_SECRET}&issuer=AfroLink`;
  const qrCode = await QRCode.toDataURL(uri, { width: 180, margin: 1 }).catch(() => null);
  return NextResponse.json({
    factorId: flag === 'demo' ? 'demo-totp' : 'local-totp',
    qrCode,
    secret: DEMO_TOTP_SECRET,
    uri,
    [flag]: true
  });
}

/** POST /api/v1/auth/mfa/enroll — starts authenticator setup (QR code + secret). */
export const POST = authRoute(async (request) => {
  const actor = requireActor(await resolveRequestActor(request));
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return buildLocalEnrollment(actor.email, 'demo');
  }
  const refreshToken = readRefreshToken(request);
  if (!refreshToken && isLocalDev()) {
    return buildLocalEnrollment(actor.email, 'offlineDevFallback');
  }
  try {
    const enrollment = await supabaseEnrollTotp(refreshToken, 'AfroLink');
    return withRotatedRefresh(
      request,
      { factorId: enrollment.factorId, qrCode: enrollment.qrCode, secret: enrollment.secret, uri: enrollment.uri },
      enrollment.refreshToken,
      actor
    );
  } catch (err) {
    if (isLocalDev() && isAuthServiceError(err) && err.code === 'AUTH_SERVICE_UNREACHABLE') {
      return buildLocalEnrollment(actor.email, 'offlineDevFallback');
    }
    throw err;
  }
});
