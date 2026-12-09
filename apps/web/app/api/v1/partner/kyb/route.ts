import { NextResponse } from 'next/server';
import { partnerKybSubmissionSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const orgId = url.searchParams.get('organizationId') ?? undefined;
    const metrics = await repos.partners.getMetrics(orgId);
    return NextResponse.json(
      {
        status: metrics.kybStatus,
        submittedAt: metrics.kybSubmittedAt,
        reviewNote: metrics.kybReviewNote
      },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = partnerKybSubmissionSchema.parse(body);
      const created = await repos.partners.submitKyb(parsed);
      return { status: 201, body: created };
    }
  });
}
