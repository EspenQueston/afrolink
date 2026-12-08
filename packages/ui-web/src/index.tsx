import React from 'react';
import { designTokens } from '@afrolink/config';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary, TrustLevel } from '@afrolink/schemas';
import { getListingMedia } from './media';

export * from './media';

export type IconName =
  | 'markets'
  | 'freight'
  | 'sourcing'
  | 'interpreters'
  | 'hotels'
  | 'offices'
  | 'restaurants'
  | 'business_services'
  | 'search'
  | 'map'
  | 'grid'
  | 'heart'
  | 'heartFilled'
  | 'bell'
  | 'phone'
  | 'compass'
  | 'book'
  | 'plus'
  | 'user'
  | 'briefcase'
  | 'car'
  | 'check'
  | 'clock'
  | 'pin'
  | 'wifiOff'
  | 'arrowLeft'
  | 'external'
  | 'download'
  | 'share'
  | 'sliders'
  | 'x';

export function Icon({
  name,
  className = 'h-4 w-4'
}: {
  name: IconName;
  className?: string;
}) {
  const base = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const
  };

  switch (name) {
    case 'markets':
      return (
        <svg {...base}>
          <path d="M3 9l1.5-5h15L21 9" />
          <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
          <path d="M5 12v8h14v-8" />
        </svg>
      );
    case 'freight':
      return (
        <svg {...base}>
          <path d="M2 20c2 0 3-1 5-1s3 1 5 1 3-1 5-1 3 1 5 1" />
          <path d="M4 16l-1-5h18l-1 5" />
          <path d="M7 11V6h10v5" />
          <path d="M12 6V3" />
        </svg>
      );
    case 'sourcing':
      return (
        <svg {...base}>
          <path d="M12 2L3 7l9 5 9-5-9-5z" />
          <path d="M3 17l9 5 9-5" />
          <path d="M3 12l9 5 9-5" />
        </svg>
      );
    case 'interpreters':
      return (
        <svg {...base}>
          <path d="M4 5h7" />
          <path d="M7.5 3v2" />
          <path d="M5 12c2.5-1.5 4-4 4.5-7" />
          <path d="M6 8c1 1.5 2.5 3 4 4" />
          <path d="M13 20l4-10 4 10" />
          <path d="M14.5 16.5h5" />
        </svg>
      );
    case 'hotels':
      return (
        <svg {...base}>
          <path d="M3 20V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14" />
          <path d="M3 15h18" />
          <path d="M7 11h3" />
          <path d="M14 11h3" />
        </svg>
      );
    case 'offices':
      return (
        <svg {...base}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1" />
        </svg>
      );
    case 'restaurants':
      return (
        <svg {...base}>
          <path d="M7 3v8a2 2 0 0 0 2 2v8" />
          <path d="M5 3v5m4-5v5" />
          <path d="M16 3v18" />
          <path d="M16 3c2.5 0 4 2.5 4 6s-1.5 5-4 5" />
        </svg>
      );
    case 'business_services':
      return (
        <svg {...base}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          <path d="M3 12h18" />
        </svg>
      );
    case 'search':
      return (
        <svg {...base}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
      );
    case 'map':
      return (
        <svg {...base}>
          <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
          <path d="M9 4v14m6-12v14" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...base}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...base}>
          <path d="M12 20s-7-4.5-9-8.5C1.5 8 4 5 7 5c1.8 0 3.3 1 5 2.8C13.7 6 15.2 5 17 5c3 0 5.5 3 4 6.5-2 4-9 8.5-9 8.5z" />
        </svg>
      );
    case 'heartFilled':
      return (
        <svg {...base} fill="currentColor">
          <path d="M12 20s-7-4.5-9-8.5C1.5 8 4 5 7 5c1.8 0 3.3 1 5 2.8C13.7 6 15.2 5 17 5c3 0 5.5 3 4 6.5-2 4-9 8.5-9 8.5z" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...base}>
          <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...base}>
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <path d="M11 18h2" />
        </svg>
      );
    case 'compass':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
        </svg>
      );
    case 'book':
      return (
        <svg {...base}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5v-12z" />
          <path d="M8 7h8M8 11h5" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...base}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'user':
      return (
        <svg {...base}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg {...base}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case 'car':
      return (
        <svg {...base}>
          <path d="M5 11l2-5h10l2 5" />
          <rect x="3" y="11" width="18" height="6" rx="2" />
          <circle cx="7.5" cy="17" r="1.5" />
          <circle cx="16.5" cy="17" r="1.5" />
        </svg>
      );
    case 'check':
      return (
        <svg {...base}>
          <path d="M5 13l4 4L19 7" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...base}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'pin':
      return (
        <svg {...base}>
          <path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case 'wifiOff':
      return (
        <svg {...base}>
          <path d="M2 2l20 20" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <path d="M5 12.5a10 10 0 0 1 5.2-2.4" />
          <path d="M15.8 10.6a10 10 0 0 1 3.2 1.9" />
        </svg>
      );
    case 'arrowLeft':
      return (
        <svg {...base}>
          <path d="M19 12H5m6-6l-6 6 6 6" />
        </svg>
      );
    case 'external':
      return (
        <svg {...base}>
          <path d="M14 4h6v6M10 14L20 4M19 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6" />
        </svg>
      );
    case 'download':
      return (
        <svg {...base}>
          <path d="M12 4v11m0 0l-4-4m4 4l4-4" />
          <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
        </svg>
      );
    case 'share':
      return (
        <svg {...base}>
          <path d="M12 15V4m0 0l-4 4m4-4l4 4" />
          <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...base}>
          <path d="M4 6h16M4 12h16M4 18h16" />
          <circle cx="9" cy="6" r="2" fill="currentColor" />
          <circle cx="15" cy="12" r="2" fill="currentColor" />
          <circle cx="10" cy="18" r="2" fill="currentColor" />
        </svg>
      );
    case 'x':
      return (
        <svg {...base}>
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      );
  }
}

export function categoryToIcon(categoryKey: string): IconName {
  switch (categoryKey) {
    case 'markets':
    case 'freight':
    case 'sourcing':
    case 'interpreters':
    case 'hotels':
    case 'offices':
    case 'restaurants':
    case 'business_services':
      return categoryKey;
    default:
      return 'markets';
  }
}

const COMPACT_TRUST: Record<'fr' | 'en', Record<TrustLevel, string>> = {
  fr: {
    unclaimed: 'Public',
    claimed: 'Revendiqué',
    identity_checked: 'Vérifié',
    location_checked: 'Sur site',
    performance_observed: 'Top fiable',
    expired: 'À revoir',
    suspended: 'Suspendu'
  },
  en: {
    unclaimed: 'Public',
    claimed: 'Claimed',
    identity_checked: 'Verified',
    location_checked: 'Site checked',
    performance_observed: 'Top rated',
    expired: 'Expired',
    suspended: 'Suspended'
  }
};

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
  const shortTable = locale === 'en' ? COMPACT_TRUST.en : COMPACT_TRUST.fr;
  const label = compact ? shortTable[trustLevel] : dict.trust[trustLevel];
  // "Tampon" style: strong 2px outline, check icon on verified levels (see tokens.ts).
  return (
    <span
      data-trust-level={trustLevel}
      style={{
        backgroundColor: palette.bg,
        color: palette.fg,
        borderColor: palette.border,
        borderStyle: palette.borderStyle
      }}
      className={`inline-flex max-w-full items-center gap-1 truncate rounded-md border-2 font-bold ${
        compact ? 'px-1.5 py-px text-[10px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      {palette.check ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
          fill="none"
          stroke={palette.check}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8.5 6.5 12 13 4.5" />
        </svg>
      ) : null}
      <span className="truncate">{label}</span>
    </span>
  );
}

export function SponsoredBadge({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border, borderStyle } = designTokens.colors.sponsored;
  // Dashed gold outline, never filled: sponsoring must not look like a trust level.
  return (
    <span
      data-sponsored-badge="true"
      style={{ backgroundColor: bg, color: fg, borderColor: border, borderStyle }}
      className="inline-flex items-center rounded border-[1.5px] px-1.5 py-px text-[9px] font-extrabold uppercase tracking-[0.12em]"
    >
      {dict.common.sponsoredLabel}
    </span>
  );
}

export function DriverAddressCard({
  addressZh,
  addressTranslated,
  nearestMetroOrLandmark,
  locale = 'fr',
  mapHref,
  mapAppLabel
}: {
  addressZh: string;
  addressTranslated: string;
  nearestMetroOrLandmark?: string | null;
  locale?: SupportedLocale;
  mapHref?: string;
  mapAppLabel?: string;
}) {
  const dict = getDictionary(locale);
  const body = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
          <Icon name="car" className="h-3.5 w-3.5" />
          <span>{dict.common.showToDriver}</span>
        </div>
        {mapHref ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white">
            <Icon name="pin" className="h-3 w-3 text-[#F59E0B]" />
            <span>
              {mapAppLabel
                ? `${locale === 'en' ? 'Open in' : 'Ouvrir dans'} ${mapAppLabel}`
                : locale === 'en'
                  ? 'Open in Maps'
                  : 'Ouvrir dans Maps'}
            </span>
            <Icon name="external" className="h-3 w-3" />
          </span>
        ) : null}
      </div>
      <p lang="zh-CN" className="mt-2 text-lg font-extrabold tracking-wide text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl">
        {addressZh}
      </p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">{addressTranslated}</p>
      {nearestMetroOrLandmark ? (
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#064E3B] ring-1 ring-[#E2E7DC] dark:bg-[#0B1F17] dark:text-emerald-300 dark:ring-[#223D32]">
          <Icon name="pin" className="h-3 w-3" />
          <span>{nearestMetroOrLandmark}</span>
        </p>
      ) : null}
    </>
  );

  if (mapHref) {
    return (
      <section aria-label={dict.common.showToDriver}>
        <a
          href={mapHref}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-2xl border-2 border-[#064E3B] bg-[#F3F5EE] p-4 shadow-md transition hover:shadow-lg dark:border-[#10B981] dark:bg-[#0B1F17] sm:p-5"
        >
          {body}
        </a>
      </section>
    );
  }

  return (
    <section
      aria-label={dict.common.showToDriver}
      className="rounded-2xl border-2 border-[#064E3B] bg-[#F3F5EE] p-4 shadow-md dark:border-[#10B981] dark:bg-[#0B1F17] sm:p-5"
    >
      {body}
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
  const projectPoint = (lat: number, lng: number) => {
    const x = Math.min(92, Math.max(8, ((lng - 113.02) / (113.42 - 113.02)) * 84 + 8));
    const y = Math.min(84, Math.max(16, (1 - (lat - 22.9) / (23.25 - 22.9)) * 68 + 16));
    return { x, y };
  };

  return (
    <section
      role="region"
      aria-label={locale === 'en' ? 'Guangzhou & Foshan map' : 'Carte Guangzhou & Foshan'}
      data-testid="catalog-map"
      className="overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white"
    >
      <div className="relative h-44 w-full bg-[#0B1F17] sm:h-52">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full opacity-40"
          aria-hidden="true"
        >
          <path
            d="M 0 68 Q 36 48, 60 56 T 100 34"
            fill="none"
            stroke="#064E3B"
            strokeWidth="1.2"
          />
          <path
            d="M 14 86 Q 44 58, 74 46 T 96 18"
            fill="none"
            stroke="#D97706"
            strokeWidth="0.55"
            strokeDasharray="2 2"
          />
          <text x="8" y="88" fill="#8E9A93" fontSize="3.8" fontWeight="600">
            FOSHAN
          </text>
          <text x="64" y="16" fill="#E2E7DC" fontSize="3.8" fontWeight="600">
            GUANGZHOU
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
              className={`absolute flex h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border px-2 text-[11px] font-bold shadow-md transition hover:scale-105 ${
                isSelected
                  ? 'z-20 border-white bg-[#F59E0B] text-[#0B1F17] ring-4 ring-[#F59E0B]/30'
                  : 'z-10 border-white/80 bg-[#064E3B] text-white hover:bg-[#047857]'
              }`}
              title={node.markers.map((m) => m.title).join(', ')}
            >
              {node.count}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2 overflow-x-auto p-2.5 sm:grid sm:grid-cols-3 sm:p-3">
        {clusters.map((node) => {
          const isSelected = activeClusterId === node.clusterId;
          return (
            <div
              key={node.clusterId}
              data-cluster={node.isCluster ? 'true' : 'false'}
              data-marker={node.markers[0]?.slug ?? node.clusterId}
              onClick={() => onSelectCluster?.(node.clusterId)}
              className={`min-w-[160px] shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-xs transition sm:min-w-0 ${
                isSelected
                  ? 'border-[#D97706] bg-[#FEF3C7]/50'
                  : 'border-[#E2E7DC] bg-[#F3F5EE]/60 hover:border-[#064E3B]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <a
                  href={`/${locale}/places/${node.markers[0]?.slug ?? ''}`}
                  onClick={(e) => e.stopPropagation()}
                  className="truncate font-semibold text-[#0B1F17] hover:text-[#064E3B]"
                >
                  {node.isCluster ? `${node.count} lieux` : node.markers[0]?.title ?? 'Lieu'}
                </a>
                <span className="shrink-0 rounded-full bg-[#064E3B] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {node.count}
                </span>
              </div>
              {node.isCluster && node.markers[0] ? (
                <p className="mt-0.5 truncate text-[11px] text-slate-500">
                  {node.markers[0].title}
                </p>
              ) : null}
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
      className="rounded-2xl border border-[#E2E7DC] bg-white p-8 text-center"
    >
      <h2 className="text-sm font-bold text-[#0B1F17] sm:text-base">{dict.common.emptySearchTitle}</h2>
      {reformulations.length > 0 ? (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {reformulations.map((sug) =>
            onSelectQuery ? (
              <button
                key={sug.query}
                type="button"
                onClick={() => onSelectQuery(sug.query)}
                className="rounded-full border border-[#064E3B] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#064E3B] hover:text-white"
              >
                {sug.label}
              </button>
            ) : (
              <a
                key={sug.query}
                href={`/${locale}?q=${encodeURIComponent(sug.query)}`}
                className="rounded-full border border-[#064E3B] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-[#064E3B] hover:text-white"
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

const CATEGORY_LABELS: Record<string, { fr: string; en: string; dark?: boolean }> = {
  markets: { fr: 'Marché', en: 'Market' },
  freight: { fr: 'Fret', en: 'Freight', dark: true },
  sourcing: { fr: 'Sourcing', en: 'Sourcing' },
  interpreters: { fr: 'Interprète', en: 'Interpreter', dark: true },
  hotels: { fr: 'Hôtel', en: 'Hotel' },
  offices: { fr: 'Bureau', en: 'Office', dark: true },
  restaurants: { fr: 'Table', en: 'Dining' },
  business_services: { fr: 'Conseil', en: 'Advisory', dark: true }
};

export function MediaPreviewBanner({
  imageUrl,
  videoUrl,
  alt,
  badge,
  heightClass = 'h-48 sm:h-64'
}: {
  imageUrl: string;
  videoUrl: string;
  alt: string;
  badge?: string;
  heightClass?: string;
}) {
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-[#0B1F17] ${heightClass}`}>
      <video
        autoPlay
        muted
        loop
        playsInline
        poster={imageUrl}
        aria-label={alt}
        className="h-full w-full object-cover"
      >
        <source src={videoUrl} type="video/mp4" />
      </video>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/75 via-[#0B1F17]/15 to-transparent" />
      {badge ? (
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#0B1F17]/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
          <span>{badge}</span>
        </span>
      ) : null}
    </div>
  );
}

const CITY_NAMES: Record<string, string> = {
  guangzhou: 'Guangzhou',
  foshan: 'Foshan',
  shenzhen: 'Shenzhen',
  dongguan: 'Dongguan',
  zhongshan: 'Zhongshan',
  zhaoqing: 'Zhaoqing'
};

export function ListingSummaryCard({
  listing,
  locale = 'fr',
  href,
  isOpenNow,
  isSaved,
  onToggleSave,
  mapHref,
  mapAppLabel,
  onAddressClick
}: {
  listing: ListingPublicSummary;
  locale?: SupportedLocale;
  href: string;
  isOpenNow?: boolean;
  isSaved?: boolean;
  onToggleSave?: (listingId: string) => void;
  mapHref?: string;
  mapAppLabel?: string;
  onAddressClick?: (listing: ListingPublicSummary, event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const dict = getDictionary(locale);
  const meta = CATEGORY_LABELS[listing.categoryKey] ?? CATEGORY_LABELS.markets!;
  const media = getListingMedia(listing.categoryKey, listing.slug);
  const iconName = categoryToIcon(listing.categoryKey);
  const priceLabel = listing.priceBand ? '$'.repeat(listing.priceBand) : null;
  const navPoint = listing.coordinatesGcj02 ?? listing.coordinatesWgs84;
  const resolvedMapHref =
    mapHref ??
    `https://uri.amap.com/marker?position=${navPoint.lng},${navPoint.lat}&name=${encodeURIComponent(`${listing.officialName} (${listing.addressZh})`)}&coordinate=gaode&callnative=1`;

  return (
    <article
      data-deal-card="true"
      className="afl-card-interactive group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F]"
    >
      <div>
        {/* Real Free HD Photography Header with Clean Dark Scrim */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B1F17]">
          <a href={href} tabIndex={-1} className="block h-full w-full">
            <img
              src={media.imageUrl}
              alt={locale === 'en' ? media.altEn : media.altFr}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </a>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/80 via-[#0B1F17]/15 to-[#0B1F17]/30" />

          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1 sm:inset-x-2.5 sm:top-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0B1F17]/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              <Icon name={iconName} className="h-3 w-3 text-[#F59E0B]" />
              <span>{locale === 'en' ? meta.en : meta.fr}</span>
            </span>

            {onToggleSave ? (
              <button
                type="button"
                onClick={() => onToggleSave(listing.id)}
                aria-label={isSaved ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full backdrop-blur-sm transition sm:h-7 sm:w-7 ${
                  isSaved
                    ? 'bg-[#F59E0B] text-[#0B1F17]'
                    : 'bg-[#0B1F17]/65 text-white hover:bg-[#064E3B]'
                }`}
              >
                <Icon name={isSaved ? 'heartFilled' : 'heart'} className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-1">
            <span className="truncate text-[10px] font-semibold text-white">
              {CITY_NAMES[listing.cityCode] ?? listing.cityCode}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {listing.distanceMeters !== undefined ? (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#064E3B]/90 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
                  <Icon name="pin" className="h-2.5 w-2.5 text-[#F59E0B]" />
                  <span>
                    {listing.distanceMeters < 1000
                      ? `${Math.max(10, Math.round(listing.distanceMeters / 10) * 10)} m`
                      : listing.distanceMeters < 10000
                        ? `${(listing.distanceMeters / 1000).toFixed(1).replace('.', locale === 'fr' ? ',' : '.')} km`
                        : `${Math.round(listing.distanceMeters / 1000)} km`}
                  </span>
                </span>
              ) : null}
              {listing.accommodationSummary ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  ¥{listing.accommodationSummary.startingPriceCny}/{locale === 'en' ? 'n' : 'nuit'}
                </span>
              ) : listing.restaurantSummary ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  ¥{listing.restaurantSummary.avgSpendCny}/pers
                </span>
              ) : listing.freightSummary?.startingRateLabel ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  {listing.freightSummary.startingRateLabel}
                </span>
              ) : listing.freightSummary?.startingSeaUsdPerCbm ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  ${listing.freightSummary.startingSeaUsdPerCbm}/CBM
                </span>
              ) : listing.freightSummary?.startingAirUsdPerKg ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  ${listing.freightSummary.startingAirUsdPerKg}/kg
                </span>
              ) : listing.sourcingSummary ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  {listing.sourcingSummary.commissionPercentMin}% · QC ¥{listing.sourcingSummary.qcInspectionFeeCny}
                </span>
              ) : listing.interpreterSummary ? (
                <span className="rounded bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B] backdrop-blur-sm">
                  ¥{listing.interpreterSummary.dailyRateCny}/{locale === 'en' ? 'd' : 'j'}
                </span>
              ) : priceLabel ? (
                <span className="rounded bg-[#0B1F17]/70 px-1.5 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                  {priceLabel}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Scannable, Zero-Clutter Body */}
        <div className="p-2.5 sm:p-3.5">
          <div className="flex flex-wrap items-center gap-1">
            <TrustBadge trustLevel={listing.trustLevel} locale={locale} compact />
            {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
            {listing.accommodationSummary?.foreignGuestRegistration ? (
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#064E3B]">
                {locale === 'en' ? 'Passport OK' : 'Passeport OK'}
              </span>
            ) : null}
            {listing.restaurantSummary?.halalCertified ? (
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#064E3B]">
                ✓ Halal
              </span>
            ) : null}
            {listing.freightSummary?.ddpAvailable ? (
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#064E3B]">
                ✓ DDP
              </span>
            ) : null}
            {listing.sourcingSummary?.factoryAuditAvailable ? (
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#064E3B]">
                ✓ QC Usine
              </span>
            ) : null}
            {listing.interpreterSummary?.languagePairs?.[0] ? (
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#064E3B]">
                {listing.interpreterSummary.languagePairs[0]}
              </span>
            ) : null}
          </div>

          <h3 className="mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-[#0B1F17] group-hover:text-[#064E3B] sm:text-sm">
            <a href={href} className="focus:outline-none">
              {listing.title}
            </a>
          </h3>

          <a
            href={resolvedMapHref}
            target="_blank"
            rel="noopener noreferrer"
            data-address-map-link="true"
            {...(onAddressClick
              ? {
                  onClick: (event: React.MouseEvent<HTMLAnchorElement>) =>
                    onAddressClick(listing, event)
                }
              : {})}
            title={
              locale === 'en'
                ? `Open "${listing.addressTranslated}" in ${mapAppLabel ?? 'Maps'}`
                : `Ouvrir « ${listing.addressTranslated} » dans ${mapAppLabel ?? 'Maps'}`
            }
            className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-transparent bg-[#F3F5EE] px-2 py-1 text-[11px] font-medium text-[#064E3B] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:bg-[#091812] dark:text-emerald-300 dark:hover:border-emerald-400"
          >
            <Icon name="pin" className="h-3 w-3 shrink-0 text-[#B45309] dark:text-[#F59E0B]" />
            <span className="truncate">
              {listing.addressTranslated || listing.districtName}
            </span>
            <Icon name="external" className="ml-auto h-3 w-3 shrink-0 opacity-75" />
          </a>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5 border-t border-[#F3F5EE] px-2 py-2 text-[10px] text-slate-500 dark:border-[#223D32] sm:px-3.5">
        {typeof listing.averageScore === 'number' && (listing.reviewCount ?? 0) > 0 ? (
          <span
            data-listing-score="true"
            className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#92400E] dark:bg-amber-950/60 dark:text-[#F59E0B] sm:gap-1 sm:px-2"
          >
            <span aria-hidden="true" className="text-[#F59E0B]">★</span>
            <span>{listing.averageScore.toFixed(1)}/5</span>
            <span className="hidden font-semibold opacity-80 sm:inline">({listing.reviewCount})</span>
          </span>
        ) : (
          <span className="min-w-0 truncate font-medium text-slate-400 dark:text-[#8FA49A]">
            {listing.districtName}
          </span>
        )}
        {isOpenNow !== undefined ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold ${
              isOpenNow ? 'text-[#064E3B] dark:text-[#34D399]' : 'text-slate-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${isOpenNow ? 'bg-[#064E3B] dark:bg-[#34D399]' : 'bg-slate-300'}`}
            />
            <span className="sm:hidden">
              {isOpenNow ? (locale === 'en' ? 'Open' : 'Ouvert') : locale === 'en' ? 'Closed' : 'Fermé'}
            </span>
            <span className="hidden sm:inline">
              {isOpenNow ? dict.common.openNow : dict.common.closedNow}
            </span>
          </span>
        ) : null}
      </div>
    </article>
  );
}
