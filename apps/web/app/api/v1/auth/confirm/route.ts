import { AuthServiceError, resolveAuthMode, supabaseListFactors, supabaseVerifyEmailToken } from '@afrolink/auth';
import { confirmEmailTokenSchema } from '@afrolink/schemas';
import { authRoute, pendingMfaResponse, respondWithSupabaseSession } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/confirm { tokenHash, type }
 * Called by /[locale]/auth/confirm when someone opens a link from an AfroLink email
 * (account confirmation, password reset, email change).
 */
export const POST = authRoute(async (request, { body }) => {
  if (resolveAuthMode() !== 'supabase') {
    throw new AuthServiceError('LINK_EXPIRED', 400, 'Email links are only used with Supabase Auth.');
  }
  const { tokenHash, type } = confirmEmailTokenSchema.parse(body);
  const state = await supabaseVerifyEmailToken(tokenHash, type);
  const { factors, state: rotated } = await supabaseListFactors(state.refreshToken);
  const needsMfa = factors.length > 0 && rotated.aal !== 'aal2';

  if (type !== 'recovery') {
    if (needsMfa) {
      return pendingMfaResponse(request, rotated.refreshToken);
    }
    return respondWithSupabaseSession(request, rotated, { confirmed: true, next: 'app' });
  }

  // For MFA-protected accounts, scope the session to password reset only until aal2 is completed.
  return respondWithSupabaseSession(
    request,
    rotated,
    { confirmed: true, next: 'new-password', mfaRequired: needsMfa },
    { recovery: true, recoveryOnly: needsMfa }
  );
});
