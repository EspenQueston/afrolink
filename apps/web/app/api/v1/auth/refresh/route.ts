import {
  AuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseRefresh
} from '@afrolink/auth';
import { refreshSessionSchema } from '@afrolink/schemas';
import { authRoute, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/refresh { refreshToken? } — mobile keeps people signed in:
 * a new 24 h app session + a new refresh token (Supabase rotates them).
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
  const state = await supabaseRefresh(refreshToken);
  return respondWithSupabaseSession(request, state, {});
});
