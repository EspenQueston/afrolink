import React from 'react';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME } from '@afrolink/auth';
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

  const verifiedParam = rawQuery.verified === '1' || rawQuery.verified === 'true';
  const parsedFilter = catalogSearchQuerySchema.safeParse({
    q: typeof rawQuery.q === 'string' ? rawQuery.q : undefined,
    city: typeof rawQuery.city === 'string' ? rawQuery.city : undefined,
    district: typeof rawQuery.district === 'string' ? rawQuery.district : undefined,
    category: typeof rawQuery.category === 'string' ? rawQuery.category : undefined,
    languages: typeof rawQuery.languages === 'string' ? rawQuery.languages : undefined,
    trustLevels:
      typeof rawQuery.trustLevels === 'string'
        ? rawQuery.trustLevels
        : verifiedParam
          ? 'identity_checked,location_checked,performance_observed'
          : undefined,
    openNow: typeof rawQuery.openNow === 'string' ? rawQuery.openNow : undefined,
    maxPriceBand: typeof rawQuery.maxPriceBand === 'string' ? rawQuery.maxPriceBand : undefined,
    minRating: typeof rawQuery.minRating === 'string' ? rawQuery.minRating : undefined,
    sortBy: typeof rawQuery.sortBy === 'string' ? rawQuery.sortBy : undefined,
    limit: 50
  });

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const searchResult = await repos.catalog.searchListings(
    parsedFilter.success ? parsedFilter.data : {},
    locale
  );
  const supabase = getSupabaseConnectionSummary();
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  return (
    <ExploreInteractiveHub
      locale={locale}
      initialItems={searchResult.items}
      initialClusters={searchResult.clusters}
      initialReformulations={searchResult.reformulations}
      initialTotal={searchResult.totalCount}
      initialNextCursor={searchResult.nextCursor}
      initialQuery={typeof rawQuery.q === 'string' ? rawQuery.q : ''}
      initialCity={typeof rawQuery.city === 'string' ? rawQuery.city : ''}
      initialCategory={typeof rawQuery.category === 'string' ? rawQuery.category : ''}
      initialSortBy={parsedFilter.success ? parsedFilter.data.sortBy : 'relevance'}
      initialVerifiedOnly={verifiedParam}
      initialMinRating={parsedFilter.success ? (parsedFilter.data.minRating ?? null) : null}
      supabaseProjectRef={supabase.projectRef}
      isAuthenticated={hasSessionCookie}
    />
  );
}
