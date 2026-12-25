import crypto from 'node:crypto';
import {
  assertDemoAuthAllowed,
  isAuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  revokeAllUserSessions,
  revokeSessionById,
  supabaseSignIn,
  supabaseSignOut,
  type RequestActor
} from '@afrolink/auth';
import {
  createDataAccess,
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  resolveExecutionMode
} from '@afrolink/database';
import { passwordSignInSchema, sessionSignInSchema } from '@afrolink/schemas';
import {
  authRoute,
  pendingMfaResponse,
  respondWithSupabaseSession,
  sessionResponse,
  signedOutResponse
} from '@/lib/auth-api';

function deterministicDevUserId(email: string): string {
  const hash = crypto.createHash('sha256').update(`afrolink-local:${email.toLowerCase()}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** POST /api/v1/auth/session — sign in with email + password. */
export const POST = authRoute(async (request, { body, requestId }) => {
  if (resolveAuthMode() === 'supabase') {
    const { email, password } = passwordSignInSchema.parse(body);
    try {
      const result = await supabaseSignIn(email, password);
      if (result.mfaRequired) return pendingMfaResponse(request, result.state.refreshToken);
      return respondWithSupabaseSession(request, result.state, { mfaEnabled: result.hasVerifiedFactor }, { status: 201 });
    } catch (err) {
      const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
      const isDeployed = env === 'production' || env === 'staging';
      if (isDeployed || !isAuthServiceError(err) || err.code !== 'AUTH_SERVICE_UNREACHABLE') {
        throw err;
      }
      // Local dev resilience when Supabase Cloud DNS/VPN is offline:
      const actor: RequestActor = {
        userId: deterministicDevUserId(email),
        email,
        aal: 'aal1',
        isBlocked: false,
        staffRoles: [],
        orgMemberships: [],
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600
      };
      const repos = createDataAccess({ mode: resolveExecutionMode(), actor, requestId });
      await repos.account.ensureProfile(email.split('@')[0]);
      return sessionResponse(
        request,
        actor,
        null,
        {
          authenticated: true,
          userId: actor.userId,
          email: actor.email,
          aal: actor.aal,
          offlineDevFallback: true
        },
        201
      );
    }
  }

  // Local demo mode (developer machine and automated tests only): no password check.
  assertDemoAuthAllowed();
  const parsed = sessionSignInSchema.parse(body);
  if (parsed.isBlocked) throw new DomainError('FORBIDDEN', 403, 'Account is blocked.');
  const actor: RequestActor = {
    userId: parsed.userId ?? globalThis.crypto.randomUUID(),
    email: parsed.email,
    aal: 'aal1',
    isBlocked: false,
    staffRoles: [],
    orgMemberships: parsed.orgMemberships ?? [],
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600
  };
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor, requestId });
  await repos.account.ensureProfile(parsed.displayName);
  return sessionResponse(
    request,
    actor,
    null,
    { authenticated: true, userId: actor.userId, email: actor.email, aal: actor.aal, demo: true },
    201
  );
});

/** DELETE /api/v1/auth/session — sign out (body { everywhere: true } revokes all devices). */
export const DELETE = authRoute(async (request, { body }) => {
  const everywhere = Boolean((body as { everywhere?: unknown } | null)?.everywhere);
  const actor = await resolveRequestActor(request);
  if (actor) {
    if (everywhere) {
      revokeAllUserSessions(actor.userId);
      try {
        const store = getMemoryStore();
        store.notifications.unshift({
          id: globalThis.crypto.randomUUID(),
          recipientUserId: actor.userId,
          notificationType: 'security_sessions_revoked',
          payload: { scope: 'all_devices' },
          readAt: null,
          createdAt: new Date().toISOString()
        });
        persistMemoryStoreToDisk();
      } catch {
        // non-blocking
      }
    } else if (actor.sid) {
      revokeSessionById(actor.userId, actor.sid);
    }
  }
  if (resolveAuthMode() === 'supabase') {
    const refreshToken = readRefreshToken(request);
    if (refreshToken) {
      // Fire-and-forget remote Supabase sign-out so local logout is instant even if cloud is slow/offline
      void supabaseSignOut(refreshToken, everywhere).catch(() => {});
    }
  }
  return signedOutResponse();
});
