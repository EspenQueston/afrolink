import {
  AuthServiceError,
  assertDemoAuthAllowed,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseVerifyEnrollment
} from '@afrolink/auth';
import { mfaEnrollVerifySchema } from '@afrolink/schemas';
import { authRoute, DEMO_TOTP_CODES, requireActor, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

/** POST /api/v1/auth/mfa/enroll/verify { factorId, code } — finishes setup, session becomes aal2. */
export const POST = authRoute(async (request, { body }) => {
  const actor = requireActor(await resolveRequestActor(request));
  const { factorId, code } = mfaEnrollVerifySchema.parse(body);
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    if (!DEMO_TOTP_CODES.has(code)) throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid verification code.');
    return sessionResponse(request, { ...actor, aal: 'aal2' }, null, { mfaEnabled: true, aal: 'aal2', demo: true });
  }
  const state = await supabaseVerifyEnrollment(readRefreshToken(request), factorId, code);
  return respondWithSupabaseSession(request, state, { mfaEnabled: true });
});
