'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { getListingMedia } from '@afrolink/config/media';
import type { SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { TrustBadge } from '@afrolink/ui-web';
import { formatDistanceLabel } from '@afrolink/utils';

const CAT_PILL_LABELS: Record<'fr' | 'en', Record<string, string>> = {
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

export function PlaceNearbyProviders({
  locale,
  providers
}: {
  locale: SupportedLocale;
  providers: readonly ListingPublicSummary[];
}) {
  const isEn = locale === 'en';
  const [activeCat, setActiveCat] = useState<string>('all');

  const availableCats = useMemo(() => {
    const set = new Set<string>();
    providers.forEach((p) => set.add(p.categoryKey));
    return Array.from(set);
  }, [providers]);

  const visible = useMemo(
    () => (activeCat === 'all' ? providers : providers.filter((p) => p.categoryKey === activeCat)),
    [providers, activeCat]
  );

  if (providers.length === 0) return null;
  const labels = isEn ? CAT_PILL_LABELS.en : CAT_PILL_LABELS.fr;

  return (
    <section
      aria-label={isEn ? 'Nearby verified support' : 'Prestataires vérifiés à proximité'}
      className="min-w-0 overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Verified Local Support' : 'Support local vérifié'}
          </p>
          <h2 className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-base">
            {isEn ? 'Nearby Service Providers' : 'Prestataires à proximité'}
          </h2>
        </div>

        {availableCats.length > 1 ? (
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...availableCats] as const).map((cat) => {
              const active = activeCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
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
      </div>

      {/* Horizontal snap strip on mobile, clean 2-col cards on tablet/desktop */}
      <div className="mt-3.5 flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
        {visible.map((p) => {
          const media = getListingMedia(p.categoryKey, p.slug);
          const dist =
            typeof p.distanceMeters === 'number'
              ? formatDistanceLabel(p.distanceMeters, isEn ? 'en' : 'fr')
              : null;
          return (
            <Link
              key={p.id}
              href={`/${locale}/places/${p.slug}`}
              className="group flex w-64 shrink-0 items-center gap-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-2.5 transition hover:border-[#064E3B] hover:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399] sm:w-auto"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={media.imageUrl}
                alt={p.commonName ?? p.title}
                className="h-16 w-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md bg-[#064E3B]/10 px-1.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                    {labels[p.categoryKey] ?? p.categoryKey}
                  </span>
                  {dist ? (
                    <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                      · {dist}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-xs font-black text-[#0B1F17] group-hover:text-[#064E3B] dark:text-[#F3F6F1] dark:group-hover:text-[#34D399]">
                  {p.commonName ?? p.title}
                </p>
                <div className="mt-1">
                  <TrustBadge trustLevel={p.trustLevel} locale={locale} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
