import React from 'react';
import {
  createDataAccess,
  getSupabaseConnectionSummary,
  resolveExecutionMode
} from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { catalogSearchQuerySchema } from '@afrolink/schemas';
import { ExploreInteractiveHub } from '@/components/explore-interactive-hub';

/** App home (explore): what phones open first; also reachable from the website. */
export default async function ExploreCorridorPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const rawQuery = await searchParams;
  const locale = resolvePublicLocale(rawLocale);

  const parsedFilter = catalogSearchQuerySchema.safeParse({
    q: typeof rawQuery.q === 'string' ? rawQuery.q : undefined,
    city: typeof rawQuery.city === 'string' ? rawQuery.city : undefined,
    district: typeof rawQuery.district === 'string' ? rawQuery.district : undefined,
    category: typeof rawQuery.category === 'string' ? rawQuery.category : undefined,
    languages: typeof rawQuery.languages === 'string' ? rawQuery.languages : undefined,
    trustLevels: typeof rawQuery.trustLevels === 'string' ? rawQuery.trustLevels : undefined,
    openNow: typeof rawQuery.openNow === 'string' ? rawQuery.openNow : undefined,
    maxPriceBand: typeof rawQuery.maxPriceBand === 'string' ? rawQuery.maxPriceBand : undefined,
    sortBy: typeof rawQuery.sortBy === 'string' ? rawQuery.sortBy : undefined
  });

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const searchResult = await repos.catalog.searchListings(
    parsedFilter.success ? parsedFilter.data : {},
    locale
  );
  const supabase = getSupabaseConnectionSummary();

  return (
    <ExploreInteractiveHub
      locale={locale}
      initialItems={searchResult.items}
      initialClusters={searchResult.clusters}
      initialReformulations={searchResult.reformulations}
      initialTotal={searchResult.totalCount}
      initialQuery={typeof rawQuery.q === 'string' ? rawQuery.q : ''}
      initialCity={typeof rawQuery.city === 'string' ? rawQuery.city : ''}
      initialCategory={typeof rawQuery.category === 'string' ? rawQuery.category : ''}
      supabaseProjectRef={supabase.projectRef}
    />
  );
}
