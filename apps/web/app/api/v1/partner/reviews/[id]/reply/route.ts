import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

const replySchema = z
  .object({
    reply: z.string().trim().min(3).max(1000)
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = replySchema.parse(raw);
    const result = await repos.partners.replyToReview(id, parsed.reply);
    return NextResponse.json(result, {
      status: 200,
      headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
