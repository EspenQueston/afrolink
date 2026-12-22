import {
  AuthServiceError,
  hydrateActor,
  isAuthServiceError,
  isMobileClient,
  isSessionRevoked,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  SESSION_TTL_SECONDS,
  supabaseListFactors
} from '@afrolink/auth';
import { refreshSessionSchema } from '@afrolink/schemas';
import {
  authRoute,
  pendingMfaResponse,
  respondWithSupabaseSession,
  sessionResponse,
  signedOutResponse
} from '@/lib/auth-api';

/**
 * POST /api/v1/auth/refresh { refreshToken? }
 * Silent sliding refresh for BOTH Web/PWA and Mobile:
 * - Rejects revoked or blocked sessions immediately (clears cookies).
 * - Rotates Supabase refresh token when present and preserves the device `sid`.
 * - Never mints an aal1 app session when the account has a verified TOTP authenticator.
 */
export const POST = authRoute(async (request, { body }) => {
  const existingActor = await resolveRequestActor(request);
  if (existingActor && isSessionRevoked(existingActor)) {
    return signedOutResponse({ authenticated: false, code: 'SESSION_REVOKED' });
  }

  const mobile = isMobileClient(request);
  const nextTtl = mobile ? SESSION_TTL_SECONDS.mobile : SESSION_TTL_SECONDS.web;

  if (resolveAuthMode() !== 'supabase') {
    if (!existingActor) {
      throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
    }
    const nowSec = Math.floor(Date.now() / 1000);
    return sessionResponse(
      request,
      { ...existingActor, iat: nowSec, exp: nowSec + nextTtl },
      null,
      { authenticated: true, demo: true }
    );
  }

  const provided = (body as { refreshToken?: unknown } | null)?.refreshToken;
  const refreshToken =
    typeof provided === 'string'
      ? refreshSessionSchema.parse(body).refreshToken
      : readRefreshToken(request);

  if (!refreshToken) {
    // Local dev offline fallback: if the user signed in via local fallback (no Supabase refresh cookie),
    // verify the session is still valid & unblocked and slide the TTL.
    const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
    const isDeployed = env === 'production' || env === 'staging';
    if (!isDeployed && existingActor) {
      const hydrated = await hydrateActor(existingActor);
      if (!hydrated || hydrated.isBlocked) {
        return signedOutResponse({ authenticated: false, code: 'SESSION_REVOKED' });
      }
      const nowSec = Math.floor(Date.now() / 1000);
      return sessionResponse(
        request,
        { ...hydrated, iat: nowSec, exp: nowSec + nextTtl },
        null,
        { authenticated: true, offlineDevFallback: true }
      );
    }
    throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
  }

  try {
    const { factors, state } = await supabaseListFactors(refreshToken);
    if (factors.length > 0 && state.aal !== 'aal2') {
      return pendingMfaResponse(request, state.refreshToken);
    }
    return respondWithSupabaseSession(
      request,
      state,
      { mfaEnabled: factors.length > 0 },
      { existingSid: existingActor?.sid }
    );
  } catch (err) {
    const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
    const isDeployed = env === 'production' || env === 'staging';
    if (!isDeployed && existingActor && isAuthServiceError(err) && err.code === 'AUTH_SERVICE_UNREACHABLE') {
      const nowSec = Math.floor(Date.now() / 1000);
      return sessionResponse(
        request,
        { ...existingActor, iat: nowSec, exp: nowSec + nextTtl },
        refreshToken,
        { authenticated: true, offlineDevFallback: true }
      );
    }
    throw err;
  }
});
