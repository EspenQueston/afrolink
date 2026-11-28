import { AuthServiceError, resolveAuthMode, supabaseListFactors, supabaseVerifyEmailToken } from '@afrolink/auth';
import { confirmEmailTokenSchema } from '@afrolink/schemas';
import { authRoute, respondWithSupabaseSession } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/confirm { tokenHash, type }
 * Called by /[locale]/auth/confirm when someone opens a link from an AfroLink email
 * (account confirmation, password reset, email change). Signs the person in.
 */
export const POST = authRoute(async (request, { body }) => {
  if (resolveAuthMode() !== 'supabase') {
    throw new AuthServiceError('LINK_EXPIRED', 400, 'Email links are only used with Supabase Auth.');
  }
  const { tokenHash, type } = confirmEmailTokenSchema.parse(body);
  const state = await supabaseVerifyEmailToken(tokenHash, type);
  if (type !== 'recovery') {
    return respondWithSupabaseSession(request, state, { confirmed: true, next: 'app' });
  }
  // Tell the reset screen whether it must also ask for the authenticator code.
  const { factors, state: rotated } = await supabaseListFactors(state.refreshToken);
  return respondWithSupabaseSession(
    request,
    rotated,
    { confirmed: true, next: 'new-password', mfaRequired: factors.length > 0 },
    { recovery: true }
  );
});
