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
