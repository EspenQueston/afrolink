import {
  AuthServiceError,
  assertDemoAuthAllowed,
  hydrateActor,
  isAuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseListFactors,
  supabaseUnenrollTotp
} from '@afrolink/auth';
import { mfaUnenrollSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, requireActor, respondWithSupabaseSession, sessionResponse, withRotatedRefresh } from '@/lib/auth-api';

function isLocalDev(): boolean {
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  return env !== 'production' && env !== 'staging';
}

/** GET /api/v1/auth/mfa — authenticators of the signed-in account. */
export const GET = authRoute(async (request) => {
  const actor = requireActor(await hydrateActor(await resolveRequestActor(request)));
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return NextResponse.json({
      enabled: actor.aal === 'aal2',
      factors: actor.aal === 'aal2' ? [{ id: 'demo-totp', label: 'AfroLink' }] : [],
      aal: actor.aal,
      demo: true
    });
  }
  const refreshToken = readRefreshToken(request);
  if (!refreshToken && isLocalDev()) {
    return NextResponse.json({
      enabled: actor.aal === 'aal2',
      factors: actor.aal === 'aal2' ? [{ id: 'local-totp', label: 'AfroLink' }] : [],
      aal: actor.aal,
      offlineDevFallback: true
    });
  }
  try {
    const { factors, state } = await supabaseListFactors(refreshToken);
    return withRotatedRefresh(request, { enabled: factors.length > 0, factors, aal: state.aal }, state.refreshToken, actor);
  } catch (err) {
    if (isLocalDev() && isAuthServiceError(err) && err.code === 'AUTH_SERVICE_UNREACHABLE') {
      return NextResponse.json({
        enabled: actor.aal === 'aal2',
        factors: actor.aal === 'aal2' ? [{ id: 'local-totp', label: 'AfroLink' }] : [],
        aal: actor.aal,
        offlineDevFallback: true
      });
    }
    throw err;
  }
});

/** DELETE /api/v1/auth/mfa { factorId } — turn two-step verification off (needs aal2). */
export const DELETE = authRoute(async (request, { body }) => {
  const actor = requireActor(await hydrateActor(await resolveRequestActor(request)));
  const { factorId } = mfaUnenrollSchema.parse(body);
  if (actor.staffRoles.length > 0) {
    throw new AuthServiceError('MFA_MANDATORY', 403, 'Two-step verification is mandatory for staff accounts.');
  }
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return sessionResponse(request, { ...actor, aal: 'aal1' }, null, { removed: true, demo: true });
  }
  const refreshToken = readRefreshToken(request);
  if ((!refreshToken || factorId === 'local-totp') && isLocalDev()) {
    return sessionResponse(request, { ...actor, aal: 'aal1' }, null, { removed: true, offlineDevFallback: true });
  }
  try {
    const state = await supabaseUnenrollTotp(refreshToken, factorId);
    return respondWithSupabaseSession(request, state, { removed: true });
  } catch (err) {
    if (isLocalDev() && isAuthServiceError(err) && err.code === 'AUTH_SERVICE_UNREACHABLE') {
      return sessionResponse(request, { ...actor, aal: 'aal1' }, null, { removed: true, offlineDevFallback: true });
    }
    throw err;
  }
});
