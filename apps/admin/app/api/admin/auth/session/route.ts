import crypto from 'node:crypto';
import {
  assertDemoAuthAllowed,
  buildClearRefreshCookieHeader,
  buildSetSessionCookieHeader,
  isAuthServiceError,
  mintSignedSessionCookie,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  revokeAllUserSessions,
  revokeSessionById,
  supabaseSignIn,
  supabaseSignOut,
  type RequestActor
} from '@afrolink/auth';
import { DomainError, getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import { passwordSignInSchema, sessionSignInSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import {
  adminAuthRoute,
  adminPendingResponse,
  adminSignedOutResponse,
  assertStaff,
  checkAdminDeviceLimit
} from '@/lib/admin-auth';
import { verifyStaffPassword } from '@/lib/team-invitations';

function deterministicDevAdminId(email: string): string {
  const hash = crypto.createHash('sha256').update(`afrolink-local-admin:${email.toLowerCase()}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * POST /api/admin/auth/session { email, password }
 * Step 1 of the back-office sign-in. The authenticator step (/auth/mfa) is always required.
 */
export const POST = adminAuthRoute(async (_request, { body }) => {
  // Check invited local Admin Staff credentials first so invited team members can sign in seamlessly
  const pwCheck = passwordSignInSchema.safeParse(body);
  if (pwCheck.success) {
    const normalizedEmail = pwCheck.data.email.trim().toLowerCase();
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const storedCred = store.staffCredentials.get(normalizedEmail);
    if (storedCred) {
      if (!verifyStaffPassword(pwCheck.data.password, storedCred.salt, storedCred.hash)) {
        throw new DomainError('UNAUTHORIZED', 401, 'Invalid email or password.');
      }
      const staffProfile = Array.from(store.profiles.values()).find(
        (p) => p.email.trim().toLowerCase() === normalizedEmail
      );
      const roles = staffProfile ? Array.from(store.staffRolesByUser.get(staffProfile.id) ?? []) : [];
      if (!staffProfile || staffProfile.isBlocked || roles.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Staff account is inactive or blocked.');
      }
      const cap = checkAdminDeviceLimit(staffProfile.id, roles);
      if (!cap.allowed) return cap.response;
      const now = Math.floor(Date.now() / 1000);
      const actor: RequestActor = {
        userId: staffProfile.id,
        email: normalizedEmail,
        aal: 'aal1',
        isBlocked: false,
        staffRoles: roles,
        orgMemberships: [],
        sid: globalThis.crypto.randomUUID(),
        iat: now,
        exp: now + 8 * 3600
      };
      const cookie = await mintSignedSessionCookie(actor);
      const res = NextResponse.json({
        authenticated: true,
        userId: actor.userId,
        aal: actor.aal,
        staffRoles: actor.staffRoles,
        mfaRequired: true,
        enrolled: true
      });
      res.headers.append('Set-Cookie', buildSetSessionCookieHeader(cookie, 8 * 3600));
      res.headers.append('Set-Cookie', buildClearRefreshCookieHeader());
      return res;
    }
  }

  if (resolveAuthMode() === 'supabase') {
    const { email, password } = passwordSignInSchema.parse(body);
    try {
      const result = await supabaseSignIn(email, password);
      const directory = await assertStaff(result.state.userId, result.state.accessToken);
      const cap = checkAdminDeviceLimit(result.state.userId, directory.staffRoles);
      if (!cap.allowed) return cap.response;
      return adminPendingResponse(result.state.refreshToken, { enrolled: result.hasVerifiedFactor });
    } catch (err) {
      const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
      const isDeployed = env === 'production' || env === 'staging';
      const isOfflineSupabase =
        isAuthServiceError(err) &&
        (err.code === 'AUTH_SERVICE_UNREACHABLE' || err.code === 'DIRECTORY_UNAVAILABLE');
      if (isDeployed || !isOfflineSupabase) {
        throw err;
      }
      // Local dev resilience when Supabase Cloud DNS/VPN is offline:
      const localUserId = deterministicDevAdminId(email);
      const localRoles: RequestActor['staffRoles'] = ['admin'];
      const cap = checkAdminDeviceLimit(localUserId, localRoles);
      if (!cap.allowed) return cap.response;
      const now = Math.floor(Date.now() / 1000);
      const actor: RequestActor = {
        userId: localUserId,
        email,
        aal: 'aal1',
        isBlocked: false,
        staffRoles: localRoles,
        orgMemberships: [],
        sid: globalThis.crypto.randomUUID(),
        iat: now,
        exp: now + 8 * 3600
      };
      const cookie = await mintSignedSessionCookie(actor);
      const res = NextResponse.json({
        authenticated: true,
        userId: actor.userId,
        aal: actor.aal,
        staffRoles: actor.staffRoles,
        mfaRequired: true,
        enrolled: true,
        offlineDevFallback: true
      });
      res.headers.append('Set-Cookie', buildSetSessionCookieHeader(cookie, 8 * 3600));
      res.headers.append('Set-Cookie', buildClearRefreshCookieHeader());
      return res;
    }
  }

  // Local demo mode only: roles come from the request so tests can impersonate staff.
  assertDemoAuthAllowed();
  const parsed = sessionSignInSchema.parse(body);
  if (parsed.isBlocked) throw new DomainError('FORBIDDEN', 403, 'Staff account is blocked.');
  const staffRoles = parsed.staffRoles ?? [];
  if (staffRoles.length === 0) throw new DomainError('FORBIDDEN', 403, 'Staff role required.');
  const demoUserId = parsed.userId ?? deterministicDevAdminId(parsed.email);
  const cap = checkAdminDeviceLimit(demoUserId, staffRoles);
  if (!cap.allowed) return cap.response;
  const nowSec = Math.floor(Date.now() / 1000);
  const actor: RequestActor = {
    userId: demoUserId,
    email: parsed.email,
    aal: 'aal1',
    isBlocked: false,
    staffRoles,
    orgMemberships: [],
    sid: globalThis.crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + 8 * 3600
  };
  const cookie = await mintSignedSessionCookie(actor);
  const res = NextResponse.json({
    authenticated: true,
    userId: actor.userId,
    aal: actor.aal,
    staffRoles: actor.staffRoles,
    mfaRequired: true,
    enrolled: true,
    demo: true
  });
  res.headers.append('Set-Cookie', buildSetSessionCookieHeader(cookie, 8 * 3600));
  return res;
});

export const DELETE = adminAuthRoute(async (request, { body }) => {
  const everywhere = Boolean((body as { everywhere?: unknown } | null)?.everywhere);
  const actor = await resolveRequestActor(request);
  if (actor) {
    if (everywhere) {
      revokeAllUserSessions(actor.userId);
    } else if (actor.sid) {
      revokeSessionById(actor.userId, actor.sid);
    }
  }
  if (resolveAuthMode() === 'supabase') {
    const refreshToken = readRefreshToken(request);
    if (refreshToken) {
      void supabaseSignOut(refreshToken, everywhere).catch(() => {});
    }
  }
  return adminSignedOutResponse();
});
