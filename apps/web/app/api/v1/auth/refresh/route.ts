import {
  AuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseListFactors
} from '@afrolink/auth';
import { refreshSessionSchema } from '@afrolink/schemas';
import { authRoute, pendingMfaResponse, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/refresh { refreshToken? } — mobile keeps people signed in:
 * a new 24 h app session + a new refresh token (Supabase rotates them).
 * Never mints an aal1 app session when the account has a verified TOTP authenticator.
 */
export const POST = authRoute(async (request, { body }) => {
  if (resolveAuthMode() !== 'supabase') {
    const actor = await resolveRequestActor(request);
    if (!actor) throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
    return sessionResponse(request, { ...actor, exp: Math.floor(Date.now() / 1000) + 24 * 3600 }, null, { authenticated: true, demo: true });
  }
  const provided = (body as { refreshToken?: unknown } | null)?.refreshToken;
  const refreshToken = typeof provided === 'string' ? refreshSessionSchema.parse(body).refreshToken : readRefreshToken(request);
  if (!refreshToken) throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
  const { factors, state } = await supabaseListFactors(refreshToken);
  if (factors.length > 0 && state.aal !== 'aal2') {
    return pendingMfaResponse(request, state.refreshToken);
  }
  return respondWithSupabaseSession(request, state, { mfaEnabled: factors.length > 0 });
});
