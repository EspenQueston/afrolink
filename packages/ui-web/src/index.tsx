import React from 'react';
import { designTokens } from '@afrolink/config';
import { formatLocalizedDate, getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary, TrustLevel } from '@afrolink/schemas';

export function TrustBadge({
  trustLevel,
  locale = 'fr'
}: {
  trustLevel: TrustLevel;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  const palette = designTokens.colors.trust[trustLevel];
  return (
    <span
      style={{
        backgroundColor: palette.bg,
        color: palette.fg,
        borderColor: palette.border
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {dict.trust[trustLevel]}
    </span>
  );
}

export function SponsoredBadge({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border } = designTokens.colors.sponsored;
  return (
    <span
      style={{ backgroundColor: bg, color: fg, borderColor: border }}
      className="inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider"
    >
      {dict.common.sponsoredLabel}
    </span>
  );
}

export function DriverAddressCard({
  addressZh,
  addressTranslated,
  nearestMetroOrLandmark,
  locale = 'fr'
}: {
  addressZh: string;
  addressTranslated: string;
  nearestMetroOrLandmark?: string | null;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  return (
    <section
      aria-label={dict.common.showToDriver}
      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {dict.common.showToDriver}
      </p>
      <p lang="zh-CN" className="mt-1 text-xl font-bold tracking-wide text-slate-900">
        {addressZh}
      </p>
      <p className="mt-1.5 text-sm text-slate-700">{addressTranslated}</p>
      {nearestMetroOrLandmark ? (
        <p className="mt-1 text-xs font-medium text-emerald-800">{nearestMetroOrLandmark}</p>
      ) : null}
    </section>
  );
}

export interface ClusterMapNode {
  clusterId: string;
  center: { lat: number; lng: number };
  count: number;
  isCluster: boolean;
  markers: Array<{
    id: string;
    slug: string;
    title: string;
    categoryKey: string;
    trustLevel: string;
  }>;
}

export function CatalogClusterMap({
  clusters,
  locale = 'fr'
}: {
  clusters: readonly ClusterMapNode[];
  locale?: SupportedLocale;
}) {
  return (
    <section
      role="region"
      aria-label={
        locale === 'en'
          ? 'Synchronized Guangzhou & Foshan cluster map'
          : 'Carte synchronisée Guangzhou et Foshan'
      }
      data-testid="catalog-map"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
          {locale === 'en'
            ? 'Corridor Map (Guangzhou ↔ Foshan)'
            : 'Carte du corridor (Guangzhou ↔ Foshan)'}
        </h2>
        <span className="text-xs text-slate-500">
          {locale === 'en'
            ? 'Single-shot proximity only · No background tracking'
            : 'Proximité ponctuelle uniquement · Aucun suivi continu'}
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {clusters.map((node) => (
          <div
            key={node.clusterId}
            data-cluster={node.isCluster ? 'true' : 'false'}
            data-marker={node.markers[0]?.slug ?? node.clusterId}
            className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs"
          >
            <div className="flex items-center justify-between font-bold text-emerald-950">
              <span>
                {node.isCluster
                  ? `Cluster (${node.count} lieux)`
                  : node.markers[0]?.title ?? 'Lieu'}
              </span>
              <span className="rounded-full bg-emerald-900 px-2 py-0.5 text-[10px] text-white">
                {node.count}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              {node.center.lat.toFixed(4)}, {node.center.lng.toFixed(4)}
            </p>
            <ul className="mt-1.5 space-y-1">
              {node.markers.map((m) => (
                <li key={m.id}>
                  <a
                    href={`/${locale}/places/${m.slug}`}
                    className="font-medium text-emerald-800 underline-offset-2 hover:underline"
                  >
                    {m.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EmptySearchState({
  locale = 'fr',
  reformulations
}: {
  locale?: SupportedLocale;
  reformulations: ReadonlyArray<{ label: string; query: string }>;
}) {
  const dict = getDictionary(locale);
  return (
    <section
      data-testid="empty-search-state"
      className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center"
    >
      <h2 className="text-lg font-bold text-slate-900">{dict.common.emptySearchTitle}</h2>
      <p className="mt-1 text-sm text-slate-600">{dict.common.emptySearchHint}</p>
      {reformulations.length > 0 ? (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {reformulations.map((sug) => (
            <a
              key={sug.query}
              href={`/${locale}?q=${encodeURIComponent(sug.query)}`}
              className="rounded-full border border-emerald-700 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              {sug.label}
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function ListingSummaryCard({
  listing,
  locale = 'fr',
  href
}: {
  listing: ListingPublicSummary;
  locale?: SupportedLocale;
  href: string;
}) {
  const dict = getDictionary(locale);
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-700">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
          {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">
          <a
            href={href}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {listing.title}
          </a>
        </h3>

        <p className="mt-1 text-xs font-medium text-slate-500">
          {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {listing.districtName}
          {listing.distanceMeters !== undefined
            ? ` · ${(listing.distanceMeters / 1000).toFixed(1)} km`
            : ''}
        </p>

        <p className="mt-2 line-clamp-3 text-sm text-slate-700">{listing.summary}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {listing.servicesTags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>Langues : {listing.spokenLanguages.join(', ').toUpperCase()}</span>
        {listing.lastCheckedAt ? (
          <span>
            {dict.common.lastCheckedPrefix}{' '}
            {formatLocalizedDate(listing.lastCheckedAt, locale)}
          </span>
        ) : null}
      </div>
    </article>
  );
}
