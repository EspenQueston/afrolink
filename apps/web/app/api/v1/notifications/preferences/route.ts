import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const notifPrefsSchema = z
  .object({
    transactionalEnabled: z.boolean().optional(),
    promotionalEnabled: z.boolean().optional()
  })
  .strict();

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const prefs = await repos.notifications.getPreferences();
    return NextResponse.json(prefs, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function PATCH(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const raw = await request.json();
    const parsed = notifPrefsSchema.parse(raw);
    const prefs = await repos.notifications.updatePreferences(parsed);
    return NextResponse.json(prefs, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
