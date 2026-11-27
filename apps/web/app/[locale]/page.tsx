import React from 'react';
import Link from 'next/link';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { catalogSearchQuerySchema } from '@afrolink/schemas';
import { CatalogClusterMap, EmptySearchState, ListingSummaryCard } from '@afrolink/ui-web';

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
  const dict = getDictionary(locale);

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

  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const searchResult = repos.catalog.searchListings(
    parsedFilter.success ? parsedFilter.data : {},
    locale
  );

  const categoryKeys = [
    'markets',
    'freight',
    'sourcing',
    'interpreters',
    'hotels',
    'offices',
    'restaurants',
    'business_services'
  ] as const;

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-emerald-950 p-8 text-white">
        <span className="inline-block rounded-full bg-emerald-800/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-200">
          Corridor Guangzhou · Foshan
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {dict.common.corridorTagline}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          {dict.requests.maxRecipientsNotice}
        </p>

        <form method="get" action={`/${locale}`} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={typeof rawQuery.q === 'string' ? rawQuery.q : ''}
            placeholder={
              locale === 'fr'
                ? 'Marché Canaan, transitaire Baiyun, mobilier Lecong…'
                : 'Canaan market, Baiyun cargo, Lecong furniture…'
            }
            aria-label={dict.nav.search}
            className="flex-1 rounded-xl border border-emerald-700 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {dict.nav.search}
          </button>
        </form>
      </section>

      <section aria-label="Catégories initiales">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/${locale}`}
            className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-emerald-800"
          >
            {locale === 'fr' ? 'Toutes catégories' : 'All categories'}
          </Link>
          {categoryKeys.map((key) => (
            <Link
              key={key}
              href={`/${locale}?category=${key}`}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-900"
            >
              {dict.categories[key]}
            </Link>
          ))}
        </div>
      </section>

      {searchResult.items.length > 0 ? (
        <>
          <CatalogClusterMap clusters={searchResult.clusters} locale={locale} />
          <section aria-label="Résultats vérifiés" className="grid gap-5 md:grid-cols-2">
            {searchResult.items.map((listing) => (
              <ListingSummaryCard
                key={listing.id}
                listing={listing}
                locale={locale}
                href={`/${locale}/places/${listing.slug}`}
              />
            ))}
          </section>
        </>
      ) : (
        <EmptySearchState locale={locale} reformulations={searchResult.reformulations} />
      )}
    </div>
  );
}
