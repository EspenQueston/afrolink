import { NextResponse } from 'next/server';
import { analyticsEventInputSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';
import {
  consumePersistentRateLimit,
  extractTrustedClientIp,
  hashClientIdentifier,
  recordDailyLtrEventIfNew
} from '@/lib/security-rate-limit';

const RANKING_DEDUP_EVENTS = new Set([
  'listing_viewed',
  'contact_action_clicked',
  'favorite_added',
  'external_map_clicked'
]);

export async function POST(request: Request) {
  const ipHash = hashClientIdentifier(extractTrustedClientIp(request));
  const rl = consumePersistentRateLimit('analytics-events', ipHash, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: 'RATE_LIMITED', message: 'Too many analytics events.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return handleIdempotentMutation<Record<string, unknown>>(request, {
    allowAnonymous: true,
    handler: async ({ body, repos, actor }) => {
      const parsed = analyticsEventInputSchema.parse(body);

      // Block synthetic review-eligibility forgery from client code
      const props = parsed.properties ?? {};
      if (props.channel === 'web_review_check_in' || props.eventSource === 'web_review_check_in') {
        return {
          status: 403,
          body: {
            code: 'FORBIDDEN_SYNTHETIC_INTERACTION',
            message: 'Review eligibility requires a genuine server-tracked interaction.'
          }
        };
      }

      // Persistent daily deduplication per actor/IP + listing + event for LTR / oCPC integrity
      if (parsed.listingId && RANKING_DEDUP_EVENTS.has(parsed.name)) {
        const subject = actor?.userId ? `u:${actor.userId}` : `ip:${ipHash}`;
        const isFirstToday = recordDailyLtrEventIfNew(subject, parsed.listingId, parsed.name);
        if (!isFirstToday) {
          return {
            status: 200,
            body: {
              accepted: true,
              deduplicated: true
            }
          };
        }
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
