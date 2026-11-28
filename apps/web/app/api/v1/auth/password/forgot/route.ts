import { resolveAuthMode, supabaseSendPasswordReset } from '@afrolink/auth';
import { forgotPasswordSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, confirmUrl } from '@/lib/auth-api';

/** POST /api/v1/auth/password/forgot { email, locale } — always 202 (no account enumeration). */
export const POST = authRoute(async (request, { body }) => {
  const { email, locale } = forgotPasswordSchema.parse(body);
  if (resolveAuthMode() === 'supabase') {
    await supabaseSendPasswordReset(email, confirmUrl(request, locale));
  }
  return NextResponse.json({ sent: true }, { status: 202 });
});
