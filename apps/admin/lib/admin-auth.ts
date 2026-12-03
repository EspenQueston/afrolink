import { NextResponse } from 'next/server';
import {
  AuthServiceError,
  buildActor,
  buildClearRefreshCookieHeader,
  buildClearSessionCookieHeader,
  buildSetRefreshCookieHeader,
  buildSetSessionCookieHeader,
  loadActorDirectory,
  mintSignedSessionCookie,
  secondsUntil,
  type AuthSessionState
} from '@afrolink/auth';
import { DomainError, normalizeIdempotencyKey } from '@afrolink/database';
import { ADMIN_RESPONSE_HEADERS, adminErrorResponse, parseAdminJsonBody } from '@/lib/admin-api';

/** Password accepted, authenticator step pending: 10 minutes. */
const PENDING_MFA_SECONDS = 10 * 60;

export function adminAuthRoute(
  handler: (request: Request, ctx: { requestId: string; body: unknown }) => Promise<NextResponse>
) {
  return async (request: Request): Promise<NextResponse> => {
    const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
    try {
      if (request.method !== 'GET') {
        const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
        try {
          normalizeIdempotencyKey(rawKey);
        } catch (err) {
          throw new DomainError('VALIDATION_ERROR', 400, (err as Error).message, {
            code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY'
          });
        }
      }
      const body = request.method === 'GET' ? {} : await parseAdminJsonBody(request);
      const res = await handler(request, { requestId, body });
      for (const [k, v] of Object.entries(ADMIN_RESPONSE_HEADERS)) res.headers.set(k, v);
      res.headers.set('X-Request-Id', requestId);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } catch (err) {
      return adminErrorResponse(err, requestId);
    }
  };
}

/** Only accounts with an active staff role (from user_roles) may use the back-office. */
export async function assertStaff(userId: string, accessToken?: string) {
  const directory = await loadActorDirectory(userId, { fresh: true, accessToken });
  if (directory.isBlocked) throw new AuthServiceError('ACCOUNT_BLOCKED', 403, 'This account is suspended.');
  if (directory.staffRoles.length === 0) {
    throw new AuthServiceError('FORBIDDEN', 403, 'This account has no back-office access.');
  }
  return directory;
}

export function adminPendingResponse(refreshToken: string, body: Record<string, unknown>): NextResponse {
  const res = NextResponse.json({ authenticated: false, mfaRequired: true, ...body });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, PENDING_MFA_SECONDS));
  return res;
}

export function adminRotatedResponse(refreshToken: string, body: Record<string, unknown>): NextResponse {
  const res = NextResponse.json(body);
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, PENDING_MFA_SECONDS));
  return res;
}

/** aal2 reached: 8-hour back-office session, MFA asked again at the next sign-in. */
export async function adminSessionResponse(state: AuthSessionState): Promise<NextResponse> {
  if (state.aal !== 'aal2') throw new AuthServiceError('MFA_REQUIRED', 403, 'Authenticator code required.');
  const directory = await assertStaff(state.userId, state.accessToken);
  const actor = buildActor(state, directory, 'admin');
  const token = await mintSignedSessionCookie(actor);
  const maxAge = secondsUntil(actor.exp);
  const res = NextResponse.json({
    verified: true,
    mfaVerified: true,
    aal: 'aal2',
    userId: actor.userId,
    staffRoles: actor.staffRoles,
    expiresAt: actor.exp
  });
  res.headers.append('Set-Cookie', buildSetSessionCookieHeader(token, maxAge));
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(state.refreshToken, maxAge));
  return res;
}

export function adminSignedOutResponse(): NextResponse {
  const res = NextResponse.json({ authenticated: false, signedOut: true });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildClearRefreshCookieHeader());
  return res;
}
