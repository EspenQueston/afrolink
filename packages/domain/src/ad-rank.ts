/**
 * AfroLink AdRank B2B — Sponsored Partner Ranking Engine
 *
 * Combines the 5 core ad-ranking pillars used by Taobao, Pinduoduo, Meta, Snapchat & YouTube,
 * tailored to AfroLink's Guangdong B2B trust rules:
 *   1. Bayesian-smoothed pCTR -> eCPM = bidCpcUsd * pCTR * 1000
 *   2. Contextual B2B Relevance (city, category, language, keyword)
 *   3. Quality Factor (rating & partner trust baseline — strictly separate from KYB verification)
 *   4. Budget Pacing (prevents early budget exhaustion across [startsAt, endsAt])
 *   5. Frequency Capping (max impressions per viewer in 24h) + GSP Second-Price Clearing CPC
 */

export type AdSlotKey = 'search_top_card' | 'city_banner' | 'guide_sponsor';

export interface AdCampaignCandidate {
  id: string;
  organizationId: string;
  organizationName: string;
  listingId: string;
  listingSlug: string;
  name: string;
  status: 'pending' | 'draft' | 'active' | 'paused' | 'ended' | 'rejected';
  slotKey: AdSlotKey;
  /** Target city code (null = all 6 Guangdong cities). */
  targetCityCode: string | null;
  /** Target category key (null = all categories). */
  targetCategoryKey: string | null;
  /** Optional target keywords/country tags (e.g. ['congo', 'air', 'electronics']). */
  targetKeywords?: string[];
  /** Partner trust status — unclaimed/suspended partners are ineligible. */
  partnerTrustStatus: string;
  partnerSuspended?: boolean;
  /** Partner average review score (0..5, null if unrated). */
  averageScore?: number | null;
  /** Max CPC bid in USD (default $0.35). */
  bidCpcUsd: number;
  budgetUsd: number;
  spentUsd: number;
  impressionsCount: number;
  clicksCount: number;
  /** Real post-click conversions (encrypted chats started + B2B leads received) for oCPC lift. */
  conversionsCount?: number;
  maxImpressions: number | null;
  /** Max times a single viewer can see this campaign in 24h (default 3). */
  dailyFrequencyCap: number;
  startsAt: string;
  endsAt: string;
}

export interface AdAuctionContext {
  slotKey: AdSlotKey;
  cityCode?: string | null;
  categoryKey?: string | null;
  queryText?: string | null;
  /** Number of impressions this viewer has already seen per campaignId in the last 24h. */
  viewerImpressions24h?: Record<string, number>;
  /** Max sponsored cards to return (hard-capped at 2 to preserve organic B2B discovery). */
  maxSlots?: number;
  nowMs?: number;
}

export interface RankedAdResult {
  campaignId: string;
  organizationId: string;
  organizationName: string;
  listingId: string;
  listingSlug: string;
  campaignName: string;
  slotKey: AdSlotKey;
  adRankScore: number;
  eCpmUsd: number;
  pCtr: number;
  pCvr: number;
  relevanceScore: number;
  qualityFactor: number;
  pacingFactor: number;
  clearingCpcUsd: number;
  isColdStartBoosted: boolean;
  /** Always true — sponsored items must display a distinct "Sponsorisé" badge. */
  isSponsored: true;
}

const PRIOR_CTR = 0.035; // 3.5% B2B directory cold-start prior
const PRIOR_IMPRESSIONS = 60;
const PRIOR_CVR = 0.12; // 12% baseline click->chat/lead conversion prior
const PRIOR_CLICKS_FOR_CVR = 20;
const COLD_START_IMPRESSIONS_THRESHOLD = 50;
const COLD_START_EXPLORATION_FACTOR = 1.12;
const MIN_CLEARING_CPC_USD = 0.05;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeBayesianCtr(impressions: number, clicks: number): number {
  const safeImp = Math.max(0, impressions);
  const safeClicks = Math.max(0, Math.min(clicks, safeImp));
  return (safeClicks + PRIOR_IMPRESSIONS * PRIOR_CTR) / (safeImp + PRIOR_IMPRESSIONS);
}

/**
 * Bayesian-smoothed post-click conversion rate (chat started or B2B quote submitted).
 * Powers Taobao/Alimama-style oCPC so high-converting partners outrank click-only bounce ads.
 */
export function computeBayesianCvr(clicks: number, conversions: number): number {
  const safeClicks = Math.max(0, clicks);
  const safeConv = Math.max(0, Math.min(conversions, safeClicks));
  return (safeConv + PRIOR_CLICKS_FOR_CVR * PRIOR_CVR) / (safeClicks + PRIOR_CLICKS_FOR_CVR);
}

export function computeBudgetPacingFactor(
  startsAtIso: string,
  endsAtIso: string,
  budgetUsd: number,
  spentUsd: number,
  nowMs: number
): number {
  if (budgetUsd <= 0) return 0;
  const startMs = Date.parse(startsAtIso);
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 1;
  }
  const elapsedFraction = clamp((nowMs - startMs) / (endMs - startMs), 0.02, 1);
  const spentFraction = clamp(spentUsd / budgetUsd, 0, 1);

  if (spentFraction > elapsedFraction) {
    // Overspending relative to schedule: smoothly throttle delivery
    return clamp(1 - 1.2 * (spentFraction - elapsedFraction), 0.2, 1);
  }
  // Under-delivering: gently boost to stay on pace
  return clamp(1 + 0.4 * (elapsedFraction - spentFraction), 1, 1.25);
}

export function computeAdRelevance(
  candidate: AdCampaignCandidate,
  ctx: AdAuctionContext
): number {
  let score = 0;

  // 1. City match (40%)
  if (!ctx.cityCode || !candidate.targetCityCode) {
    score += 0.34;
  } else if (candidate.targetCityCode.toLowerCase() === ctx.cityCode.toLowerCase()) {
    score += 0.4;
  } else {
    score += 0.08;
  }

  // 2. Category match (40%)
  if (!ctx.categoryKey || !candidate.targetCategoryKey) {
    score += 0.34;
  } else if (candidate.targetCategoryKey.toLowerCase() === ctx.categoryKey.toLowerCase()) {
    score += 0.4;
  } else {
    score += 0.07;
  }

  // 3. Query keyword relevance (20%)
  const q = ctx.queryText?.trim().toLowerCase() ?? '';
  if (!q) {
    score += 0.16;
  } else {
    const haystack = [
      candidate.name,
      candidate.organizationName,
      candidate.listingSlug,
      ...(candidate.targetKeywords ?? [])
    ]
      .join(' ')
      .toLowerCase();
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const hits = tokens.filter((t) => haystack.includes(t)).length;
    score += tokens.length > 0 ? 0.06 + 0.14 * (hits / tokens.length) : 0.16;
  }

  return clamp(Number(score.toFixed(4)), 0.2, 1);
}

export function computeAdQualityFactor(candidate: AdCampaignCandidate): number {
  const rating =
    typeof candidate.averageScore === 'number' && Number.isFinite(candidate.averageScore)
      ? clamp(candidate.averageScore, 1, 5)
      : 4.2;
  // Normalize rating [1..5] into [0.70..1.20]
  const ratingFactor = 0.7 + ((rating - 1) / 4) * 0.5;
  return clamp(Number(ratingFactor.toFixed(4)), 0.65, 1.25);
}

/**
 * Runs the AdRank B2B auction and returns up to `maxSlots` (capped at 2) winners,
 * with distinct organizations and GSP second-price clearing CPCs.
 */
export function rankSponsoredCampaigns(
  candidates: readonly AdCampaignCandidate[],
  ctx: AdAuctionContext
): RankedAdResult[] {
  const nowMs = ctx.nowMs ?? Date.now();
  const maxSlots = clamp(ctx.maxSlots ?? 2, 1, 2);
  const viewerCounts = ctx.viewerImpressions24h ?? {};

  const scored = candidates
    .filter((c) => {
      if (c.status !== 'active') return false;
      if (c.slotKey !== ctx.slotKey) return false;
      if (c.partnerSuspended || c.partnerTrustStatus === 'unclaimed') return false;
      if (c.budgetUsd <= 0 || c.spentUsd >= c.budgetUsd) return false;
      if (c.bidCpcUsd <= 0) return false;
      if (c.maxImpressions !== null && c.impressionsCount >= c.maxImpressions) return false;

      const startMs = Date.parse(c.startsAt);
      const endMs = Date.parse(c.endsAt);
      if (Number.isFinite(startMs) && nowMs < startMs) return false;
      if (Number.isFinite(endMs) && nowMs > endMs) return false;

      // Frequency cap per viewer (24h window)
      const cap = Math.max(1, c.dailyFrequencyCap || 3);
      if ((viewerCounts[c.id] ?? 0) >= cap) return false;

      return true;
    })
    .map((c) => {
      const pCtr = computeBayesianCtr(c.impressionsCount, c.clicksCount);
      const pCvr = computeBayesianCvr(c.clicksCount, c.conversionsCount ?? 0);
      const oCpcMultiplier = 1 + 2.5 * pCvr;
      const isColdStartBoosted = c.impressionsCount < COLD_START_IMPRESSIONS_THRESHOLD;
      const explorationFactor = isColdStartBoosted ? COLD_START_EXPLORATION_FACTOR : 1;
      const eCpmUsd = Number((c.bidCpcUsd * pCtr * oCpcMultiplier * 1000).toFixed(4));
      const relevanceScore = computeAdRelevance(c, ctx);
      const qualityFactor = computeAdQualityFactor(c);
      const pacingFactor = computeBudgetPacingFactor(
        c.startsAt,
        c.endsAt,
        c.budgetUsd,
        c.spentUsd,
        nowMs
      );
      const nonBidMultiplier =
        pCtr * oCpcMultiplier * 1000 * relevanceScore * qualityFactor * pacingFactor * explorationFactor;
      const adRankScore = Number((c.bidCpcUsd * nonBidMultiplier).toFixed(4));

      return {
        candidate: c,
        adRankScore,
        eCpmUsd,
        pCtr: Number(pCtr.toFixed(4)),
        pCvr: Number(pCvr.toFixed(4)),
        relevanceScore,
        qualityFactor,
        pacingFactor,
        isColdStartBoosted,
        nonBidMultiplier
      };
    })
    .sort((a, b) => b.adRankScore - a.adRankScore);

  // Deduplicate by organizationId so one partner never takes both sponsored slots
  const winners: typeof scored = [];
  const seenOrgs = new Set<string>();
  for (const entry of scored) {
    if (seenOrgs.has(entry.candidate.organizationId)) continue;
    seenOrgs.add(entry.candidate.organizationId);
    winners.push(entry);
    if (winners.length >= maxSlots) break;
  }

  return winners.map((w, idx) => {
    const runnerUp = scored.find(
      (s) =>
        s.candidate.organizationId !== w.candidate.organizationId &&
        s.adRankScore <= w.adRankScore &&
        !winners.slice(0, idx + 1).some((prev) => prev.candidate.id === s.candidate.id)
    );
    const rawClearing =
      runnerUp && w.nonBidMultiplier > 0
        ? runnerUp.adRankScore / w.nonBidMultiplier + 0.01
        : Math.min(w.candidate.bidCpcUsd, Math.max(MIN_CLEARING_CPC_USD, w.candidate.bidCpcUsd * 0.7));
    const clearingCpcUsd = Number(
      clamp(rawClearing, MIN_CLEARING_CPC_USD, w.candidate.bidCpcUsd).toFixed(2)
    );

    return {
      campaignId: w.candidate.id,
      organizationId: w.candidate.organizationId,
      organizationName: w.candidate.organizationName,
      listingId: w.candidate.listingId,
      listingSlug: w.candidate.listingSlug,
      campaignName: w.candidate.name,
      slotKey: w.candidate.slotKey,
      adRankScore: w.adRankScore,
      eCpmUsd: w.eCpmUsd,
      pCtr: w.pCtr,
      pCvr: w.pCvr,
      relevanceScore: w.relevanceScore,
      qualityFactor: w.qualityFactor,
      pacingFactor: w.pacingFactor,
      clearingCpcUsd,
      isColdStartBoosted: w.isColdStartBoosted,
      isSponsored: true as const
    };
  });
}
