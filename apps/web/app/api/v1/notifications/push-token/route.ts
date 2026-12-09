import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const pushTokenBodySchema = z
  .object({
    token: z.string().trim().min(10).max(255),
    platform: z.enum(['android', 'ios', 'web']).default('android')
  })
  .strict();

export async function POST(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const raw = await request.json();
    const parsed = pushTokenBodySchema.parse(raw);
    const res = await repos.notifications.registerPushToken(parsed.token, parsed.platform);
    return NextResponse.json(res, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
