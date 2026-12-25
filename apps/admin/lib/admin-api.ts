import { NextResponse } from 'next/server';
import {
  hydrateActor,
  isAuthServiceError,
  isSessionRevoked,
  listActiveAdminSessions,
  parseDeviceLabel,
  registerSession,
  resolveRequestActor,
  type RequestActor
} from '@afrolink/auth';
import {
  createDataAccess,
  type DataAccess,
  DomainError,
  isDomainError,
  resolveExecutionMode
} from '@afrolink/database';
import { ZodError } from '@afrolink/schemas';

export const ADMIN_RESPONSE_HEADERS: Record<string, string> = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer'
};

export async function getAdminRequestContext(request: Request): Promise<{
  actor: RequestActor | null;
  requestId: string;
  repos: DataAccess;
}> {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  const rawActor = await hydrateActor(await resolveRequestActor(request));
  let actor: RequestActor | null = rawActor;
  if (actor && isSessionRevoked(actor)) {
    actor = null;
  } else if (actor && actor.aal === 'aal2' && actor.staffRoles.length > 0 && actor.sid) {
    // Ensure active AAL2 admin sessions are always tracked in the live device registry
    const active = listActiveAdminSessions(actor.userId, actor.sid);
    if (!active.some((s) => s.sid === actor!.sid)) {
      const dev = parseDeviceLabel(request);
      registerSession({
        sid: actor.sid,
        userId: actor.userId,
        email: actor.email ?? null,
        displayName: actor.email?.split('@')[0] ?? 'Admin',
        roleLabel: actor.staffRoles.join(', '),
        clientType: 'admin',
        deviceLabel: dev.deviceLabel,
        ipHint: dev.ipHint,
        expSeconds: actor.exp ?? Math.floor(Date.now() / 1000) + 8 * 3600
      });
    }
  }
  const requestIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    null;

  const repos = createDataAccess({
    mode: resolveExecutionMode(),
    actor,
    requestIp,
    requestId
  });
  return { actor, requestId, repos };
}

export async function parseAdminJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw || raw.trim().length === 0) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new DomainError('VALIDATION_ERROR', 400, 'Malformed JSON request body.');
  }
}

export function adminJsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      ...ADMIN_RESPONSE_HEADERS,
      ...extraHeaders
    }
  });
}

export function adminErrorResponse(err: unknown, requestId?: string): NextResponse {
  const extra: Record<string, string> = requestId ? { 'X-Request-Id': requestId } : {};

  if (err instanceof ZodError) {
    return adminJsonResponse(
      {
        error: 'VALIDATION_ERROR',
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed.',
        issues: err.flatten()
      },
      422,
      extra
    );
  }

  if (isAuthServiceError(err)) {
    return adminJsonResponse({ error: err.code, code: err.code, message: err.message }, err.httpStatus, extra);
  }

  if (isDomainError(err)) {
    const detailCode =
      err.details &&
      typeof err.details === 'object' &&
      'code' in err.details &&
      typeof (err.details as { code?: unknown }).code === 'string'
        ? (err.details as { code: string }).code
        : err.code;
    return adminJsonResponse(
      {
        error: detailCode,
        code: detailCode,
        message: err.message
      },
      err.httpStatus,
      extra
    );
  }

  return adminJsonResponse(
    {
      error: 'INTERNAL_SERVER_ERROR',
      code: 'INTERNAL_SERVER_ERROR',
      message: err instanceof Error ? err.message : 'Unexpected server error.'
    },
    500,
    extra
  );
}

export async function handleAdminIdempotentMutation<T>(
  request: Request,
  handler: (ctx: {
    actor: RequestActor;
    requestId: string;
    idempotencyKey: string;
    body: unknown;
    repos: DataAccess;
  }) => Promise<{ status: number; body: T; headers?: Record<string, string> }> | {
    status: number;
    body: T;
    headers?: Record<string, string>;
  },
  options?: { requiredPermission?: string }
): Promise<NextResponse> {
  const { actor, requestId, repos } = await getAdminRequestContext(request);
  try {
    if (!actor) {
      throw new DomainError('UNAUTHORIZED', 401, 'Staff authentication required.');
    }
    if (actor.isBlocked || actor.staffRoles.length === 0) {
      throw new DomainError('FORBIDDEN', 403, 'Staff role required.');
    }
    if (actor.aal !== 'aal2') {
      throw new DomainError('MFA_REQUIRED', 403, 'MFA assurance level aal2 required.');
    }
    if (options?.requiredPermission) {
      await repos.auth.requireStaffPermission(options.requiredPermission);
    }

    const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
    const body = await parseAdminJsonBody(request);
    const pathname = new URL(request.url).pathname;

    let extraHeaders: Record<string, string> | undefined;
    const outcome = await repos.idempotency.executeIdempotent({
      rawKey,
      method: request.method,
      path: pathname,
      payload: body,
      handler: async () => {
        const res = await handler({
          actor,
          requestId,
          idempotencyKey: rawKey!.trim(),
          body,
          repos
        });
        extraHeaders = res.headers;
        return { status: res.status, body: res.body };
      }
    });

    return adminJsonResponse(outcome.body, outcome.status, {
      'X-Request-Id': requestId,
      ...(extraHeaders ?? {})
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
