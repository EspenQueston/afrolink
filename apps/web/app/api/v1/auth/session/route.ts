import {
  assertDemoAuthAllowed,
  readRefreshToken,
  resolveAuthMode,
  supabaseSignIn,
  supabaseSignOut,
  type RequestActor
} from '@afrolink/auth';
import { createDataAccess, DomainError, resolveExecutionMode } from '@afrolink/database';
import { passwordSignInSchema, sessionSignInSchema } from '@afrolink/schemas';
import {
  authRoute,
  pendingMfaResponse,
  respondWithSupabaseSession,
  sessionResponse,
  signedOutResponse
} from '@/lib/auth-api';

/** POST /api/v1/auth/session — sign in with email + password. */
export const POST = authRoute(async (request, { body, requestId }) => {
  if (resolveAuthMode() === 'supabase') {
    const { email, password } = passwordSignInSchema.parse(body);
    const result = await supabaseSignIn(email, password);
    if (result.mfaRequired) return pendingMfaResponse(request, result.state.refreshToken);
    return respondWithSupabaseSession(request, result.state, { mfaEnabled: result.hasVerifiedFactor }, { status: 201 });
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
  if (resolveAuthMode() === 'supabase') {
    const everywhere = Boolean((body as { everywhere?: unknown } | null)?.everywhere);
    await supabaseSignOut(readRefreshToken(request), everywhere);
  }
  return signedOutResponse();
});
