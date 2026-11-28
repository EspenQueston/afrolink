import { resolveAuthMode, supabaseResendConfirmation } from '@afrolink/auth';
import { resendConfirmationSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, confirmUrl } from '@/lib/auth-api';

/** POST /api/v1/auth/confirm/resend { email, locale } — sends the confirmation link again. */
export const POST = authRoute(async (request, { body }) => {
  const { email, locale } = resendConfirmationSchema.parse(body);
  if (resolveAuthMode() === 'supabase') {
    await supabaseResendConfirmation(email, confirmUrl(request, locale));
  }
  return NextResponse.json({ sent: true }, { status: 202 });
});
