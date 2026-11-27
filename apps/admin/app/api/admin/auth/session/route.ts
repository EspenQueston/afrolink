import {
  buildClearSessionCookieHeader,
  buildSetSessionCookieHeader,
  mintSignedSessionCookie,
  type RequestActor
} from '@afrolink/auth';
import { DomainError, normalizeIdempotencyKey } from '@afrolink/database';
import { sessionSignInSchema } from '@afrolink/schemas';
import { adminErrorResponse, adminJsonResponse, parseAdminJsonBody } from '@/lib/admin-api';

function assertAdminIdempotencyKey(request: Request): void {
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
}

export async function POST(request: Request) {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  try {
    assertAdminIdempotencyKey(request);
    const body = await parseAdminJsonBody(request);
    const parsed = sessionSignInSchema.parse(body);

    if (parsed.isBlocked) {
      throw new DomainError('FORBIDDEN', 403, 'Staff account is blocked.');
    }

    const staffRoles = parsed.staffRoles ?? [];
    if (staffRoles.length === 0) {
      return adminJsonResponse(
        { error: 'FORBIDDEN', code: 'FORBIDDEN', message: 'Staff role required.' },
        403,
        { 'X-Request-Id': requestId }
      );
    }

    const actor: RequestActor = {
      userId: parsed.userId ?? globalThis.crypto.randomUUID(),
      email: parsed.email,
      aal: 'aal1',
      isBlocked: false,
      staffRoles,
      orgMemberships: [],
      exp: Math.floor(Date.now() / 1000) + 86400
    };

    const cookie = await mintSignedSessionCookie(actor);
    return adminJsonResponse(
      {
        authenticated: true,
        userId: actor.userId,
        aal: actor.aal,
        staffRoles: actor.staffRoles,
        mfaRequired: true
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

export async function DELETE(request: Request) {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  try {
    assertAdminIdempotencyKey(request);
    return adminJsonResponse(
      { authenticated: false, signedOut: true },
      200,
      {
        'X-Request-Id': requestId,
        'Set-Cookie': buildClearSessionCookieHeader()
      }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
