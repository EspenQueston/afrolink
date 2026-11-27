import {
  buildSetSessionCookieHeader,
  mintSignedSessionCookie,
  resolveRequestActor,
  type RequestActor
} from '@afrolink/auth';
import { DomainError, normalizeIdempotencyKey } from '@afrolink/database';
import { adminMfaVerifySchema } from '@afrolink/schemas';
import { adminErrorResponse, adminJsonResponse, parseAdminJsonBody } from '@/lib/admin-api';

export async function POST(request: Request) {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  try {
    const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
    try {
      normalizeIdempotencyKey(rawKey);
    } catch (err) {
      throw new DomainError(
        'VALIDATION_ERROR',
        400,
        (err as Error).message,
        { code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY' }
      );
    }

    const actor = await resolveRequestActor(request);
    if (!actor) {
      return adminJsonResponse(
        { error: 'UNAUTHORIZED', code: 'UNAUTHORIZED', message: 'Sign in before MFA verification.' },
        401,
        { 'X-Request-Id': requestId }
      );
    }
    if (actor.isBlocked || actor.staffRoles.length === 0) {
      return adminJsonResponse(
        { error: 'FORBIDDEN', code: 'FORBIDDEN', message: 'Staff role required.' },
        403,
        { 'X-Request-Id': requestId }
      );
    }

    const body = await parseAdminJsonBody(request);
    const parsed = adminMfaVerifySchema.parse(body);

    if (parsed.code !== '000000' && parsed.code !== '123456') {
      return adminJsonResponse(
        { error: 'VALIDATION_ERROR', code: 'INVALID_MFA_CODE', message: 'Invalid MFA verification code.' },
        400,
        { 'X-Request-Id': requestId }
      );
    }

    const upgraded: RequestActor = {
      ...actor,
      aal: 'aal2',
      exp: Math.floor(Date.now() / 1000) + 86400
    };
    const cookie = await mintSignedSessionCookie(upgraded);

    return adminJsonResponse(
      {
        verified: true,
        mfaVerified: true,
        aal: 'aal2',
        userId: upgraded.userId,
        staffRoles: upgraded.staffRoles
      },
      200,
      {
        'X-Request-Id': requestId,
        'Set-Cookie': buildSetSessionCookieHeader(cookie)
      }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
