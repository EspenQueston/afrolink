import { describe, expect, it } from 'vitest';
import {
  applyMmrDiversityRerank,
  computeBuyerCorridorAffinityBoost,
  computeEngagementQualityScore,
  computeListingCompletenessScore,
  computeTimeDecayedWeight
} from './search-ranking';

describe('search-ranking Sprint 2 (Completeness + Corridor Affinity + MMR Diversity)', () => {
  it('computes 0..100 listing completeness accurately', () => {
    const full = computeListingCompletenessScore({
      photoCount: 4,
      hasStructuredProfile: true,
      hasDirectContactOrQr: true,
      hasOpeningHours: true,
      isClaimedOrVerified: true
    });
    const minimal = computeListingCompletenessScore({
      photoCount: 0,
      hasStructuredProfile: false,
      hasDirectContactOrQr: false,
      hasOpeningHours: false,
      isClaimedOrVerified: false
    });
    expect(full).toBe(100);
    expect(minimal).toBe(0);
  });

  it('awards +18 corridor affinity boost when buyer country matches served corridors', () => {
    expect(computeBuyerCorridorAffinityBoost('CI', ['SN', 'CI', 'CM'])).toBe(18);
    expect(computeBuyerCorridorAffinityBoost('cd', ['CD'])).toBe(18);
    expect(computeBuyerCorridorAffinityBoost('KE', ['SN', 'CI'])).toBe(0);
    expect(computeBuyerCorridorAffinityBoost(null, ['SN'])).toBe(0);
  });

  it('applies MMR diversity so near-identical cards do not monopolize top slots', () => {
    const ordered = applyMmrDiversityRerank(
      [
        { item: 'A1', relevanceScore: 100, cityCode: 'guangzhou', districtSlug: 'yuexiu', categoryKey: 'freight' },
        { item: 'A2', relevanceScore: 98, cityCode: 'guangzhou', districtSlug: 'yuexiu', categoryKey: 'freight' },
        { item: 'A3', relevanceScore: 97, cityCode: 'guangzhou', districtSlug: 'yuexiu', categoryKey: 'freight' },
        { item: 'B1', relevanceScore: 95, cityCode: 'foshan', districtSlug: 'shunde', categoryKey: 'sourcing' }
      ],
      { windowSize: 4, lambda: 0.85 }
    );
    expect(ordered[0]).toBe('A1');
    // B1 (different city/district/category) jumps ahead of A2/A3 duplicate cluster
    expect(ordered[1]).toBe('B1');
  });

  it('computes 14-day time-decayed Engagement Quality Score (LTR)', () => {
    expect(computeTimeDecayedWeight(0)).toBe(1);
    expect(computeTimeDecayedWeight(14)).toBeCloseTo(0.5, 4);
    expect(computeTimeDecayedWeight(28)).toBeCloseTo(0.25, 4);

    const active = computeEngagementQualityScore({
      decayedChats: 6,
      decayedFavorites: 10,
      decayedItineraryAdds: 5
    });
    const cold = computeEngagementQualityScore({
      decayedChats: 0,
      decayedFavorites: 0,
      decayedItineraryAdds: 0
    });
    expect(cold).toBe(0);
    expect(active).toBeGreaterThan(15);
    expect(active).toBeLessThanOrEqual(25);
  });
});
