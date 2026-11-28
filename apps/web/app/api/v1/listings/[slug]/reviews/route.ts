import { NextResponse } from 'next/server';
import { createVerifiedReviewSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { slug } = await context.params;
    const data = await repos.trust.listListingReviews(slug);
    return NextResponse.json(data, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = createVerifiedReviewSchema.parse(body);
      const review = await repos.trust.submitReview(slug, parsed);
      return { status: 201, body: { item: review, review } };
    }
  });
}
