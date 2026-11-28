import { assertDemoAuthAllowed, readRefreshToken, resolveAuthMode, supabaseEnrollTotp, supabaseListFactors } from '@afrolink/auth';
import { NextResponse } from 'next/server';
import { adminAuthRoute, adminRotatedResponse, assertStaff } from '@/lib/admin-auth';

/** POST /api/admin/auth/mfa/enroll — first back-office sign-in: QR code to scan. */
export const POST = adminAuthRoute(async (request) => {
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return NextResponse.json({ factorId: 'demo-totp', qrCode: null, secret: 'JBSWY3DPEHPK3PXP', uri: '', demo: true });
  }
  const { state } = await supabaseListFactors(readRefreshToken(request));
  await assertStaff(state.userId);
  const enrollment = await supabaseEnrollTotp(state.refreshToken, 'AfroLink Ops');
  return adminRotatedResponse(enrollment.refreshToken, {
    factorId: enrollment.factorId,
    qrCode: enrollment.qrCode,
    secret: enrollment.secret,
    uri: enrollment.uri
  });
});
