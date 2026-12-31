export type PartnerPlanTier = 'starter' | 'verified' | 'growth' | 'business';

export interface PlanEntitlements {
  tier: PartnerPlanTier;
  monthlyUsd: number;
  includedMonthlyCredits: number;
  /** Max listings an organization can own/claim under this plan (999 = unlimited). */
  maxListings: number;
  /** Included monthly sponsored campaign placements unlocked automatically on activation. */
  includedMonthlySponsoredSlots: number;
  /** Additive priority boost (0-18 pts) in B2B auto-matching cascade. */
  matchingPriorityBoost: number;
  /** Sorting rank in the Admin KYB review queue (0 = standard, 1..3 = priority paid tiers). */
  kybPriorityRank: number;
  priorityKybQueue: boolean;
}

export const PLAN_ENTITLEMENTS: Readonly<Record<PartnerPlanTier, PlanEntitlements>> = {
  starter: {
    tier: 'starter',
    monthlyUsd: 0,
    includedMonthlyCredits: 0,
    maxListings: 1,
    includedMonthlySponsoredSlots: 0,
    matchingPriorityBoost: 0,
    kybPriorityRank: 0,
    priorityKybQueue: false
  },
  verified: {
    tier: 'verified',
    monthlyUsd: 79,
    includedMonthlyCredits: 15,
    maxListings: 1,
    includedMonthlySponsoredSlots: 0,
    matchingPriorityBoost: 6,
    kybPriorityRank: 1,
    priorityKybQueue: true
  },
  growth: {
    tier: 'growth',
    monthlyUsd: 199,
    includedMonthlyCredits: 45,
    maxListings: 3,
    includedMonthlySponsoredSlots: 1,
    matchingPriorityBoost: 12,
    kybPriorityRank: 2,
    priorityKybQueue: true
  },
  business: {
    tier: 'business',
    monthlyUsd: 399,
    includedMonthlyCredits: 120,
    maxListings: 999,
    includedMonthlySponsoredSlots: 2,
    matchingPriorityBoost: 18,
    kybPriorityRank: 3,
    priorityKybQueue: true
  }
} as const;

export function getPlanEntitlements(tier?: string | null): PlanEntitlements {
  if (tier === 'verified' || tier === 'growth' || tier === 'business' || tier === 'starter') {
    return PLAN_ENTITLEMENTS[tier];
  }
  return PLAN_ENTITLEMENTS.starter;
}
