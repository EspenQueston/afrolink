import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { analyticsEventInputSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_MIN = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Daily deduplication set for ranking-sensitive implicit LTR / oCPC events.
 * Keyed by `UTC_DAY:ipOrActorHash:listingId:eventName` to block bot score inflation.
 */
const dailyEventDedup = new Map<string, number>();
const RANKING_DEDUP_EVENTS = new Set([
  'listing_viewed',
  'contact_action_clicked',
  'favorite_added',
  'external_map_clicked'
]);

function extractTrustedIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

function checkRateLimit(ipHash: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 5_000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const cur = rateBuckets.get(ipHash);
  if (!cur || cur.resetAt <= now) {
    rateBuckets.set(ipHash, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (cur.count >= RATE_MAX_PER_MIN) return false;
  cur.count += 1;
  return true;
}

export async function POST(request: Request) {
  const ipHash = hashKey(extractTrustedIp(request));
  if (!checkRateLimit(ipHash)) {
    return NextResponse.json(
      { code: 'RATE_LIMITED', message: 'Too many analytics events.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return handleIdempotentMutation<Record<string, unknown>>(request, {
    allowAnonymous: true,
    handler: async ({ body, repos, actor }) => {
      const parsed = analyticsEventInputSchema.parse(body);

      // Deduplicate ranking-sensitive events per actor/IP + listing + UTC day
      if (parsed.listingId && RANKING_DEDUP_EVENTS.has(parsed.name)) {
        const today = new Date().toISOString().slice(0, 10);
        const subject = actor?.userId ? `u:${actor.userId}` : `ip:${ipHash}`;
        const dedupKey = `${today}:${subject}:${parsed.listingId}:${parsed.name}`;
        const now = Date.now();
        if (dailyEventDedup.size > 20_000) {
          for (const [k, ts] of dailyEventDedup) {
            if (now - ts > 86_400_000) dailyEventDedup.delete(k);
          }
        }
        if (dailyEventDedup.has(dedupKey)) {
          return {
            status: 200,
            body: {
              accepted: true,
              deduplicated: true
            }
          };
        }
        dailyEventDedup.set(dedupKey, now);
      }

      const saved = await repos.analytics.recordEvent({
        name: parsed.name,
        listingId: parsed.listingId,
        properties: parsed.properties
      });
      return {
        status: 201,
        body: {
          accepted: true,
          id: saved.id,
          contactEventId: saved.contactEventId,
          event: saved
        }
      };
    }
  });
}
