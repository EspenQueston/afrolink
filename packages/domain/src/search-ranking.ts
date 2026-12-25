export interface SearchableListingDocument {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description?: string;
  officialName: string;
  commonName: string | null;
  cityCode: string;
  districtName: string;
  districtSlug: string;
  categoryKey: string;
  servicesTags: readonly string[];
  aliases?: readonly string[];
}

export interface AutocompleteSuggestionItem {
  label: string;
  query: string;
  kind: 'listing' | 'district' | 'category' | 'tag';
  slug?: string;
  cityCode?: string;
  categoryKey?: string;
}

/**
 * Normalise le texte pour la recherche insensible aux accents et à la casse (équivalent `unaccent`).
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (b.includes(a)) return 1;
  const toGrams = (s: string) => {
    const padded = `  ${s} `;
    const grams = new Set<string>();
    for (let i = 0; i <= padded.length - 3; i += 1) {
      grams.add(padded.slice(i, i + 3));
    }
    return grams;
  };
  const gramsA = toGrams(a);
  const gramsB = toGrams(b);
  let matches = 0;
  for (const g of gramsA) {
    if (gramsB.has(g)) matches += 1;
  }
  return gramsA.size === 0 ? 0 : matches / gramsA.size;
}

export function scoreListingSearchMatch(
  doc: SearchableListingDocument,
  rawQuery: string
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const tokens = q.split(' ').filter((t) => t.length > 0);
  const titleNorm = normalizeSearchText(
    `${doc.title} ${doc.officialName} ${doc.commonName ?? ''}`
  );
  const aliasNorm = normalizeSearchText((doc.aliases ?? []).join(' '));
  const tagsAndLocNorm = normalizeSearchText(
    `${doc.servicesTags.join(' ')} ${doc.districtName} ${doc.districtSlug} ${doc.cityCode} ${doc.categoryKey} ${doc.slug}`
  );
  const bodyNorm = normalizeSearchText(`${doc.summary} ${doc.description ?? ''}`);
  const fullHaystack = `${titleNorm} ${aliasNorm} ${tagsAndLocNorm} ${bodyNorm}`;

  let score = 0;
  if (titleNorm.includes(q)) score += 100;
  if (aliasNorm.includes(q)) score += 90;
  if (tagsAndLocNorm.includes(q)) score += 75;
  if (bodyNorm.includes(q)) score += 50;

  let matchedTokens = 0;
  for (const token of tokens) {
    if (fullHaystack.includes(token)) {
      matchedTokens += 1;
      if (titleNorm.includes(token)) score += 25;
      else if (aliasNorm.includes(token)) score += 22;
      else if (tagsAndLocNorm.includes(token)) score += 18;
      else score += 10;
    } else if (token.length >= 4) {
      const words = fullHaystack.split(' ');
      let bestSim = 0;
      for (const word of words) {
        if (word.length < 3) continue;
        const sim = trigramSimilarity(token, word);
        if (sim > bestSim) bestSim = sim;
      }
      if (bestSim >= 0.45) {
        matchedTokens += 1;
        score += Math.round(bestSim * 20);
      }
    }
  }

  if (tokens.length > 1 && matchedTokens < Math.ceil(tokens.length * 0.6)) {
    return 0;
  }
  return score;
}

export function buildAutocompleteSuggestions(
  docs: readonly SearchableListingDocument[],
  rawQuery: string,
  limit = 8
): AutocompleteSuggestionItem[] {
  const q = normalizeSearchText(rawQuery);
  if (q.length < 1) return [];

  const results: AutocompleteSuggestionItem[] = [];
  const seen = new Set<string>();

  for (const doc of docs) {
    const score = scoreListingSearchMatch(doc, q);
    if (score > 0) {
      const key = `listing:${doc.slug}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({
          label: doc.commonName ?? doc.title,
          query: doc.commonName ?? doc.title,
          kind: 'listing',
          slug: doc.slug,
          cityCode: doc.cityCode,
          categoryKey: doc.categoryKey
        });
      }
    }
    for (const tag of doc.servicesTags) {
      if (normalizeSearchText(tag).includes(q)) {
        const key = `tag:${normalizeSearchText(tag)}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            label: tag,
            query: tag,
            kind: 'tag',
            cityCode: doc.cityCode,
            categoryKey: doc.categoryKey
          });
        }
      }
    }
  }

  return results.slice(0, limit);
}

export function buildEmptyStateReformulations(
  locale: 'fr' | 'en',
  rawQuery?: string
): Array<{ label: string; query: string; cityCode?: 'guangzhou' | 'foshan'; categoryKey?: string }> {
  const baseFr = [
    { label: 'Marché Canaan (Yuexiu)', query: 'Canaan', cityCode: 'guangzhou' as const, categoryKey: 'markets' },
    { label: 'Transitaire groupage Baiyun', query: 'Baiyun', cityCode: 'guangzhou' as const, categoryKey: 'freight' },
    { label: 'Mobilier & Sourcing Lecong (Foshan)', query: 'Lecong', cityCode: 'foshan' as const, categoryKey: 'sourcing' },
    { label: 'Interprètes Canton Fair (Pazhou)', query: 'Pazhou', cityCode: 'guangzhou' as const, categoryKey: 'interpreters' }
  ];
  const baseEn = [
    { label: 'Canaan Wholesale Market (Yuexiu)', query: 'Canaan', cityCode: 'guangzhou' as const, categoryKey: 'markets' },
    { label: 'Baiyun Freight Consolidation', query: 'Baiyun', cityCode: 'guangzhou' as const, categoryKey: 'freight' },
    { label: 'Lecong Furniture Sourcing (Foshan)', query: 'Lecong', cityCode: 'foshan' as const, categoryKey: 'sourcing' },
    { label: 'Canton Fair Interpreters (Pazhou)', query: 'Pazhou', cityCode: 'guangzhou' as const, categoryKey: 'interpreters' }
  ];

  const list = locale === 'en' ? baseEn : baseFr;
  if (rawQuery && rawQuery.trim().length > 3) {
    const firstWord = rawQuery.trim().split(/\s+/)[0];
    if (firstWord && firstWord.length >= 3) {
      return [
        { label: firstWord, query: firstWord },
        ...list.slice(0, 3)
      ];
    }
  }
  return list;
}

// ── Sprint 2: Listing Completeness + Buyer Corridor Affinity + MMR Diversity Re-ranking ──

export interface ListingCompletenessInput {
  photoCount: number;
  hasStructuredProfile: boolean;
  hasDirectContactOrQr: boolean;
  hasOpeningHours: boolean;
  isClaimedOrVerified: boolean;
}

/**
 * Computes a 0..100 listing richness score (Meituan/Airbnb completeness pillar)
 * rewarding partners who maintain photos, structured tariffs/profiles, WeChat QR & hours.
 */
export function computeListingCompletenessScore(input: ListingCompletenessInput): number {
  let score = 0;
  if (input.photoCount >= 3) score += 25;
  else if (input.photoCount >= 1) score += 12;
  if (input.hasStructuredProfile) score += 25;
  if (input.hasDirectContactOrQr) score += 20;
  if (input.hasOpeningHours) score += 15;
  if (input.isClaimedOrVerified) score += 15;
  return score;
}

/**
 * Corridor Affinity Boost (+18 pts): surfaces freight forwarders & partners
 * that explicitly serve the signed-in buyer's home country (e.g. SN, CI, CD, CM).
 */
export function computeBuyerCorridorAffinityBoost(
  buyerCountryCode: string | null | undefined,
  servedCountryCodes: readonly string[]
): number {
  if (!buyerCountryCode || servedCountryCodes.length === 0) return 0;
  const target = buyerCountryCode.trim().toUpperCase();
  if (!target) return 0;
  const matched = servedCountryCodes.some((c) => c.trim().toUpperCase() === target);
  return matched ? 18 : 0;
}

export interface MmrCandidate<T> {
  item: T;
  relevanceScore: number;
  cityCode: string;
  districtSlug: string;
  categoryKey: string;
}

/**
 * Maximal Marginal Relevance (MMR) light diversity re-ranker over the top discovery window.
 * Prevents 4 near-identical listings (same city + district + category) from monopolizing the top fold.
 */
export function applyMmrDiversityRerank<T>(
  ranked: readonly MmrCandidate<T>[],
  options: { windowSize?: number; lambda?: number } = {}
): T[] {
  const windowSize = Math.min(ranked.length, Math.max(4, options.windowSize ?? 20));
  const lambda = options.lambda ?? 0.85;
  if (windowSize <= 2) return ranked.map((r) => r.item);

  const pool = ranked.slice(0, windowSize).map((r, idx) => ({ ...r, idx }));
  const maxRel = Math.max(1, ...pool.map((p) => p.relevanceScore));
  const selected: typeof pool = [];
  const remaining = [...pool];

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;

    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]!;
      const normRel = cand.relevanceScore / maxRel;

      let maxSim = 0;
      const recent = selected.slice(-3);
      for (const prev of recent) {
        let sim = 0;
        if (prev.categoryKey === cand.categoryKey) sim += 0.45;
        if (prev.cityCode === cand.cityCode) sim += 0.25;
        if (prev.districtSlug && prev.districtSlug === cand.districtSlug) sim += 0.3;
        if (sim > maxSim) maxSim = sim;
      }

      const mmr = lambda * normRel - (1 - lambda) * maxSim;
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0]!);
  }

  return [...selected.map((s) => s.item), ...ranked.slice(windowSize).map((r) => r.item)];
}

// ── v3: Implicit Feedback Engagement Quality Score (LTR léger with 14-day Time Decay) ──

export const ENGAGEMENT_HALF_LIFE_DAYS = 14;

/** Exponential time-decay weight: half-life = 14 days so this week's engagement dominates. */
export function computeTimeDecayedWeight(
  ageDays: number,
  halfLifeDays = ENGAGEMENT_HALF_LIFE_DAYS
): number {
  if (!Number.isFinite(ageDays) || ageDays <= 0) return 1;
  return Math.pow(0.5, ageDays / Math.max(1, halfLifeDays));
}

export interface ImplicitEngagementSignals {
  /** Time-decayed sum of encrypted chats initiated with this listing */
  decayedChats: number;
  /** Time-decayed sum of users who saved this listing to Favorites */
  decayedFavorites: number;
  /** Time-decayed sum of times this listing was added to a Guangdong Itinerary */
  decayedItineraryAdds: number;
}

/**
 * Computes a bounded 0..25 Engagement Quality Score (Dianping/Airbnb lightweight LTR):
 *   EQS = 25 * (0.40 * sat(chats) + 0.35 * sat(favorites) + 0.25 * sat(itineraryAdds))
 * Strictly separate from KYB verification and sponsored placements.
 */
export function computeEngagementQualityScore(signals: ImplicitEngagementSignals): number {
  const chatNorm = 1 - Math.exp(-Math.max(0, signals.decayedChats) / 4);
  const favNorm = 1 - Math.exp(-Math.max(0, signals.decayedFavorites) / 6);
  const tripNorm = 1 - Math.exp(-Math.max(0, signals.decayedItineraryAdds) / 5);
  const raw = 25 * (0.4 * chatNorm + 0.35 * favNorm + 0.25 * tripNorm);
  return Number(Math.max(0, Math.min(25, raw)).toFixed(2));
}
