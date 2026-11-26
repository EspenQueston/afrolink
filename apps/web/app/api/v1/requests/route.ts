import { NextResponse } from 'next/server';
import { createStructuredLogger } from '@afrolink/observability';
import { createQualifiedRequestSchema } from '@afrolink/schemas';
import { generateTrackingReference, normalizeIdempotencyKey } from '@afrolink/utils';

const logger = createStructuredLogger({
  service: 'api',
  environment: process.env.AFROLINK_ENV ?? 'local',
  version: '0.1.0'
});

export async function POST(request: Request) {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();

  let idempotencyKey: string;
  try {
    idempotencyKey = normalizeIdempotencyKey(request.headers.get('Idempotency-Key'));
  } catch (err) {
    return NextResponse.json(
      { error: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY', message: (err as Error).message },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createQualifiedRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'VALIDATION_FAILED', issues: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const referenceCode = generateTrackingReference('AFL');
  logger.info('qualified_request.draft_created', {
    requestId,
    meta: {
      referenceCode,
      idempotencyKey,
      requestType: parsed.data.requestType,
      city: parsed.data.city
    }
  });

  return NextResponse.json(
    {
      id: globalThis.crypto.randomUUID(),
      referenceCode,
      status: 'draft',
      idempotencyKey
    },
    { status: 201 }
  );
}
