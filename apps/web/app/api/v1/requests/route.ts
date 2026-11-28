import { NextResponse } from 'next/server';
import { createQualifiedRequestSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const items = await repos.requests.listMyRequests();
    return NextResponse.json(
      { items, requests: items },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, idempotencyKey, repos }) => {
      const parsed = createQualifiedRequestSchema.parse(body);
      const created = await repos.requests.createDraft(parsed);
      return {
        status: 201,
        body: {
          ...created,
          idempotencyKey,
          item: created,
          request: created
        }
      };
    }
  });
}
