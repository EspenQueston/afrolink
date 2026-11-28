import { NextResponse } from 'next/server';
import { hydrateActor, isAuthServiceError, resolveRequestActor, type RequestActor } from '@afrolink/auth';
import {
  createDataAccess,
  type DataAccess,
  DomainError,
  isDomainError,
  resolveExecutionMode
} from '@afrolink/database';
import { ZodError } from '@afrolink/schemas';

export async function getRequestContext(request: Request): Promise<{
  actor: RequestActor | null;
  requestId: string;
  repos: DataAccess;
}> {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  const actor = await hydrateActor(await resolveRequestActor(request));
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

export async function parseJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw || raw.trim().length === 0) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new DomainError('VALIDATION_ERROR', 400, 'Malformed JSON request body.');
  }
}

export function jsonErrorResponse(err: unknown, requestId?: string): NextResponse {
  const headers: Record<string, string> = {};
  if (requestId) headers['X-Request-Id'] = requestId;

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed.',
        issues: err.flatten()
      },
      { status: 422, headers }
    );
  }

  if (isAuthServiceError(err)) {
    return NextResponse.json(
      { error: err.code, code: err.code, message: err.message },
      { status: err.httpStatus, headers }
    );
  }

  if (isDomainError(err)) {
    const detailCode =
      err.details &&
      typeof err.details === 'object' &&
      'code' in err.details &&
      typeof (err.details as { code?: unknown }).code === 'string'
        ? (err.details as { code: string }).code
        : err.code;

    return NextResponse.json(
      {
        error: detailCode,
        code: detailCode,
        message: err.message,
        ...(err.details ? { details: err.details } : {})
      },
      { status: err.httpStatus, headers }
    );
  }

  return NextResponse.json(
    {
      error: 'INTERNAL_SERVER_ERROR',
      code: 'INTERNAL_SERVER_ERROR',
      message: err instanceof Error ? err.message : 'Unexpected server error.'
    },
    { status: 500, headers }
  );
}

export async function handleIdempotentMutation<T>(
  request: Request,
  options: {
    allowAnonymous?: boolean;
    handler: (ctx: {
      actor: RequestActor | null;
      requestId: string;
      idempotencyKey: string;
      body: unknown;
      repos: DataAccess;
    }) => Promise<{ status: number; body: T; headers?: Record<string, string> }> | {
      status: number;
      body: T;
      headers?: Record<string, string>;
    };
  }
): Promise<NextResponse> {
  const { actor, requestId, repos } = await getRequestContext(request);
  try {
    if (!options.allowAnonymous && !actor) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
    const body = await parseJsonBody(request);
    const pathname = new URL(request.url).pathname;

    let extraHeaders: Record<string, string> | undefined;
    const outcome = await repos.idempotency.executeIdempotent({
      rawKey,
      method: request.method,
      path: pathname,
      payload: body,
      handler: async () => {
        const res = await options.handler({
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

    const responseHeaders: Record<string, string> = {
      'X-Request-Id': requestId,
      ...(extraHeaders ?? {})
    };
    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: responseHeaders
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
