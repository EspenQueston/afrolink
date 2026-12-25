import type {
  FreightCityRate,
  FreightCorridor,
  FreightCurrency,
  FreightMode,
  FreightProfile,
  InterpreterMissionKey,
  InterpreterProfile,
  SourcingProfile,
  SourcingServiceKey,
  TrustLevel
} from '@afrolink/schemas';

/**
 * Weighted Scoring Model with Hard-Constraint Filtering (WSM-HC)
 * Transparent, explainable B2B ranking for Freight, Sourcing, and Interpreters.
 * NOTE: Sponsored status NEVER increases trust score.
 */

export const WSM_WEIGHTS = {
  fit: 0.35,
  trust: 0.25,
  rating: 0.15,
  price: 0.15,
  geo: 0.1
} as const;

const TRUST_SCORE_MAP: Record<TrustLevel, number> = {
  performance_observed: 1.0,
  identity_checked: 0.85,
  location_checked: 0.65,
  claimed: 0.4,
  unclaimed: 0.15,
  expired: 0.1,
  suspended: 0
};

/** Bayesian smoothed rating in [0, 1] to prevent a single 5-star review outranking many 4.8s. */
export function computeBayesianRatingScore(
  averageScore: number | null | undefined,
  reviewCount: number | undefined,
  priorMean = 4.2,
  priorWeight = 5
): number {
  const n = Math.max(0, reviewCount ?? 0);
  const avg = averageScore ?? priorMean;
  const bayesian = (n * avg + priorWeight * priorMean) / (n + priorWeight);
  return Math.max(0, Math.min(1, bayesian / 5));
}

export function computeTrustScore(trustLevel: TrustLevel): number {
  return TRUST_SCORE_MAP[trustLevel] ?? 0.15;
}

export interface B2BProviderCandidate {
  id: string;
  slug: string;
  cityCode: string;
  districtSlug?: string;
  trustLevel: TrustLevel;
  isSponsoredPlacement?: boolean;
  averageScore?: number | null;
  reviewCount?: number;
  freightProfile?: FreightProfile | null;
  sourcingProfile?: SourcingProfile | null;
  interpreterProfile?: InterpreterProfile | null;
}

export interface B2BMatchFilter {
  vertical: 'freight' | 'sourcing' | 'interpreters';
  targetCity?: string;
  // Freight constraints
  destinationCountryCode?: string;
  freightMode?: FreightMode;
  ddpRequired?: boolean;
  // Sourcing constraints
  sector?: string;
  sourcingService?: SourcingServiceKey;
  budgetUsd?: number;
  // Interpreter constraints
  languagePair?: string;
  specialty?: string;
  cantonFairRequired?: boolean;
}

export interface B2BRankedResult<T extends B2BProviderCandidate = B2BProviderCandidate> {
  provider: T;
  score: number; // 0..100
  breakdown: {
    fit: number;
    trust: number;
    rating: number;
    price: number;
    geo: number;
  };
  matchHighlights: string[];
}

function normalizeToken(val: string): string {
  return val.trim().toLowerCase();
}

function passesHardFilters(provider: B2BProviderCandidate, filter: B2BMatchFilter): boolean {
  if (filter.vertical === 'freight') {
    const fp = provider.freightProfile;
    if (!fp) return false;
    if (filter.freightMode && !fp.modes.includes(filter.freightMode)) return false;
    if (filter.ddpRequired && !fp.ddpAvailable) return false;
    if (filter.destinationCountryCode) {
      const code = normalizeToken(filter.destinationCountryCode);
      const hasCorridor = fp.corridors.some((c) => normalizeToken(c.countryCode) === code);
      if (!hasCorridor) return false;
    }
    return true;
  }

  if (filter.vertical === 'sourcing') {
    const sp = provider.sourcingProfile;
    if (!sp) return false;
    if (filter.sector) {
      const sec = normalizeToken(filter.sector);
      const hasSector = sp.sectors.some((s) => normalizeToken(s).includes(sec));
      if (!hasSector) return false;
    }
    if (filter.sourcingService) {
      const hasSvc = sp.services.some((s) => s.key === filter.sourcingService);
      if (!hasSvc) return false;
    }
    if (filter.budgetUsd !== undefined && filter.budgetUsd > 0 && sp.minOrderUsd > filter.budgetUsd * 1.5) {
      return false;
    }
    return true;
  }

  if (filter.vertical === 'interpreters') {
    const ip = provider.interpreterProfile;
    if (!ip) return false;
    if (filter.languagePair) {
      const lp = normalizeToken(filter.languagePair);
      const hasLang = ip.languagePairs.some((p) => normalizeToken(p).includes(lp));
      if (!hasLang) return false;
    }
    if (filter.cantonFairRequired && !ip.cantonFairExperienced) return false;
    if (filter.targetCity) {
      const city = normalizeToken(filter.targetCity);
      const covers =
        normalizeToken(ip.baseCity).includes(city) ||
        ip.citiesCovered.some((c) => normalizeToken(c).includes(city));
      if (!covers) return false;
    }
    return true;
  }

  return false;
}

function computeFitAndPrice(
  provider: B2BProviderCandidate,
  filter: B2BMatchFilter
): { fit: number; price: number; highlights: string[] } {
  const highlights: string[] = [];

  if (filter.vertical === 'freight' && provider.freightProfile) {
    const fp = provider.freightProfile;
    let fit = 0.65;
    let price = 0.7;

    const corridor = filter.destinationCountryCode
      ? fp.corridors.find(
          (c) => normalizeToken(c.countryCode) === normalizeToken(filter.destinationCountryCode!)
        )
      : fp.corridors[0];

    if (corridor?.directRoute) {
      fit += 0.25;
      highlights.push(`Direct ${corridor.portOrHub}`);
    }
    if (fp.ddpAvailable) {
      fit += 0.1;
      highlights.push('DDP');
    }
    if (corridor) {
      const isAir = filter.freightMode === 'air_cargo' || filter.freightMode === 'express';
      if (isAir && corridor.airUsdPerKg) {
        // Competitive range $7..$16/kg
        price = Math.max(0.2, Math.min(1, (18 - corridor.airUsdPerKg) / 11));
      } else if (corridor.seaUsdPerCbm) {
        // Competitive range $180..$450/CBM
        price = Math.max(0.2, Math.min(1, (500 - corridor.seaUsdPerCbm) / 320));
      }
    }
    return { fit: Math.min(1, fit), price, highlights };
  }

  if (filter.vertical === 'sourcing' && provider.sourcingProfile) {
    const sp = provider.sourcingProfile;
    let fit = 0.65;
    if (sp.factoryAuditAvailable) {
      fit += 0.2;
      highlights.push('QC / Audit');
    }
    if (sp.sampleConsolidationAvailable) {
      fit += 0.15;
    }
    // Competitive commission 2%..8%
    const price = Math.max(0.2, Math.min(1, (10 - sp.commissionPercentMin) / 8));
    return { fit: Math.min(1, fit), price, highlights };
  }

  if (filter.vertical === 'interpreters' && provider.interpreterProfile) {
    const ip = provider.interpreterProfile;
    let fit = 0.65;
    if (filter.specialty) {
      const spec = normalizeToken(filter.specialty);
      if (ip.specialties.some((s) => normalizeToken(s).includes(spec))) {
        fit += 0.25;
        highlights.push(filter.specialty);
      }
    } else if (ip.cantonFairExperienced) {
      fit += 0.2;
      highlights.push('Canton Fair');
    }
    if (ip.yearsExperience >= 5) fit += 0.1;
    // Competitive daily rate 450..1200 CNY
    const price = Math.max(0.2, Math.min(1, (1400 - ip.dailyRateCny) / 950));
    return { fit: Math.min(1, fit), price, highlights };
  }

  return { fit: 0.5, price: 0.5, highlights };
}

function computeGeoScore(provider: B2BProviderCandidate, targetCity?: string): number {
  if (!targetCity) return 0.75;
  const target = normalizeToken(targetCity);
  if (normalizeToken(provider.cityCode) === target) return 1.0;
  if (
    provider.sourcingProfile?.citiesCovered.some((c) => normalizeToken(c).includes(target)) ||
    provider.interpreterProfile?.citiesCovered.some((c) => normalizeToken(c).includes(target))
  ) {
    return 0.8;
  }
  return 0.4;
}

export function rankB2BProviders<T extends B2BProviderCandidate>(
  providers: T[],
  filter: B2BMatchFilter
): B2BRankedResult<T>[] {
  return providers
    .filter((p) => passesHardFilters(p, filter))
    .map((provider) => {
      const { fit, price, highlights } = computeFitAndPrice(provider, filter);
      const trust = computeTrustScore(provider.trustLevel);
      const rating = computeBayesianRatingScore(provider.averageScore, provider.reviewCount);
      const geo = computeGeoScore(provider, filter.targetCity);

      const rawScore =
        100 *
        (WSM_WEIGHTS.fit * fit +
          WSM_WEIGHTS.trust * trust +
          WSM_WEIGHTS.rating * rating +
          WSM_WEIGHTS.price * price +
          WSM_WEIGHTS.geo * geo);

      return {
        provider,
        score: Math.round(rawScore * 10) / 10,
        breakdown: {
          fit: Math.round(fit * 100),
          trust: Math.round(trust * 100),
          rating: Math.round(rating * 100),
          price: Math.round(price * 100),
          geo: Math.round(geo * 100)
        },
        matchHighlights: highlights
      };
    })
    .sort((a, b) => b.score - a.score);
}

/* ──────────────────────── Deterministic B2B Estimators ──────────────────────── */

const COUNTRY_DEFAULT_CURRENCY: Record<string, FreightCurrency> = {
  CG: 'XAF',
  CM: 'XAF',
  GA: 'XAF',
  TD: 'XAF',
  CF: 'XAF',
  GQ: 'XAF',
  CI: 'XOF',
  SN: 'XOF',
  ML: 'XOF',
  BF: 'XOF',
  BJ: 'XOF',
  TG: 'XOF',
  NE: 'XOF',
  GW: 'XOF',
  CD: 'USD',
  AO: 'USD',
  NG: 'USD',
  GH: 'USD',
  KE: 'USD',
  TZ: 'USD'
};

/** Always returns ONE canonical currency for a given country corridor (never 2 currencies per country). */
export function resolveCorridorCurrency(
  corridor: FreightCorridor,
  profileCurrency?: FreightCurrency
): FreightCurrency {
  if (corridor.currency) return corridor.currency;
  if (profileCurrency) return profileCurrency;
  const hasNativeRates =
    corridor.seaRatePerCbm !== undefined ||
    corridor.airRatePerKg !== undefined ||
    corridor.expressRatePerKg !== undefined ||
    (corridor.cityRates?.length ?? 0) > 0;
  if (!hasNativeRates && (corridor.seaUsdPerCbm !== undefined || corridor.airUsdPerKg !== undefined)) {
    return 'USD';
  }
  return COUNTRY_DEFAULT_CURRENCY[corridor.countryCode.toUpperCase()] ?? 'USD';
}

/** Extracts selectable cities for a corridor (from cityRates or by splitting portOrHub). */
export function resolveCorridorCities(corridor: FreightCorridor): FreightCityRate[] {
  if (corridor.cityRates && corridor.cityRates.length > 0) {
    return corridor.cityRates;
  }
  const names = corridor.portOrHub
    .split(/&|\/|,|\bet\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  const unique = names.length > 0 ? Array.from(new Set(names)) : [corridor.portOrHub];
  return unique.map((city) => ({
    city,
    seaRatePerCbm: corridor.seaRatePerCbm ?? corridor.seaUsdPerCbm,
    airRatePerKg: corridor.airRatePerKg ?? corridor.airUsdPerKg,
    expressRatePerKg: corridor.expressRatePerKg ?? corridor.airRatePerKg ?? corridor.airUsdPerKg,
    seaTransitDays: corridor.seaTransitDays,
    airTransitDays: corridor.airTransitDays
  }));
}

export interface FreightEstimateInput {
  corridor: FreightCorridor;
  mode: FreightMode;
  city?: string;
  currency?: FreightCurrency;
  weightKg?: number;
  volumeCbm?: number;
  dimensionsCm?: { length: number; width: number; height: number };
  minVolumeCbm?: number;
  minWeightKg?: number;
  docFeeUsd?: number;
}

export interface FreightEstimateResult {
  billableUnits: number;
  unitLabel: 'CBM' | 'kg';
  currency: FreightCurrency;
  cityLabel: string;
  unitRate: number;
  docFee: number;
  estimatedTotal: number;
  unitRateUsd: number;
  docFeeUsd: number;
  estimatedTotalUsd: number;
  transitDays: string;
  volumetricApplied: boolean;
}

export function estimateFreightQuote(input: FreightEstimateInput): FreightEstimateResult {
  const isAir = input.mode === 'air_cargo' || input.mode === 'express';
  const isExpress = input.mode === 'express';
  const currency = resolveCorridorCurrency(input.corridor, input.currency);
  const cities = resolveCorridorCities(input.corridor);
  const selectedCity =
    (input.city
      ? cities.find((c) => normalizeToken(c.city) === normalizeToken(input.city!))
      : undefined) ?? cities[0];
  const cityLabel = selectedCity?.city ?? input.corridor.portOrHub;

  const rawDocFee = input.docFeeUsd ?? 35;
  const isXafXof = currency === 'XAF' || currency === 'XOF';
  const docFee = rawDocFee === 0 ? 0 : isXafXof ? Math.round(rawDocFee * 600) : rawDocFee;

  if (isAir) {
    const actualKg = Math.max(0, input.weightKg ?? 0);
    const volumetricKg = input.dimensionsCm
      ? (input.dimensionsCm.length * input.dimensionsCm.width * input.dimensionsCm.height) / 6000
      : 0;
    const minKg = input.minWeightKg ?? 1;
    const billableKg = Math.max(minKg, actualKg, volumetricKg);
    const rate = isExpress
      ? (selectedCity?.expressRatePerKg ??
        input.corridor.expressRatePerKg ??
        selectedCity?.airRatePerKg ??
        input.corridor.airRatePerKg ??
        input.corridor.airUsdPerKg ??
        11)
      : (selectedCity?.airRatePerKg ??
        input.corridor.airRatePerKg ??
        input.corridor.airUsdPerKg ??
        11);
    const total = Math.round((billableKg * rate + docFee) * 100) / 100;
    const usdRate = isXafXof ? Math.round((rate / 600) * 100) / 100 : rate;
    const usdTotal = isXafXof ? Math.round((total / 600) * 100) / 100 : total;
    return {
      billableUnits: Math.round(billableKg * 100) / 100,
      unitLabel: 'kg',
      currency,
      cityLabel,
      unitRate: rate,
      docFee,
      estimatedTotal: total,
      unitRateUsd: usdRate,
      docFeeUsd: rawDocFee,
      estimatedTotalUsd: usdTotal,
      transitDays: selectedCity?.airTransitDays ?? input.corridor.airTransitDays ?? '7–10j',
      volumetricApplied: volumetricKg > actualKg
    };
  }

  const rawCbm = Math.max(0, input.volumeCbm ?? 1);
  const minCbm = input.minVolumeCbm ?? 0.5;
  const billableCbm = Math.max(minCbm, rawCbm);
  const rate =
    selectedCity?.seaRatePerCbm ??
    input.corridor.seaRatePerCbm ??
    input.corridor.seaUsdPerCbm ??
    260;
  const total = Math.round((billableCbm * rate + docFee) * 100) / 100;
  const usdRate = isXafXof ? Math.round((rate / 600) * 100) / 100 : rate;
  const usdTotal = isXafXof ? Math.round((total / 600) * 100) / 100 : total;
  return {
    billableUnits: Math.round(billableCbm * 100) / 100,
    unitLabel: 'CBM',
    currency,
    cityLabel,
    unitRate: rate,
    docFee,
    estimatedTotal: total,
    unitRateUsd: usdRate,
    docFeeUsd: rawDocFee,
    estimatedTotalUsd: usdTotal,
    transitDays: selectedCity?.seaTransitDays ?? input.corridor.seaTransitDays ?? '35–45j',
    volumetricApplied: false
  };
}

export interface SourcingEstimateInput {
  profile: SourcingProfile;
  orderValueUsd: number;
  includeQcInspection: boolean;
  includeContainerLoading?: boolean;
  cnyPerUsd?: number;
}

export interface SourcingEstimateResult {
  commissionMinUsd: number;
  commissionMaxUsd: number;
  qcFeeCny: number;
  loadingFeeCny: number;
  estimatedTotalMinUsd: number;
  estimatedTotalMaxUsd: number;
}

export function estimateSourcingCost(input: SourcingEstimateInput): SourcingEstimateResult {
  const rate = input.cnyPerUsd ?? 7.2;
  const value = Math.max(0, input.orderValueUsd);
  const commissionMinUsd = Math.round((value * input.profile.commissionPercentMin) / 100);
  const commissionMaxUsd = Math.round((value * input.profile.commissionPercentMax) / 100);
  const qcFeeCny = input.includeQcInspection ? input.profile.qcInspectionFeeCny : 0;
  const loadingFeeCny = input.includeContainerLoading
    ? (input.profile.containerLoadingFeeCny ?? 600)
    : 0;
  const fixedUsd = Math.round((qcFeeCny + loadingFeeCny) / rate);

  return {
    commissionMinUsd,
    commissionMaxUsd,
    qcFeeCny,
    loadingFeeCny,
    estimatedTotalMinUsd: commissionMinUsd + fixedUsd,
    estimatedTotalMaxUsd: commissionMaxUsd + fixedUsd
  };
}

export interface InterpreterEstimateInput {
  profile: InterpreterProfile;
  days: number;
  targetCity: string;
  missionKey?: InterpreterMissionKey;
  cnyPerUsd?: number;
}

export interface InterpreterEstimateResult {
  dailyRateCny: number;
  days: number;
  outOfCityApplied: boolean;
  outOfCitySupplementTotalCny: number;
  totalCny: number;
  approxUsd: number;
}

export function estimateInterpreterCost(input: InterpreterEstimateInput): InterpreterEstimateResult {
  const days = Math.max(1, Math.min(30, Math.round(input.days)));
  const cnyPerUsd = input.cnyPerUsd ?? 7.2;
  const mission = input.missionKey
    ? input.profile.missions.find((m) => m.key === input.missionKey)
    : undefined;
  const dailyRateCny = mission?.rateCny ?? input.profile.dailyRateCny;
  const outOfCityApplied =
    normalizeToken(input.targetCity) !== normalizeToken(input.profile.baseCity);
  const outOfCitySupplementTotalCny = outOfCityApplied
    ? input.profile.outOfCitySupplementCny * days
    : 0;
  const totalCny = dailyRateCny * days + outOfCitySupplementTotalCny;

  return {
    dailyRateCny,
    days,
    outOfCityApplied,
    outOfCitySupplementTotalCny,
    totalCny,
    approxUsd: Math.round(totalCny / cnyPerUsd)
  };
}

// ── Sprint 1: Behavioral Reactivity Score + 14-Day KYB Cold-Start Boost + Cascade SLA ──

export const SLA_HOURS_FUNDED_PARTNER = 4;
export const SLA_HOURS_ZERO_CREDIT_PARTNER = 2;
export const SLA_NUDGE_MINUTES_ZERO_CREDIT = 90;
export const SLA_NUDGE_MINUTES_FUNDED = 180;
export const KYB_COLD_START_DAYS = 14;
export const KYB_COLD_START_BONUS_POINTS = 8;

export interface PartnerBehavioralInput {
  /** Median first-reply latency in encrypted chat (minutes); null if no history yet */
  medianChatReplyMinutes: number | null;
  /** Fraction of offered leads accepted in last 30 days (0..1); null if no offers yet */
  acceptanceRate30d: number | null;
  /** Number of accepted leads in last 30 days */
  acceptedLeads30d: number;
  /** ISO timestamp when KYB verification was approved */
  kybApprovedAt: string | null;
  nowMs?: number;
}

export interface PartnerBehavioralScore {
  chatReactivityPoints: number; // 0..15
  acceptanceRatePoints: number; // 0..10
  coldStartBonusPoints: number; // 0 or 8
  totalBehavioralPoints: number; // 0..33
  isColdStartBoosted: boolean;
}

/**
 * Computes real-time behavioral quality score for B2B lead routing:
 * - Chat reactivity (0..15 pts): rewards fast first-response partners
 * - 30d acceptance rate (0..10 pts): penalizes partners who let leads expire
 * - 14-day KYB cold-start boost (+8 pts): gives newly verified partners fair early leads
 */
export function computePartnerBehavioralScore(
  input: PartnerBehavioralInput
): PartnerBehavioralScore {
  const nowMs = input.nowMs ?? Date.now();

  let chatReactivityPoints = 8; // Neutral baseline when no chat history yet
  if (input.medianChatReplyMinutes !== null && Number.isFinite(input.medianChatReplyMinutes)) {
    if (input.medianChatReplyMinutes <= 15) chatReactivityPoints = 15;
    else if (input.medianChatReplyMinutes <= 60) chatReactivityPoints = 12;
    else if (input.medianChatReplyMinutes <= 240) chatReactivityPoints = 8;
    else if (input.medianChatReplyMinutes <= 1440) chatReactivityPoints = 4;
    else chatReactivityPoints = 1;
  }

  const acceptanceRatePoints =
    input.acceptanceRate30d === null || !Number.isFinite(input.acceptanceRate30d)
      ? 5 // Neutral baseline when no lead history yet
      : Math.round(Math.max(0, Math.min(1, input.acceptanceRate30d)) * 10);

  let isColdStartBoosted = false;
  if (input.kybApprovedAt && input.acceptedLeads30d < 5) {
    const approvedMs = Date.parse(input.kybApprovedAt);
    if (Number.isFinite(approvedMs)) {
      const ageDays = (nowMs - approvedMs) / (24 * 3600 * 1000);
      if (ageDays >= 0 && ageDays <= KYB_COLD_START_DAYS) {
        isColdStartBoosted = true;
      }
    }
  }
  const coldStartBonusPoints = isColdStartBoosted ? KYB_COLD_START_BONUS_POINTS : 0;

  return {
    chatReactivityPoints,
    acceptanceRatePoints,
    coldStartBonusPoints,
    totalBehavioralPoints: chatReactivityPoints + acceptanceRatePoints + coldStartBonusPoints,
    isColdStartBoosted
  };
}

export interface AssignmentSlaWindow {
  ttlHours: number;
  expiresAtIso: string;
  nudgeAtIso: string;
  requiresTopUp: boolean;
}

/**
 * Computes Cascade SLA deadlines for an offered B2B assignment:
 * - Funded partner (wallet >= cost): 4h TTL, reminder at T+3h
 * - 0-credit partner (wallet < cost): 2h TTL, Top-Up nudge at T+90m before auto-cascade
 */
export function computeAssignmentSlaWindow(params: {
  walletBalance: number;
  creditCost: number;
  offeredAtMs?: number;
}): AssignmentSlaWindow {
  const offeredAtMs = params.offeredAtMs ?? Date.now();
  const requiresTopUp = params.walletBalance < params.creditCost;
  const ttlHours = requiresTopUp ? SLA_HOURS_ZERO_CREDIT_PARTNER : SLA_HOURS_FUNDED_PARTNER;
  const nudgeMinutes = requiresTopUp ? SLA_NUDGE_MINUTES_ZERO_CREDIT : SLA_NUDGE_MINUTES_FUNDED;

  return {
    ttlHours,
    expiresAtIso: new Date(offeredAtMs + ttlHours * 3600 * 1000).toISOString(),
    nudgeAtIso: new Date(offeredAtMs + nudgeMinutes * 60 * 1000).toISOString(),
    requiresTopUp
  };
}
