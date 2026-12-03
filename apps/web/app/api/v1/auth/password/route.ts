import {
  AuthServiceError,
  assertDemoAuthAllowed,
  hydrateActor,
  readRefreshToken,
  resolveAuthMode,
  resolveRequestActor,
  supabaseChangePassword,
  supabaseUpdatePassword,
  supabaseVerifyMfa
} from '@afrolink/auth';
import { changePasswordSchema, newPasswordSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, requireActor, respondWithSupabaseSession } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/password
 * - { currentPassword, newPassword }: change from "My account".
 * - { password, code? }: choose a new password right after opening a reset link (15 min window).
 */
export const POST = authRoute(async (request, { body }) => {
  const isChange = typeof (body as { currentPassword?: unknown })?.currentPassword === 'string';
  const rawActor = await resolveRequestActor(request, { allowRecoveryOnly: !isChange });
  const actor = requireActor(await hydrateActor(rawActor));

  if (resolveAuthMode() !== 'supabase') {
    assertDemoAuthAllowed();
    if (isChange) changePasswordSchema.parse(body);
    else newPasswordSchema.parse(body);
    return NextResponse.json({ updated: true, demo: true }, { status: 200 });
  }

  const refreshToken = readRefreshToken(request);
  if (isChange) {
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);
    if (!actor.email) throw new AuthServiceError('AUTH_ERROR', 400, 'No email on this account.');
    const state = await supabaseChangePassword(refreshToken, actor.email, currentPassword, newPassword);
    return respondWithSupabaseSession(request, state, { updated: true });
  }

  const { password, code } = newPasswordSchema.parse(body);
  if (!actor.recoveryUntil || actor.recoveryUntil < Math.floor(Date.now() / 1000)) {
    throw new AuthServiceError('RECOVERY_EXPIRED', 403, 'Open the reset link again to choose a new password.');
  }
  // Accounts with an authenticator must reach aal2 before Supabase accepts a new password.
  const tokenForUpdate = code ? (await supabaseVerifyMfa(refreshToken, code)).refreshToken : refreshToken;
  const state = await supabaseUpdatePassword(tokenForUpdate, password);
  return respondWithSupabaseSession(request, state, { updated: true });
});
