import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getRequestContext } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

const webPushSchema = z
  .object({
    endpoint: z.string().trim().min(4).max(1000),
    p256dh: z.string().trim().max(300).optional(),
    auth: z.string().trim().max(300).optional(),
    locale: z.string().trim().max(10).optional()
  })
  .strict();

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }
  const parsed = webPushSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'VALIDATION_ERROR' }, { status: 400 });
  }

  let actor = null;
  try {
    const ctx = await getRequestContext(request);
    actor = ctx.actor;
  } catch {
    // Guest browser subscription is allowed
  }

  const repos = createDataAccess({ actor, mode: resolveExecutionMode() });
  const result = await repos.announcements.registerWebPush(parsed.data);
  return NextResponse.json(
    { ok: true, ...result },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
