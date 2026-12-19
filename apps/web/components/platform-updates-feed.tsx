'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { formatCityLabel } from '@afrolink/config/guangdong';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export interface PlatformUpdateFeedItem {
  id: string;
  kind: 'platform' | 'listing';
  category: string;
  titleFr: string;
  titleEn: string;
  summaryFr: string;
  summaryEn: string;
  href: string;
  mobileHref: string;
  cityCode: string | null;
  createdAt: string;
  expiresAfterDays: number;
  isArchived: boolean;
}

const PERIOD_OPTIONS = [3, 7, 14, 30] as const;

const CATEGORY_OPTIONS = [
  { key: 'all', fr: 'Tout', en: 'All' },
  { key: 'platform', fr: 'Plateforme', en: 'Platform' },
  { key: 'freight', fr: 'Fret & Cargo', en: 'Freight' },
  { key: 'hotels', fr: 'Hôtels', en: 'Hotels' },
  { key: 'markets', fr: 'Marchés', en: 'Markets' },
  { key: 'restaurants', fr: 'Restaurants', en: 'Restaurants' },
  { key: 'sourcing', fr: 'Sourcing', en: 'Sourcing' },
  { key: 'interpreters', fr: 'Interprètes', en: 'Interpreters' }
] as const;

function formatDateTime(iso: string, isEn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dateStr = d.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
    day: '2-digit',
    month: 'short'
  });
  const timeStr = d.toLocaleTimeString(isEn ? 'en-US' : 'fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return `${dateStr} · ${timeStr}`;
}

function categoryBadgeLabel(cat: string, isEn: boolean): string {
  const found = CATEGORY_OPTIONS.find((c) => c.key === cat);
  return found ? (isEn ? found.en : found.fr) : cat;
}

export function PlatformUpdatesFeed({
  locale,
  initialItems
}: {
  locale: PublicLocale;
  initialItems: PlatformUpdateFeedItem[];
}) {
  const isEn = locale === 'en';
  const [days, setDays] = useState<(typeof PERIOD_OPTIONS)[number]>(7);
  const [category, setCategory] = useState<string>('all');
  const [items, setItems] = useState<PlatformUpdateFeedItem[]>(initialItems);
  const [loading, setLoading] = useState(false);

  const fetchFeed = useCallback(async (nextDays: number, nextCat: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/announcements?mode=feed&days=${nextDays}&category=${encodeURIComponent(nextCat)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as { items?: PlatformUpdateFeedItem[] };
        setItems(data.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (days === 7 && category === 'all') return;
    void fetchFeed(days, category);
  }, [days, category, fetchFeed]);

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#064E3B] text-[#F59E0B]">
            <Icon name="bell" className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
              {isEn ? 'What’s New' : 'Nouveautés'}
            </h1>
            <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn
                ? `Active 7d · History up to 30d (${items.length})`
                : `Actives 7j · Historique max 30j (${items.length})`}
            </p>
          </div>
        </div>

        {/* Period Filter (Max 30 Days) */}
        <div className="flex items-center gap-1 rounded-full border border-[#E2E7DC] bg-white p-1 dark:border-[#223D32] dark:bg-[#0D2119]">
          {PERIOD_OPTIONS.map((d) => {
            const active = days === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? 'bg-[#064E3B] text-white'
                    : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
                }`}
              >
                {d}
                {isEn ? 'd' : 'j'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Line Category Pills (PWA Mobile & Desktop) */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {CATEGORY_OPTIONS.map((cat) => {
          const active = category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategory(cat.key)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                active
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B]/40 dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#C2D1C9]'
              }`}
            >
              {isEn ? cat.en : cat.fr}
            </button>
          );
        })}
      </div>

      {/* Adaptive Feed: 1-col compact list on Mobile/PWA, 2-col tablet, 3-col Desktop */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2E7DC] bg-white p-6 text-center text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#8FA49A]">
          {isEn
            ? `No updates in the last ${days} days.`
            : `Aucune nouveauté sur les ${days} derniers jours.`}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}
        >
          {items.map((item) => {
            const targetHref = `/${locale}${item.href.startsWith('/') ? item.href : `/${item.href}`}`;
            return (
              <Link
                key={item.id}
                href={targetHref}
                className="group flex flex-col justify-between rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:hover:border-[#34D399]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        item.kind === 'platform'
                          ? 'bg-[#064E3B] text-[#F59E0B]'
                          : 'bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/30 dark:text-[#34D399]'
                      }`}
                    >
                      {categoryBadgeLabel(item.category, isEn)}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      {formatDateTime(item.createdAt, isEn)}
                    </span>
                  </div>

                  <h2 className="line-clamp-2 text-sm font-black text-[#0B1F17] group-hover:text-[#064E3B] dark:text-white dark:group-hover:text-[#34D399]">
                    {isEn ? item.titleEn : item.titleFr}
                  </h2>
                  <p className="line-clamp-2 text-xs leading-snug text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? item.summaryEn : item.summaryFr}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#F3F5EE] pt-2 text-[11px] dark:border-[#223D32]">
                  <span className="font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {item.cityCode
                      ? formatCityLabel(item.cityCode)
                      : item.isArchived
                        ? isEn
                          ? 'Archive'
                          : 'Ancienne'
                        : isEn
                          ? 'New'
                          : 'Récent'}
                  </span>
                  <span className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? 'Open →' : 'Voir →'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
