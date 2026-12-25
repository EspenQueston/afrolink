import {
  AuthServiceError,
  assertDemoAuthAllowed,
  isAuthServiceError,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseVerifyEnrollment
} from '@afrolink/auth';
import { mfaEnrollVerifySchema } from '@afrolink/schemas';
import { authRoute, DEMO_TOTP_CODES, requireActor, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

function isLocalDev(): boolean {
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  return env !== 'production' && env !== 'staging';
}

/** POST /api/v1/auth/mfa/enroll/verify { factorId, code } — finishes setup, session becomes aal2. */
export const POST = authRoute(async (request, { body }) => {
  const actor = requireActor(await resolveRequestActor(request));
  const { factorId, code } = mfaEnrollVerifySchema.parse(body);
  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    if (!DEMO_TOTP_CODES.has(code)) throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid verification code.');
    return sessionResponse(request, { ...actor, aal: 'aal2' }, null, { mfaEnabled: true, aal: 'aal2', demo: true });
  }
  const refreshToken = readRefreshToken(request);
  if ((!refreshToken || factorId === 'local-totp') && isLocalDev()) {
    if (!DEMO_TOTP_CODES.has(code)) {
      throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Code dev local requis : 123456 ou 000000.');
    }
    return sessionResponse(request, { ...actor, aal: 'aal2' }, null, {
      mfaEnabled: true,
      aal: 'aal2',
      offlineDevFallback: true
    });
  }
  try {
    const state = await supabaseVerifyEnrollment(refreshToken, factorId, code);
    return respondWithSupabaseSession(request, state, { mfaEnabled: true });
  } catch (err) {
    if (isLocalDev() && isAuthServiceError(err) && err.code === 'AUTH_SERVICE_UNREACHABLE') {
      if (!DEMO_TOTP_CODES.has(code)) {
        throw new AuthServiceError('INVALID_MFA_CODE', 400, 'Code dev local requis : 123456 ou 000000.');
      }
      return sessionResponse(request, { ...actor, aal: 'aal2' }, null, {
        mfaEnabled: true,
        aal: 'aal2',
        offlineDevFallback: true
      });
    }
    throw err;
  }
});
