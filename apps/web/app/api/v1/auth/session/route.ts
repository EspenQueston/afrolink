import { NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  buildSetSessionCookieHeader,
  mintSignedSessionCookie,
  type RequestActor
} from '@afrolink/auth';
import { createDataAccess, DomainError, resolveExecutionMode } from '@afrolink/database';
import { sessionSignInSchema } from '@afrolink/schemas';
import { normalizeIdempotencyKey } from '@afrolink/utils';
import { jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';

function assertIdempotencyHeader(request: Request): void {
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
    assertIdempotencyHeader(request);
    const body = await parseJsonBody(request);
    const parsed = sessionSignInSchema.parse(body);

    if (parsed.isBlocked) {
      throw new DomainError('FORBIDDEN', 403, 'Account is blocked.');
    }

    const actor: RequestActor = {
      userId: parsed.userId ?? globalThis.crypto.randomUUID(),
      email: parsed.email,
      aal: 'aal1',
      isBlocked: false,
      staffRoles: [],
      orgMemberships: parsed.orgMemberships ?? [],
      exp: Math.floor(Date.now() / 1000) + 86400
    };

    const repos = createDataAccess({
      mode: resolveExecutionMode(),
      actor,
      requestId
    });
    await repos.account.ensureProfile(parsed.displayName);

    const signedCookie = await mintSignedSessionCookie(actor);
    return NextResponse.json(
      {
        authenticated: true,
        userId: actor.userId,
        email: actor.email,
        aal: actor.aal
      },
      {
        status: 201,
        headers: {
          'X-Request-Id': requestId,
          'Set-Cookie': buildSetSessionCookieHeader(signedCookie)
        }
      }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function DELETE(request: Request) {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  try {
    assertIdempotencyHeader(request);
    return NextResponse.json(
      { authenticated: false, signedOut: true },
      {
        status: 200,
        headers: {
          'X-Request-Id': requestId,
          'Set-Cookie': buildClearSessionCookieHeader()
        }
      }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
