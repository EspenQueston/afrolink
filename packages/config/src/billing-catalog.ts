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
      '1 fiche vérifiable (horaires, GPS, QR)',
      'Messagerie chiffrée & réception leads B2B',
      '0 crédit inclus (Top-Up $1/crédit)',
      'Campagnes sponsorisées payantes disponibles'
    ],
    featuresEn: [
      '1 claimed listing (hours, GPS, QR)',
      'Encrypted chat & B2B leads inbox',
      '0 credits included (Top-Up $1/credit)',
      'Paid sponsored campaigns available'
    ]
  },
  {
    code: 'verified',
    rank: 1,
    name: 'Verified',
    monthlyUsd: 9.99,
    includedMonthlyCredits: 10,
    featuresFr: [
      '10 crédits / mois (10 leads acceptés)',
      '⚡ File KYB prioritaire (Rang 1)',
      'Priorité Matching B2B (+6 pts)',
      '1 fiche · Campagnes payantes dès $25'
    ],
    featuresEn: [
      '10 credits / month (10 accepted leads)',
      '⚡ Priority KYB queue (Rank 1)',
      'B2B Matching priority (+6 pts)',
      '1 listing · Paid ad campaigns from $25'
    ]
  },
  {
    code: 'growth',
    rank: 2,
    name: 'Growth',
    monthlyUsd: 19.99,
    includedMonthlyCredits: 25,
    featuresFr: [
      '25 crédits / mois (25 leads acceptés)',
      '1 placement sponsorisé inclus ($25 val.)',
      'Jusqu’à 3 fiches · Matching B2B (+12 pts)',
      '⚡ File KYB prioritaire (Rang 2)'
    ],
    featuresEn: [
      '25 credits / month (25 accepted leads)',
      '1 monthly sponsored slot included ($25 val.)',
      'Up to 3 listings · B2B Matching (+12 pts)',
      '⚡ Priority KYB queue (Rank 2)'
    ]
  },
  {
    code: 'business',
    rank: 3,
    name: 'Business',
    monthlyUsd: 199,
    includedMonthlyCredits: 120,
    featuresFr: [
      '120 crédits / mois (120 leads acceptés)',
      '2 placements sponsorisés inclus ($120 val.)',
      'Fiches illimitées · Matching B2B (+18 pts)',
      '⚡ File KYB prioritaire (Rang 3) & Account Manager'
    ],
    featuresEn: [
      '120 credits / month (120 accepted leads)',
      '2 monthly sponsored slots included ($120 val.)',
      'Unlimited listings · B2B Matching (+18 pts)',
      '⚡ Priority KYB (Rank 3) & Account Manager'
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
