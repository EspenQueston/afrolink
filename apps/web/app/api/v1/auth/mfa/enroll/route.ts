import {
  assertDemoAuthAllowed,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseEnrollTotp
} from '@afrolink/auth';
import { NextResponse } from 'next/server';
import { authRoute, DEMO_TOTP_SECRET, requireActor, withRotatedRefresh } from '@/lib/auth-api';

/** POST /api/v1/auth/mfa/enroll — starts authenticator setup (QR code + secret). */
export const POST = authRoute(async (request) => {
  const actor = requireActor(await resolveRequestActor(request));
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    const label = encodeURIComponent(actor.email ?? 'demo');
    return NextResponse.json({
      factorId: 'demo-totp',
      qrCode: null,
      secret: DEMO_TOTP_SECRET,
      uri: `otpauth://totp/AfroLink:${label}?secret=${DEMO_TOTP_SECRET}&issuer=AfroLink`,
      demo: true
    });
  }
  const enrollment = await supabaseEnrollTotp(readRefreshToken(request), 'AfroLink');
  return withRotatedRefresh(
    request,
    { factorId: enrollment.factorId, qrCode: enrollment.qrCode, secret: enrollment.secret, uri: enrollment.uri },
    enrollment.refreshToken,
    actor
  );
});
