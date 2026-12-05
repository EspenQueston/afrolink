'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { getListingMedia } from '@afrolink/config/media';
import type { SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { Icon } from '@afrolink/ui-web';
import { formatDistanceLabel } from '@afrolink/utils';

const CAT_LABELS: Record<'fr' | 'en', Record<string, string>> = {
  fr: {
    all: 'Tous',
    freight: 'Fret',
    sourcing: 'Sourcing',
    interpreters: 'Interprètes',
    hotels: 'Hôtels',
    offices: 'Bureaux',
    business_services: 'Conseil'
  },
  en: {
    all: 'All',
    freight: 'Freight',
    sourcing: 'Sourcing',
    interpreters: 'Interpreters',
    hotels: 'Hotels',
    offices: 'Offices',
    business_services: 'Advisory'
  }
};

const VERIFIED_LEVELS = new Set(['identity_checked', 'location_checked', 'performance_observed']);

export function PlaceNearbyProviders({
  locale,
  providers
}: {
  locale: SupportedLocale;
  providers: readonly ListingPublicSummary[];
}) {
  const isEn = locale === 'en';
  const [activeCat, setActiveCat] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);

  const availableCats = useMemo(() => {
    const set = new Set<string>();
    providers.forEach((p) => set.add(p.categoryKey));
    return Array.from(set);
  }, [providers]);

  const filtered = useMemo(
    () => (activeCat === 'all' ? providers : providers.filter((p) => p.categoryKey === activeCat)),
    [providers, activeCat]
  );

  if (providers.length === 0) return null;
  const labels = isEn ? CAT_LABELS.en : CAT_LABELS.fr;
  const displayed = showAll ? filtered : filtered.slice(0, 2);

  return (
    <section
      aria-label={isEn ? 'Nearby Service Providers' : 'Prestataires à proximité'}
      className="min-w-0 overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5"
    >
      {/* Clean single-line header: Title + compact View All trigger */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-base">
          {isEn ? 'Nearby Service Providers' : 'Prestataires à proximité'}
        </h2>

        {filtered.length > 2 ? (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="shrink-0 rounded-full border border-[#064E3B]/20 bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
          >
            {showAll
              ? isEn
                ? 'Show less'
                : 'Réduire'
              : isEn
                ? `See all (${filtered.length})`
                : `Tout (${filtered.length})`}
          </button>
        ) : null}
      </div>

      {/* Space-optimized single-row horizontal category tabs (never wraps into 2 rows) */}
      {availableCats.length > 1 ? (
        <div className="mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(['all', ...availableCats] as const).map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCat(cat);
                  setShowAll(false);
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'bg-[#064E3B] text-white'
                    : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {labels[cat] ?? cat}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* One-line, two-column grid on mobile (clean 2 cards side-by-side, zero horizontal scrollbar) */}
      <div data-deal-grid="true" className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3">
        {displayed.map((p) => {
          const media = getListingMedia(p.categoryKey, p.slug);
          const dist =
            typeof p.distanceMeters === 'number'
              ? formatDistanceLabel(p.distanceMeters, isEn ? 'en' : 'fr')
              : null;
          const isVerified = VERIFIED_LEVELS.has(p.trustLevel);

          return (
            <Link
              key={p.id}
              href={`/${locale}/places/${p.slug}`}
              data-deal-card="true"
              className="afl-card-interactive group min-w-0 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 transition hover:border-[#064E3B] hover:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399]"
            >
              <div className="relative h-24 w-full overflow-hidden bg-[#0B1F17] sm:h-28">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={media.imageUrl}
                  alt={p.commonName ?? p.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2 top-2 rounded-md bg-[#0B1F17]/80 px-1.5 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
                  {labels[p.categoryKey] ?? p.categoryKey}
                </span>
                {dist ? (
                  <span className="absolute bottom-2 right-2 rounded-md bg-[#064E3B]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#F59E0B]">
                    {dist}
                  </span>
                ) : null}
              </div>

              <div className="p-2.5">
                <p
                  title={p.commonName ?? p.title}
                  className="truncate text-xs font-black text-[#0B1F17] group-hover:text-[#064E3B] dark:text-[#F3F6F1] dark:group-hover:text-[#34D399]"
                >
                  {p.commonName ?? p.title}
                </p>
                <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-bold">
                  <span className="inline-flex min-w-0 items-center gap-1 truncate text-[#064E3B] dark:text-[#34D399]">
                    <Icon name="check" className="h-3 w-3 shrink-0" />
                    <span className="truncate">
                      {isVerified
                        ? isEn
                          ? 'Verified'
                          : 'Vérifié'
                        : isEn
                          ? 'Listed'
                          : 'Référencé'}
                    </span>
                  </span>
                  {typeof p.averageScore === 'number' ? (
                    <span className="shrink-0 text-[#B45309] dark:text-[#F59E0B]">
                      ★ {p.averageScore.toFixed(1)}
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
