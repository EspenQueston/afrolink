import { z } from 'zod';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export const dynamic = 'force-dynamic';

const adminReplySchema = z
  .object({
    reviewId: z.string().min(1),
    reply: z.string().trim().min(3).max(1000)
  })
  .strict();

export async function POST(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const raw = await request.json();
    const parsed = adminReplySchema.parse(raw);
    const result = await repos.trust.adminReplyToReview(parsed.reviewId, parsed.reply);
    return adminJsonResponse(result, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
