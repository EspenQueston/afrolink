'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import { ListingSummaryCard } from '@afrolink/ui-web';
import { LiveDistanceBadge } from '@/components/live-distance-badge';
import { appHomePath } from '@/lib/app-links';

const TABS: Array<{ key: 'all' | InitialCategoryKey; fr: string; en: string }> = [
  { key: 'all', fr: 'Tous', en: 'All' },
  { key: 'markets', fr: 'Marchés', en: 'Markets' },
  { key: 'freight', fr: 'Fret & Cargo', en: 'Freight' },
  { key: 'sourcing', fr: 'Sourcing', en: 'Sourcing' },
  { key: 'hotels', fr: 'Hôtels', en: 'Hotels' },
  { key: 'restaurants', fr: 'Restaurants', en: 'Restaurants' }
];

export function HomeFeaturedShowcase({
  locale,
  listings
}: {
  locale: PublicLocale;
  listings: ListingPublicSummary[];
}) {
  const isEn = locale === 'en';
  const [activeTab, setActiveTab] = useState<'all' | InitialCategoryKey>('all');

  const visible = useMemo(() => {
    const filtered =
      activeTab === 'all'
        ? listings
        : listings.filter((item) => item.categoryKey === activeTab);
    return filtered.slice(0, 8);
  }, [listings, activeTab]);

  return (
    <section className="bg-[#F3F5EE] dark:bg-[#0A1A14]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
            {isEn ? 'Verified places' : 'Adresses vérifiées'}
          </h2>
          <Link
            href={
              activeTab === 'all'
                ? appHomePath(locale)
                : `${appHomePath(locale)}?category=${encodeURIComponent(activeTab)}`
            }
            className="text-xs font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399] sm:text-sm"
          >
            {isEn ? 'View all →' : 'Tout voir →'}
          </Link>
        </div>

        {/* Instant Interactive Category Filter Tabs */}
        <div className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'border border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F3F6F1]'
                }`}
              >
                {isEn ? tab.en : tab.fr}
              </button>
            );
          })}
        </div>

        <div data-deal-grid="true" className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          {visible.map((item) => (
            <div key={item.id} className="relative">
              <ListingSummaryCard
                listing={item}
                locale={locale}
                href={`/${locale}/places/${item.slug}`}
              />
              <div className="pointer-events-none absolute right-2 top-2 z-10">
                <LiveDistanceBadge coords={item.coordinatesWgs84} locale={locale} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
