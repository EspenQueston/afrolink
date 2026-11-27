import React from 'react';
import { designTokens } from '@afrolink/config';
import { formatLocalizedDate, getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary, TrustLevel } from '@afrolink/schemas';

export function TrustBadge({
  trustLevel,
  locale = 'fr',
  compact = false
}: {
  trustLevel: TrustLevel;
  locale?: SupportedLocale;
  compact?: boolean;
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
      className={`inline-flex max-w-full items-center gap-1 truncate rounded-full border font-semibold ${
        compact
          ? 'px-1.5 py-0.5 text-[10px] sm:px-2.5 sm:text-xs'
          : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      <span className="truncate">{dict.trust[trustLevel]}</span>
    </span>
  );
}

export function SponsoredBadge({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border } = designTokens.colors.sponsored;
  return (
    <span
      style={{ backgroundColor: bg, color: fg, borderColor: border }}
      className="inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider sm:px-2 sm:text-[10px]"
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
      className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-slate-50 to-emerald-50/40 p-3.5 sm:p-5"
    >
      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
        {dict.common.showToDriver}
      </p>
      <p
        lang="zh-CN"
        className="mt-1.5 text-lg font-extrabold tracking-wide text-slate-950 sm:text-2xl"
      >
        {addressZh}
      </p>
      <p className="mt-1 text-xs text-slate-700 sm:text-sm">{addressTranslated}</p>
      {nearestMetroOrLandmark ? (
        <p className="mt-1.5 inline-flex items-center rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
          {nearestMetroOrLandmark}
        </p>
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
  locale = 'fr',
  activeClusterId,
  onSelectCluster
}: {
  clusters: readonly ClusterMapNode[];
  locale?: SupportedLocale;
  activeClusterId?: string | null;
  onSelectCluster?: (clusterId: string) => void;
}) {
  // Project Guangzhou–Foshan bounding box (lat 22.90..23.25, lng 113.02..113.42) onto SVG canvas
  const projectPoint = (lat: number, lng: number) => {
    const x = Math.min(92, Math.max(8, ((lng - 113.02) / (113.42 - 113.02)) * 84 + 8));
    const y = Math.min(86, Math.max(14, (1 - (lat - 22.9) / (23.25 - 22.9)) * 72 + 14));
    return { x, y };
  };

  return (
    <section
      role="region"
      aria-label={
        locale === 'en'
          ? 'Synchronized Guangzhou & Foshan cluster map'
          : 'Carte synchronisée Guangzhou et Foshan'
      }
      data-testid="catalog-map"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-600" />
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800 sm:text-sm">
            {locale === 'en'
              ? 'Corridor Map (Guangzhou ↔ Foshan)'
              : 'Carte du corridor (Guangzhou ↔ Foshan)'}
          </h2>
        </div>
        <span className="text-[10px] font-medium text-slate-500 sm:text-xs">
          {locale === 'en'
            ? 'Single-shot proximity · Zero tracking'
            : 'Proximité ponctuelle · Sans suivi continu'}
        </span>
      </div>

      <div className="relative h-44 w-full bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 sm:h-52">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full opacity-35"
          aria-hidden="true"
        >
          <path
            d="M 0 65 Q 35 45, 58 55 T 100 35"
            fill="none"
            stroke="#34D399"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
          <path
            d="M 15 88 Q 42 58, 72 48 T 95 18"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="0.45"
          />
          <text x="12" y="84" fill="#94A3B8" fontSize="4.2" fontWeight="700">
            FOSHAN (Lecong · Chancheng)
          </text>
          <text x="52" y="20" fill="#A7F3D0" fontSize="4.2" fontWeight="700">
            GUANGZHOU (Baiyun · Yuexiu · Pazhou)
          </text>
        </svg>

        {clusters.map((node) => {
          const { x, y } = projectPoint(node.center.lat, node.center.lng);
          const isSelected = activeClusterId === node.clusterId;
          return (
            <button
              key={`pin-${node.clusterId}`}
              type="button"
              onClick={() => onSelectCluster?.(node.clusterId)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 text-[10px] font-extrabold shadow-md transition hover:scale-110 sm:px-2.5 sm:py-1 sm:text-xs ${
                isSelected
                  ? 'z-20 border-white bg-amber-400 text-slate-950 ring-4 ring-amber-400/40'
                  : 'z-10 border-emerald-200 bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
              title={node.markers.map((m) => m.title).join(', ')}
            >
              {node.isCluster ? `${node.count}` : '●'}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3 sm:gap-3 sm:p-4">
        {clusters.map((node) => {
          const isSelected = activeClusterId === node.clusterId;
          return (
            <div
              key={node.clusterId}
              data-cluster={node.isCluster ? 'true' : 'false'}
              data-marker={node.markers[0]?.slug ?? node.clusterId}
              onClick={() => onSelectCluster?.(node.clusterId)}
              className={`cursor-pointer rounded-xl border p-2.5 text-[11px] transition sm:p-3 sm:text-xs ${
                isSelected
                  ? 'border-amber-400 bg-amber-50/70 ring-1 ring-amber-300'
                  : 'border-slate-200 bg-slate-50/70 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-bold text-slate-900">
                <span className="truncate">
                  {node.isCluster
                    ? `Cluster (${node.count})`
                    : node.markers[0]?.title ?? 'Lieu'}
                </span>
                <span className="shrink-0 rounded-full bg-emerald-900 px-1.5 py-0.5 text-[9px] text-white sm:text-[10px]">
                  {node.count}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                {node.center.lat.toFixed(3)}, {node.center.lng.toFixed(3)}
              </p>
              <ul className="mt-1 space-y-0.5">
                {node.markers.slice(0, 2).map((m) => (
                  <li key={m.id} className="truncate">
                    <a
                      href={`/${locale}/places/${m.slug}`}
                      className="font-medium text-emerald-800 hover:underline"
                    >
                      {m.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function EmptySearchState({
  locale = 'fr',
  reformulations,
  onSelectQuery
}: {
  locale?: SupportedLocale;
  reformulations: ReadonlyArray<{ label: string; query: string }>;
  onSelectQuery?: (query: string) => void;
}) {
  const dict = getDictionary(locale);
  return (
    <section
      data-testid="empty-search-state"
      className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center sm:p-10"
    >
      <h2 className="text-base font-bold text-slate-900 sm:text-lg">
        {dict.common.emptySearchTitle}
      </h2>
      <p className="mt-1 text-xs text-slate-600 sm:text-sm">{dict.common.emptySearchHint}</p>
      {reformulations.length > 0 ? (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {reformulations.map((sug) =>
            onSelectQuery ? (
              <button
                key={sug.query}
                type="button"
                onClick={() => onSelectQuery(sug.query)}
                className="rounded-full border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {sug.label}
              </button>
            ) : (
              <a
                key={sug.query}
                href={`/${locale}?q=${encodeURIComponent(sug.query)}`}
                className="rounded-full border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {sug.label}
              </a>
            )
          )}
        </div>
      ) : null}
    </section>
  );
}

export function ListingSummaryCard({
  listing,
  locale = 'fr',
  href,
  isOpenNow,
  isSaved,
  onToggleSave
}: {
  listing: ListingPublicSummary;
  locale?: SupportedLocale;
  href: string;
  isOpenNow?: boolean;
  isSaved?: boolean;
  onToggleSave?: (listingId: string) => void;
}) {
  const dict = getDictionary(locale);
  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-600 hover:shadow-md sm:p-5">
      <div>
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <TrustBadge trustLevel={listing.trustLevel} locale={locale} compact />
            {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
          </div>
          {onToggleSave ? (
            <button
              type="button"
              onClick={() => onToggleSave(listing.id)}
              aria-label={isSaved ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              className={`shrink-0 rounded-full border p-1 text-xs transition sm:px-2 sm:py-1 ${
                isSaved
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-rose-200 hover:text-rose-500'
              }`}
            >
              {isSaved ? '♥' : '♡'}
            </button>
          ) : null}
        </div>

        <h3 className="mt-2 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900 group-hover:text-emerald-900 sm:mt-3 sm:text-base">
          <a
            href={href}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {listing.title}
          </a>
        </h3>

        <p className="mt-1 truncate text-[10px] font-medium text-slate-500 sm:text-xs">
          {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {listing.districtName}
          {listing.distanceMeters !== undefined
            ? ` · ${(listing.distanceMeters / 1000).toFixed(1)} km`
            : ''}
        </p>

        <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600 sm:mt-2 sm:line-clamp-3 sm:text-sm">
          {listing.summary}
        </p>

        <div className="mt-2 flex flex-wrap gap-1 sm:mt-3 sm:gap-1.5">
          {listing.servicesTags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="max-w-full truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 sm:px-2 sm:text-xs"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500 sm:mt-4 sm:pt-3 sm:text-xs">
        <span className="truncate font-medium">
          {listing.spokenLanguages.slice(0, 3).join('·').toUpperCase()}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          {isOpenNow !== undefined ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold sm:text-[10px] ${
                isOpenNow ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isOpenNow ? 'bg-emerald-500' : 'bg-slate-400'}`}
              />
              <span className="hidden sm:inline">
                {isOpenNow ? dict.common.openNow : dict.common.closedNow}
              </span>
            </span>
          ) : null}
          {listing.lastCheckedAt ? (
            <span className="hidden sm:inline">
              {formatLocalizedDate(listing.lastCheckedAt, locale)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
