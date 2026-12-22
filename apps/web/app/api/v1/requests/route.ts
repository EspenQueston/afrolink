import { NextResponse } from 'next/server';
import { createQualifiedRequestSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';
import { notifyAdminCriticalEvent } from '@/lib/booking-email';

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
      void notifyAdminCriticalEvent({
        category: 'Nouveau Devis B2B',
        title: `${parsed.requestType} · ${parsed.city}`,
        details: [
          `Besoin : ${parsed.summaryNeed.slice(0, 180)}`,
          `Canal préféré : ${parsed.preferredChannel}`
        ],
        adminPath: '/requests',
        idempotencyKey: `adm-req-${idempotencyKey}`
      });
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
