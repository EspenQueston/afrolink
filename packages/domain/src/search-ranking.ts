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
