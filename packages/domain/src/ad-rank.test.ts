import { describe, expect, it } from 'vitest';
import {
  computeBayesianCtr,
  computeBudgetPacingFactor,
  rankSponsoredCampaigns,
  type AdCampaignCandidate
} from './ad-rank';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const START = '2026-12-12T12:00:00Z'; // 10 days ago
const END = '2027-01-01T12:00:00Z'; // 10 days remaining (50% elapsed)

function makeCandidate(overrides: Partial<AdCampaignCandidate> = {}): AdCampaignCandidate {
  return {
    id: 'cmp-1',
    organizationId: 'org-1',
    organizationName: 'Sahel Pearl Cargo',
    listingId: 'lst-1',
    listingSlug: 'sahel-pearl-cargo',
    name: 'Fret Guangzhou Top',
    status: 'active',
    slotKey: 'search_top_card',
    targetCityCode: 'guangzhou',
    targetCategoryKey: 'freight',
    partnerTrustStatus: 'verified',
    averageScore: 4.8,
    bidCpcUsd: 0.4,
    budgetUsd: 300,
    spentUsd: 120,
    impressionsCount: 400,
    clicksCount: 28,
    maxImpressions: 5000,
    dailyFrequencyCap: 3,
    startsAt: START,
    endsAt: END,
    ...overrides
  };
}

describe('AdRank B2B Engine', () => {
  it('computes Bayesian-smoothed pCTR smoothly for cold-start vs high-CTR campaigns', () => {
    const cold = computeBayesianCtr(0, 0);
    const strong = computeBayesianCtr(500, 45);
    const weak = computeBayesianCtr(500, 2);
    expect(cold).toBeCloseTo(0.035, 3);
    expect(strong).toBeGreaterThan(cold);
    expect(weak).toBeLessThan(cold);
  });

  it('throttles overspending campaigns and gently boosts under-delivering campaigns via pacing', () => {
    const overspending = computeBudgetPacingFactor(START, END, 300, 280, NOW); // 93% spent at 50% time
    const underdelivering = computeBudgetPacingFactor(START, END, 300, 30, NOW); // 10% spent at 50% time
    expect(overspending).toBeLessThan(0.6);
    expect(underdelivering).toBeGreaterThan(1.1);
  });

  it('ranks higher relevance & quality above raw bid, applies GSP second-price CPC, and caps at 2 distinct orgs', () => {
    const relevant = makeCandidate({
      id: 'cmp-relevant',
      organizationId: 'org-a',
      bidCpcUsd: 0.35,
      targetCityCode: 'guangzhou',
      targetCategoryKey: 'freight',
      averageScore: 4.9,
      impressionsCount: 300,
      clicksCount: 24
    });
    const irrelevantHighBid = makeCandidate({
      id: 'cmp-irrelevant',
      organizationId: 'org-b',
      bidCpcUsd: 0.6,
      targetCityCode: 'foshan',
      targetCategoryKey: 'hotels',
      averageScore: 3.1,
      impressionsCount: 300,
      clicksCount: 3
    });
    const sameOrgDuplicate = makeCandidate({
      id: 'cmp-same-org',
      organizationId: 'org-a',
      bidCpcUsd: 0.25
    });

    const ranked = rankSponsoredCampaigns([irrelevantHighBid, relevant, sameOrgDuplicate], {
      slotKey: 'search_top_card',
      cityCode: 'guangzhou',
      categoryKey: 'freight',
      nowMs: NOW
    });

    expect(ranked).toHaveLength(2);
    expect(ranked[0]?.campaignId).toBe('cmp-relevant');
    expect(ranked[1]?.campaignId).toBe('cmp-irrelevant');
    expect(ranked[0]!.clearingCpcUsd).toBeLessThanOrEqual(relevant.bidCpcUsd);
    expect(ranked[0]!.isSponsored).toBe(true);
  });

  it('enforces frequency capping, unclaimed trust exclusion, and exhausted budget exclusion', () => {
    const capped = makeCandidate({ id: 'cmp-capped', dailyFrequencyCap: 3 });
    const unclaimed = makeCandidate({ id: 'cmp-unclaimed', organizationId: 'org-u', partnerTrustStatus: 'unclaimed' });
    const exhausted = makeCandidate({ id: 'cmp-exhausted', organizationId: 'org-e', spentUsd: 300, budgetUsd: 300 });
    const eligible = makeCandidate({ id: 'cmp-ok', organizationId: 'org-ok' });

    const ranked = rankSponsoredCampaigns([capped, unclaimed, exhausted, eligible], {
      slotKey: 'search_top_card',
      cityCode: 'guangzhou',
      categoryKey: 'freight',
      viewerImpressions24h: { 'cmp-capped': 3 },
      nowMs: NOW
    });

    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.campaignId).toBe('cmp-ok');
  });

  it('rewards high chat/lead oCPC conversion rate and applies cold-start exploration boost', () => {
    const highConverting = makeCandidate({
      id: 'cmp-convert',
      organizationId: 'org-conv',
      bidCpcUsd: 0.4,
      impressionsCount: 400,
      clicksCount: 30,
      conversionsCount: 15
    });
    const bounceOnly = makeCandidate({
      id: 'cmp-bounce',
      organizationId: 'org-bounce',
      bidCpcUsd: 0.48,
      impressionsCount: 400,
      clicksCount: 30,
      conversionsCount: 0
    });
    const ranked = rankSponsoredCampaigns([bounceOnly, highConverting], {
      slotKey: 'search_top_card',
      cityCode: 'guangzhou',
      categoryKey: 'freight',
      nowMs: NOW
    });
    expect(ranked[0]?.campaignId).toBe('cmp-convert');
    expect(ranked[0]!.pCvr).toBeGreaterThan(ranked[1]!.pCvr);

    const coldStart = makeCandidate({
      id: 'cmp-new',
      organizationId: 'org-new',
      impressionsCount: 10,
      clicksCount: 0
    });
    const [res] = rankSponsoredCampaigns([coldStart], {
      slotKey: 'search_top_card',
      cityCode: 'guangzhou',
      categoryKey: 'freight',
      nowMs: NOW
    });
    expect(res?.isColdStartBoosted).toBe(true);
  });
});
