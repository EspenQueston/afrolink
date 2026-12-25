import { assertDemoAuthAllowed, AuthServiceError, resolveAuthMode, supabaseSignUp, type RequestActor } from '@afrolink/auth';
import { createDataAccess, getMemoryStore, isEmailReservedForStaff, resolveExecutionMode } from '@afrolink/database';
import { signUpSchema } from '@afrolink/schemas';
import { NextResponse } from 'next/server';
import { authRoute, confirmUrl, respondWithSupabaseSession, sessionResponse } from '@/lib/auth-api';

/**
 * POST /api/v1/auth/sign-up
 * { email, password, displayName, phone: { country, number }, acceptTerms: true, locale }
 * Supabase mode: sends the confirmation email; the account works once the link is opened.
 */
export const POST = authRoute(async (request, { body, requestId }) => {
  const input = signUpSchema.parse(body);
  const normalizedEmail = input.email.trim().toLowerCase();

  // Strict separation: Admin Team emails can never be registered as regular users or partners.
  if (isEmailReservedForStaff(normalizedEmail)) {
    throw new AuthServiceError(
      'STAFF_EMAIL_RESERVED',
      409,
      'This email is reserved for an AfroLink Admin Team member and cannot be registered as a user or partner.'
    );
  }

  if (resolveAuthMode() === 'supabase') {
    const result = await supabaseSignUp({
      email: normalizedEmail,
      password: input.password,
      displayName: input.displayName,
      phoneE164: input.phone,
      locale: input.locale,
      redirectTo: confirmUrl(request, input.locale)
    });
    if (result.state) {
      // Email confirmation disabled on this project: signed in straight away.
      return respondWithSupabaseSession(request, result.state, { needsConfirmation: false }, { status: 201, displayNameHint: input.displayName });
    }
    return NextResponse.json({ authenticated: false, needsConfirmation: true, email: normalizedEmail }, { status: 201 });
  }

  assertDemoAuthAllowed();
  const store = getMemoryStore();
  const existing = Array.from(store.profiles.values()).find(
    (p) => p.email.trim().toLowerCase() === normalizedEmail
  );
  if (existing) {
    throw new AuthServiceError(
      'EMAIL_ALREADY_REGISTERED',
      409,
      'An account with this email address already exists.'
    );
  }
  const actor: RequestActor = {
    userId: globalThis.crypto.randomUUID(),
    email: normalizedEmail,
    aal: 'aal1',
    isBlocked: false,
    staffRoles: [],
    orgMemberships: [],
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600
  };
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor, requestId });
  await repos.account.ensureProfile(input.displayName, input.phone);
  return sessionResponse(
    request,
    actor,
    null,
    { authenticated: true, needsConfirmation: false, userId: actor.userId, email: actor.email, demo: true },
    201
  );
});
