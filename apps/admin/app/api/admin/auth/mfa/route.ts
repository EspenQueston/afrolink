import {
  AuthServiceError,
  assertDemoAuthAllowed,
  buildSetSessionCookieHeader,
  mintSignedSessionCookie,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  secondsUntil,
  supabaseListFactors,
  supabaseVerifyEnrollment,
  supabaseVerifyMfa,
  type RequestActor
} from '@afrolink/auth';
import { adminMfaVerifySchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import {
  adminAuthRoute,
  adminRotatedResponse,
  adminSessionResponse,
  assertStaff,
  checkAdminDeviceLimit,
  recordAdminSession
} from '@/lib/admin-auth';

const DEMO_CODES = new Set(['000000', '123456']);

/** GET /api/admin/auth/mfa — is an authenticator already set up for the pending sign-in? */
export const GET = adminAuthRoute(async (request) => {
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return NextResponse.json({ enrolled: true, demo: true });
  }
  const refreshToken = readRefreshToken(request);
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  const isDeployed = env === 'production' || env === 'staging';
  if (!refreshToken && !isDeployed) {
    const actor = await resolveRequestActor(request);
    if (actor && !actor.isBlocked && actor.staffRoles.length > 0) {
      return NextResponse.json({ enrolled: true, offlineDevFallback: true });
    }
  }
  const { factors, state } = await supabaseListFactors(refreshToken);
  await assertStaff(state.userId, state.accessToken);
  return adminRotatedResponse(state.refreshToken, { enrolled: factors.length > 0 });
});

/**
 * POST /api/admin/auth/mfa { code, factorId? }
 * With factorId: finishes first-time authenticator setup. Without: verifies the code.
 * Success opens an 8-hour aal2 back-office session.
 */
export const POST = adminAuthRoute(async (request, { body }) => {
  const parsed = adminMfaVerifySchema.parse(body);
  const factorId = typeof (body as { factorId?: unknown })?.factorId === 'string' ? (body as { factorId: string }).factorId : null;

  if (resolveAuthMode() === 'supabase') {
    if (!/^\d{6}$/.test(parsed.code)) throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Enter the 6-digit code.');
    const refreshToken = readRefreshToken(request);
    const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
    const isDeployed = env === 'production' || env === 'staging';

    const tryLocalDevFallback = async (): Promise<NextResponse | null> => {
      if (isDeployed) return null;
      const actor = await resolveRequestActor(request);
      if (!actor || actor.isBlocked || actor.staffRoles.length === 0) return null;
      if (!DEMO_CODES.has(parsed.code)) {
        throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Code dev local requis : 123456 ou 000000.');
      }
      const now = Math.floor(Date.now() / 1000);
      const sid = actor.sid ?? globalThis.crypto.randomUUID();
      const cap = checkAdminDeviceLimit(actor.userId, actor.staffRoles, sid);
      if (!cap.allowed) return cap.response;
      const upgraded: RequestActor = { ...actor, sid, aal: 'aal2', iat: now, exp: now + 8 * 3600 };
      recordAdminSession(request, upgraded);
      const cookie = await mintSignedSessionCookie(upgraded);
      const res = NextResponse.json({
        verified: true,
        mfaVerified: true,
        aal: 'aal2',
        userId: upgraded.userId,
        staffRoles: upgraded.staffRoles,
        offlineDevFallback: true
      });
      res.headers.append('Set-Cookie', buildSetSessionCookieHeader(cookie, secondsUntil(upgraded.exp)));
      return res;
    };

    if (!refreshToken) {
      const localRes = await tryLocalDevFallback();
      if (localRes) return localRes;
    }
    try {
      const state = factorId
        ? await supabaseVerifyEnrollment(refreshToken, factorId, parsed.code)
        : await supabaseVerifyMfa(refreshToken, parsed.code);
      return adminSessionResponse(state, request);
    } catch (err) {
      const localRes = await tryLocalDevFallback();
      if (localRes) return localRes;
      throw err;
    }
  }

  assertDemoAuthAllowed();
  const actor = await resolveRequestActor(request);
  if (!actor) throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in before MFA verification.');
  if (actor.isBlocked || actor.staffRoles.length === 0) throw new AuthServiceError('FORBIDDEN', 403, 'Staff role required.');
  if (!DEMO_CODES.has(parsed.code)) throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid MFA verification code.');
  const now = Math.floor(Date.now() / 1000);
  const sid = actor.sid ?? globalThis.crypto.randomUUID();
  const cap = checkAdminDeviceLimit(actor.userId, actor.staffRoles, sid);
  if (!cap.allowed) return cap.response;
  const upgraded: RequestActor = { ...actor, sid, aal: 'aal2', iat: now, exp: now + 8 * 3600 };
  recordAdminSession(request, upgraded);
  const cookie = await mintSignedSessionCookie(upgraded);
  const res = NextResponse.json({
    verified: true,
    mfaVerified: true,
    aal: 'aal2',
    userId: upgraded.userId,
    staffRoles: upgraded.staffRoles,
    demo: true
  });
  res.headers.append('Set-Cookie', buildSetSessionCookieHeader(cookie, secondsUntil(upgraded.exp)));
  return res;
});
