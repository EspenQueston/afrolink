import { NextResponse } from 'next/server';
import { createVerifiedReviewSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';
import {
  consumePersistentRateLimit,
  extractTrustedClientIp,
  hashClientIdentifier
} from '@/lib/security-rate-limit';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { repos, requestId, actor } = await getRequestContext(request);
  try {
    const { slug } = await context.params;
    const data = await repos.trust.listListingReviews(slug);
    const eligibleInteraction = actor?.userId
      ? await repos.trust.findEligibleReviewInteraction(slug)
      : null;
    return NextResponse.json(
      { ...data, eligibleInteraction },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const ipHash = hashClientIdentifier(extractTrustedClientIp(request));
  const rl = consumePersistentRateLimit('review-submit', ipHash, 10, 3_600_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: 'RATE_LIMITED', message: 'Trop d’avis soumis. Réessayez plus tard.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { slug } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = createVerifiedReviewSchema.parse(body);
      const review = await repos.trust.submitReview(slug, parsed);
      return { status: 201, body: { item: review, review } };
    }
  });
}
