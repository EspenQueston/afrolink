import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

function timingSafeMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * POST /api/v1/internal/maintenance/run
 * Executes scheduled AfroLink lifecycle jobs:
 * - Expires overdue unanswered partner lead offers and transitions exhausted requests
 * - Marks listings with elapsed KYB verification_expires_at as expired
 * Authorized via X-Afrolink-Cron-Secret OR authenticated staff admin (aal2).
 */
export async function POST(request: Request) {
  const { actor, repos, requestId } = await getRequestContext(request);
  try {
    const cronSecret = (
      process.env.AFROLINK_CRON_SECRET ??
      process.env.WEBHOOK_SIGNING_SECRET ??
      ''
    ).trim();
    const providedSecret = (request.headers.get('x-afrolink-cron-secret') ?? '').trim();
    const hasValidCronSecret =
      cronSecret.length >= 16 &&
      providedSecret.length > 0 &&
      timingSafeMatches(providedSecret, cronSecret);

    const isAdminAal2 =
      Boolean(actor) &&
      actor!.aal === 'aal2' &&
      !actor!.isBlocked &&
      actor!.staffRoles.includes('admin');

    if (!hasValidCronSecret && !isAdminAal2) {
      return NextResponse.json(
        { code: 'FORBIDDEN', message: 'Cron secret or admin aal2 session required.' },
        { status: 403, headers: { 'X-Request-Id': requestId } }
      );
    }

    let nowIso: string | undefined;
    try {
      const body = (await request.json()) as { nowIso?: string } | null;
      if (body && typeof body.nowIso === 'string') {
        nowIso = body.nowIso;
      }
    } catch {
      // Empty body is fine
    }

    const summary = await repos.maintenance.runScheduledJobs(nowIso);
    return NextResponse.json(summary, {
      status: 200,
      headers: { 'X-Request-Id': requestId }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
