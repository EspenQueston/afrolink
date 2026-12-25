export type PartnerPlanTier = 'starter' | 'verified' | 'growth' | 'business';

export interface PartnerPlanSpec {
  code: PartnerPlanTier;
  rank: number;
  name: string;
  monthlyUsd: number;
  includedMonthlyCredits: number;
  featuresFr: readonly string[];
  featuresEn: readonly string[];
}

export const PARTNER_PLAN_CATALOG: readonly PartnerPlanSpec[] = [
  {
    code: 'starter',
    rank: 0,
    name: 'Starter',
    monthlyUsd: 0,
    includedMonthlyCredits: 0,
    featuresFr: [
      'Fiche entreprise revendiquée',
      'Messagerie directe avec les clients',
      'Réception des requêtes (rechargement Top-Up à la carte)'
    ],
    featuresEn: [
      'Claimed business listing',
      'Direct messaging with buyers',
      'Receive B2B requests (Top-Up credits on demand)'
    ]
  },
  {
    code: 'verified',
    rank: 1,
    name: 'Verified',
    monthlyUsd: 79,
    includedMonthlyCredits: 15,
    featuresFr: [
      '15 crédits inclus / mois (15 demandes acceptées)',
      'Traitement KYB prioritaire & badge Vérifié',
      'Accès complet aux demandes B2B qualifiées'
    ],
    featuresEn: [
      '15 credits / month (15 accepted requests)',
      'Priority KYB verification & Verified badge',
      'Full access to qualified B2B requests'
    ]
  },
  {
    code: 'growth',
    rank: 2,
    name: 'Growth',
    monthlyUsd: 199,
    includedMonthlyCredits: 45,
    featuresFr: [
      '45 crédits inclus / mois (45 demandes acceptées)',
      '1 placement sponsorisé mensuel inclus',
      'Statistiques avancées & priorité corridor'
    ],
    featuresEn: [
      '45 credits / month (45 accepted requests)',
      '1 monthly sponsored placement included',
      'Advanced analytics & corridor priority'
    ]
  },
  {
    code: 'business',
    rank: 3,
    name: 'Business',
    monthlyUsd: 399,
    includedMonthlyCredits: 120,
    featuresFr: [
      '120 crédits inclus / mois (120 demandes acceptées)',
      'Multi-fiches sur les 6 villes du Guangdong',
      'Account manager dédié & visibilité maximale'
    ],
    featuresEn: [
      '120 credits / month (120 accepted requests)',
      'Multi-listing across all 6 Guangdong cities',
      'Dedicated account manager & maximum visibility'
    ]
  }
] as const;

export type CreditTopUpPackCode = 'topup_3' | 'topup_5' | 'topup_10' | 'topup_15';

export interface CreditTopUpPackSpec {
  code: CreditTopUpPackCode;
  credits: 3 | 5 | 10 | 15;
  labelFr: string;
  labelEn: string;
  /** Provisional price (USD) — configurable centrally later */
  priceUsd: number;
  popular?: boolean;
}

export const CREDIT_UNIT_PRICE_USD = 1 as const;

export const CREDIT_TOPUP_PACKS: readonly CreditTopUpPackSpec[] = [
  { code: 'topup_3', credits: 3, labelFr: '3 crédits', labelEn: '3 credits', priceUsd: 3 },
  { code: 'topup_5', credits: 5, labelFr: '5 crédits', labelEn: '5 credits', priceUsd: 5, popular: true },
  { code: 'topup_10', credits: 10, labelFr: '10 crédits', labelEn: '10 credits', priceUsd: 10 },
  { code: 'topup_15', credits: 15, labelFr: '15 crédits', labelEn: '15 credits', priceUsd: 15 }
] as const;

export function findPartnerPlan(code: string | null | undefined): PartnerPlanSpec {
  return PARTNER_PLAN_CATALOG.find((p) => p.code === code) ?? PARTNER_PLAN_CATALOG[0]!;
}

export function findTopUpPack(code: string | null | undefined): CreditTopUpPackSpec | undefined {
  return CREDIT_TOPUP_PACKS.find((p) => p.code === code);
}
