import { NextResponse } from 'next/server';
import { getMemoryStore, syncMemoryStoreFromDisk, persistMemoryStoreToDisk } from '@afrolink/database';
import { rankSponsoredCampaigns, type AdCampaignCandidate, type AdSlotKey } from '@afrolink/domain';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { signAdTrackingToken } from '@/lib/ad-tracking-token';

const DAY_MS = 24 * 3600 * 1000;

/**
 * GET /api/v1/campaigns/sponsored
 * Runs AfroLink AdRank B2B (eCPM + Relevance + Quality + Budget Pacing + 24h Frequency Cap)
 * and returns up to 2 sponsored listings with their AdRank metadata.
 */
export async function GET(request: Request) {
  const { actor, repos, requestId } = await getRequestContext(request);
  try {
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale') ?? 'fr');
    const slotParam = url.searchParams.get('slot');
    const slotKey: AdSlotKey =
      slotParam === 'city_banner' || slotParam === 'guide_sponsor'
        ? slotParam
        : 'search_top_card';
    const cityCode = url.searchParams.get('city')?.trim() || null;
    const categoryKey = url.searchParams.get('category')?.trim() || null;
    const queryText = url.searchParams.get('q')?.trim() || null;
    const maxSlots = Math.min(2, Math.max(1, Number(url.searchParams.get('limit') ?? '2') || 2));

    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip')?.trim() ??
      'anon';
    const viewerKey = actor?.userId ?? `ip:${ip}`;
    const nowMs = Date.now();
    const cutoff = nowMs - DAY_MS;

    // Prune stale impression logs > 24h and count current viewer frequency per campaign
    store.adImpressionLog = store.adImpressionLog.filter((e) => e.at >= cutoff);
    const viewerImpressions24h: Record<string, number> = {};
    for (const log of store.adImpressionLog) {
      if (log.viewerKey === viewerKey) {
        viewerImpressions24h[log.campaignId] = (viewerImpressions24h[log.campaignId] ?? 0) + 1;
      }
    }

    // Build AdCampaignCandidates enriched with live partner trust & listing ratings
    const candidates: AdCampaignCandidate[] = [];
    for (const c of store.sponsoredCampaigns.values()) {
      const org = store.organizations.get(c.organizationId);
      const listing = store.listings.get(c.listingId);
      if (!listing || listing.status !== 'published') continue;
      const listingReviews = Array.from(store.reviews.values()).filter(
        (r) => r.listingId === listing.id && r.status === 'published' && typeof r.overallRating === 'number'
      );
      const averageScore =
        listingReviews.length > 0
          ? listingReviews.reduce((acc, r) => acc + (r.overallRating ?? 0), 0) / listingReviews.length
          : null;

      // Count real post-click conversions (encrypted chats + B2B leads) for oCPC lift
      let conversionsCount = 0;
      if (store.chatConversations) {
        for (const conv of store.chatConversations.values()) {
          if (conv.listingId === listing.id || conv.organizationId === c.organizationId) {
            conversionsCount += 1;
          }
        }
      }
      for (const a of store.requestAssignments.values()) {
        if (a.organizationId === c.organizationId) conversionsCount += 1;
      }

      candidates.push({
        id: c.id,
        organizationId: c.organizationId,
        organizationName: c.organizationName,
        listingId: c.listingId,
        listingSlug: listing.slug,
        name: c.name,
        status: c.status,
        slotKey: c.slotKey,
        targetCityCode: c.targetCityCode,
        targetCategoryKey: c.targetCategoryKey,
        partnerTrustStatus: org?.trustStatus ?? 'claimed',
        partnerSuspended: org?.status === 'suspended',
        averageScore,
        bidCpcUsd: c.bidCpcUsd,
        budgetUsd: c.budgetUsd,
        spentUsd: c.spentUsd,
        impressionsCount: c.impressionsCount,
        clicksCount: c.clicksCount,
        conversionsCount,
        maxImpressions: c.maxImpressions,
        dailyFrequencyCap: c.dailyFrequencyCap,
        startsAt: c.startsAt,
        endsAt: c.endsAt
      });
    }

    const winners = rankSponsoredCampaigns(candidates, {
      slotKey,
      cityCode,
      categoryKey,
      queryText,
      viewerImpressions24h,
      maxSlots,
      nowMs
    });

    // Hydrate winning listings & record impression telemetry
    const catalogRes = await repos.catalog.searchListings({ limit: 200 }, locale);
    const byId = new Map(catalogRes.items.map((l) => [l.id, l]));

    const items = [];
    for (const w of winners) {
      const listing = byId.get(w.listingId);
      if (!listing) continue;
      const stored = store.sponsoredCampaigns.get(w.campaignId);
      if (stored) {
        stored.impressionsCount += 1;
        store.adImpressionLog.push({ campaignId: stored.id, viewerKey, at: nowMs });
      }
      items.push({
        listing: { ...listing, isSponsoredPlacement: true },
        ad: {
          ...w,
          trackingToken: signAdTrackingToken(w.campaignId, w.clearingCpcUsd)
        }
      });
    }

    if (items.length > 0) {
      persistMemoryStoreToDisk();
    }

    return NextResponse.json(
      { items, total: items.length },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
