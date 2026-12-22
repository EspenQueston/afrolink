import { NextResponse } from 'next/server';
import { getMemoryStore, syncMemoryStoreFromDisk, persistMemoryStoreToDisk } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { verifyAdTrackingToken } from '@/lib/ad-tracking-token';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';

const trackSchema = z.object({
  event: z.enum(['impression', 'click']),
  trackingToken: z.string().trim().min(10).max(500).optional(),
  // Legacy field ignored for billing — server always computes or verifies clearing CPC
  clearingCpcUsd: z.number().min(0.01).max(20).optional()
});

const CLICK_DEDUPE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes per viewer/IP per campaign

function getClickDedupeMap(): Map<string, number> {
  const g = globalThis as unknown as Record<string, Map<string, number> | undefined>;
  if (!g.__afrolinkAdClickDedupeV1) g.__afrolinkAdClickDedupeV1 = new Map();
  return g.__afrolinkAdClickDedupeV1;
}

/**
 * POST /api/v1/campaigns/[id]/track
 * Hardened against click-fraud & client-controlled CPC:
 * - Never trusts client-supplied clearingCpcUsd; verifies server-signed HMAC trackingToken.
 * - Deduplicates billable clicks per viewer/IP per campaign over a 30-minute window.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { actor, requestId } = await getRequestContext(request);
  try {
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = trackSchema.parse(await parseJsonBody(request));
    const campaign = store.sponsoredCampaigns.get(id);
    if (!campaign) {
      return NextResponse.json({ tracked: false }, { status: 404, headers: { 'X-Request-Id': requestId } });
    }

    // Require a valid server-signed HMAC trackingToken on every billable click
    let verifiedCpc: number | null = null;
    if (parsed.event === 'click') {
      if (!parsed.trackingToken) {
        return NextResponse.json(
          { error: 'INVALID_TRACKING_TOKEN', tracked: false },
          { status: 403, headers: { 'X-Request-Id': requestId } }
        );
      }
      const verified = verifyAdTrackingToken(parsed.trackingToken, campaign.id);
      if (!verified) {
        return NextResponse.json(
          { error: 'INVALID_TRACKING_TOKEN', tracked: false },
          { status: 403, headers: { 'X-Request-Id': requestId } }
        );
      }
      verifiedCpc = verified.clearingCpcUsd;
    }

    let deduped = false;

    if (parsed.event === 'click') {
      const ip =
        request.headers.get('cf-connecting-ip') ??
        request.headers.get('x-real-ip') ??
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
        'anon';
      const viewerKey = `${actor?.userId ?? `ip:${ip}`}:${campaign.id}`;
      const nowMs = Date.now();
      const dedupeMap = getClickDedupeMap();

      // Prune expired entries occasionally
      if (dedupeMap.size > 2000) {
        for (const [k, ts] of dedupeMap.entries()) {
          if (nowMs - ts > CLICK_DEDUPE_WINDOW_MS) dedupeMap.delete(k);
        }
      }

      const lastClickAt = dedupeMap.get(viewerKey) ?? 0;
      if (nowMs - lastClickAt < CLICK_DEDUPE_WINDOW_MS) {
        deduped = true;
      } else {
        dedupeMap.set(viewerKey, nowMs);
        campaign.clicksCount += 1;
        const charge = Math.min(
          campaign.bidCpcUsd,
          Math.max(0.05, verifiedCpc ?? Number((campaign.bidCpcUsd * 0.75).toFixed(2)))
        );
        campaign.spentUsd = Number(Math.min(campaign.budgetUsd, campaign.spentUsd + charge).toFixed(2));
        if (campaign.spentUsd >= campaign.budgetUsd) {
          campaign.status = 'ended';
        }

        // Partner alert when campaign budget reaches >= 85% or 100% (deduped once per milestone)
        const spendRatio = campaign.budgetUsd > 0 ? campaign.spentUsd / campaign.budgetUsd : 0;
        if (spendRatio >= 0.85) {
          const milestone = campaign.status === 'ended' ? 'ended' : 'low_85';
          const partnerUserIds = new Set<string>();
          const candidateEmails = new Set<string>();
          for (const claim of store.claims.values()) {
            if (claim.organizationId === campaign.organizationId && claim.claimantUserId) {
              partnerUserIds.add(claim.claimantUserId);
            }
          }
          for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
            if (sub.organizationId === campaign.organizationId && sub.email) {
              candidateEmails.add(sub.email.trim().toLowerCase());
            }
          }
          if (candidateEmails.size > 0) {
            for (const prof of store.profiles.values()) {
              if (candidateEmails.has(prof.email.trim().toLowerCase())) {
                partnerUserIds.add(prof.id);
              }
            }
          }
          for (const partnerUserId of partnerUserIds) {
            const dup = store.notifications.some(
              (n) =>
                n.recipientUserId === partnerUserId &&
                n.notificationType === 'partner_campaign_budget_low' &&
                String(n.payload.campaignId ?? '') === campaign.id &&
                String(n.payload.status ?? '') === milestone
            );
            if (!dup) {
              store.notifications.unshift({
                id: globalThis.crypto.randomUUID(),
                recipientUserId: partnerUserId,
                notificationType: 'partner_campaign_budget_low',
                payload: {
                  campaignId: campaign.id,
                  campaignName: campaign.name,
                  spentUsd: campaign.spentUsd,
                  budgetUsd: campaign.budgetUsd,
                  status: milestone
                },
                readAt: null,
                createdAt: new Date().toISOString()
              });
            }
          }
        }
      }
    } else {
      campaign.impressionsCount += 1;
    }

    if (!deduped) {
      persistMemoryStoreToDisk();
    }

    return NextResponse.json(
      {
        tracked: !deduped,
        deduped,
        impressionsCount: campaign.impressionsCount,
        clicksCount: campaign.clicksCount,
        spentUsd: campaign.spentUsd,
        status: campaign.status
      },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
