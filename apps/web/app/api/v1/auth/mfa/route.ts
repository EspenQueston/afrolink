import {
  AuthServiceError,
  assertDemoAuthAllowed,
  hydrateActor,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseListFactors,
  supabaseUnenrollTotp
} from '@afrolink/auth';
import { mfaUnenrollSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, requireActor, respondWithSupabaseSession, withRotatedRefresh } from '@/lib/auth-api';

/** GET /api/v1/auth/mfa — authenticators of the signed-in account. */
export const GET = authRoute(async (request) => {
  const actor = requireActor(await hydrateActor(await resolveRequestActor(request)));
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    return NextResponse.json({ enabled: actor.aal === 'aal2', factors: [], aal: actor.aal, demo: true });
  }
  const { factors, state } = await supabaseListFactors(readRefreshToken(request));
  return withRotatedRefresh(request, { enabled: factors.length > 0, factors, aal: state.aal }, state.refreshToken, actor);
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
    return NextResponse.json({ removed: true, demo: true });
  }
  const state = await supabaseUnenrollTotp(readRefreshToken(request), factorId);
  return respondWithSupabaseSession(request, state, { removed: true });
});
