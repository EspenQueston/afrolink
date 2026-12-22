import { NextResponse } from 'next/server';
import { getMemoryStore, syncMemoryStoreFromDisk, persistMemoryStoreToDisk } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';

const trackSchema = z.object({
  event: z.enum(['impression', 'click']),
  clearingCpcUsd: z.number().min(0.01).max(20).optional()
});

/**
 * POST /api/v1/campaigns/[id]/track
 * Records sponsored ad click telemetry & deducts GSP second-price CPC from campaign budget.
 * Auto-pauses campaign when budget is exhausted.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { requestId } = await getRequestContext(request);
  try {
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = trackSchema.parse(await parseJsonBody(request));
    const campaign = store.sponsoredCampaigns.get(id);
    if (!campaign) {
      return NextResponse.json({ tracked: false }, { status: 404, headers: { 'X-Request-Id': requestId } });
    }

    if (parsed.event === 'click') {
      campaign.clicksCount += 1;
      const charge = Math.min(
        campaign.bidCpcUsd,
        Math.max(0.05, parsed.clearingCpcUsd ?? campaign.bidCpcUsd * 0.75)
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
    } else {
      campaign.impressionsCount += 1;
    }

    persistMemoryStoreToDisk();
    return NextResponse.json(
      {
        tracked: true,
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
