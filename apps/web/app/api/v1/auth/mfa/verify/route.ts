import {
  AuthServiceError,
  assertDemoAuthAllowed,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseVerifyMfa
} from '@afrolink/auth';
import { mfaCodeSchema } from '@afrolink/schemas';
import { authRoute, DEMO_TOTP_CODES, requireActor, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

/** POST /api/v1/auth/mfa/verify { code } — second step of sign-in when an authenticator is set up. */
export const POST = authRoute(async (request, { body }) => {
  const { code } = mfaCodeSchema.parse(body);
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    const actor = requireActor(await resolveRequestActor(request));
    if (!DEMO_TOTP_CODES.has(code)) throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid verification code.');
    return sessionResponse(request, { ...actor, aal: 'aal2' }, null, { authenticated: true, aal: 'aal2', demo: true });
  }
  const state = await supabaseVerifyMfa(readRefreshToken(request), code);
  return respondWithSupabaseSession(request, state, { mfaEnabled: true });
});
