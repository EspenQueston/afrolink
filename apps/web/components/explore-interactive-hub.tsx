'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  CatalogClusterMap,
  categoryToIcon,
  EmptySearchState,
  Icon,
  ListingSummaryCard,
  type ClusterMapNode
} from '@afrolink/ui-web';

type ListingItem = ListingPublicSummary & { isOpenNow?: boolean };

interface AutocompleteSuggestion {
  label: string;
  slug?: string;
  type?: string;
}

const CATEGORY_KEYS = [
  'markets',
  'freight',
  'sourcing',
  'interpreters',
  'hotels',
  'offices',
  'restaurants',
  'business_services'
] as const;

const SHORT_CAT_LABELS: Record<'fr' | 'en', Record<(typeof CATEGORY_KEYS)[number], string>> = {
  fr: {
    markets: 'Marchés',
    freight: 'Fret',
    sourcing: 'Sourcing',
    interpreters: 'Interprètes',
    hotels: 'Hôtels',
    offices: 'Bureaux',
    restaurants: 'Tables',
    business_services: 'Conseil'
  },
  en: {
    markets: 'Markets',
    freight: 'Freight',
    sourcing: 'Sourcing',
    interpreters: 'Interpreters',
    hotels: 'Hotels',
    offices: 'Offices',
    restaurants: 'Dining',
    business_services: 'Advisory'
  }
};

function makeIdempotencyKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function ExploreInteractiveHub({
  locale,
  initialItems,
  initialClusters,
  initialReformulations,
  initialTotal,
  initialQuery = '',
  initialCity = '',
  initialCategory = ''
}: {
  locale: SupportedLocale;
  initialItems: ListingItem[];
  initialClusters: ClusterMapNode[];
  initialReformulations: ReadonlyArray<{ label: string; query: string }>;
  initialTotal: number;
  initialQuery?: string;
  initialCity?: string;
  initialCategory?: string;
  supabaseProjectRef?: string | null;
}) {
  const dict = getDictionary(locale);
  const [query, setQuery] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);
  const [category, setCategory] = useState(initialCategory);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'proximity' | 'recently_checked' | 'popular_useful'>('relevance');
  const [nearPoint, setNearPoint] = useState<{ label: string; lat: number; lng: number } | null>(null);
  const [viewMode, setViewMode] = useState<'both' | 'grid' | 'map'>('both');

  const [items, setItems] = useState<ListingItem[]>(initialItems);
  const [clusters, setClusters] = useState<ClusterMapNode[]>(initialClusters);
  const [reformulations, setReformulations] = useState(initialReformulations);
  const [totalCount, setTotalCount] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [activeClusterId, setActiveClusterId] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const didMount = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
  }, []);

  const fetchListings = useCallback(
    async (overrides?: {
      q?: string;
      city?: string;
      category?: string;
      verifiedOnly?: boolean;
      openNow?: boolean;
      sortBy?: typeof sortBy;
      nearPoint?: typeof nearPoint;
    }) => {
      const qVal = overrides?.q ?? query;
      const cityVal = overrides?.city ?? city;
      const catVal = overrides?.category ?? category;
      const verVal = overrides?.verifiedOnly ?? verifiedOnly;
      const openVal = overrides?.openNow ?? openNow;
      const sortVal = overrides?.sortBy ?? sortBy;
      const nearVal = overrides && 'nearPoint' in overrides ? overrides.nearPoint : nearPoint;

      const params = new URLSearchParams();
      params.set('locale', locale);
      if (qVal.trim()) params.set('q', qVal.trim());
      if (cityVal) params.set('city', cityVal);
      if (catVal) params.set('category', catVal);
      if (verVal) params.set('trustLevels', 'identity_checked,location_checked,performance_observed');
      if (openVal) params.set('openNow', 'true');
      if (nearVal) {
        params.set('lat', String(nearVal.lat));
        params.set('lng', String(nearVal.lng));
        params.set('radiusMeters', '15000');
        params.set('sortBy', 'proximity');
      } else {
        params.set('sortBy', sortVal);
      }

      setLoading(true);
      try {
        const res = await fetch(`/api/v1/catalog/listings?${params.toString()}`, {
          cache: 'no-store'
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: ListingItem[];
          clusters?: ClusterMapNode[];
          reformulations?: Array<{ label: string; query: string }>;
          totalCount?: number;
        };
        setItems(data.items ?? []);
        setClusters(data.clusters ?? []);
        setReformulations(data.reformulations ?? []);
        setTotalCount(data.totalCount ?? data.items?.length ?? 0);
        setActiveClusterId(null);
      } finally {
        setLoading(false);
      }
    },
    [query, city, category, verifiedOnly, openNow, sortBy, nearPoint, locale]
  );

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchListings();
    }, 150);
    return () => clearTimeout(timer);
  }, [city, category, verifiedOnly, openNow, sortBy, nearPoint, fetchListings]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/catalog/autocomplete?q=${encodeURIComponent(query.trim())}&locale=${locale}&limit=5`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: AutocompleteSuggestion[] };
        setSuggestions(data.suggestions ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [query, locale]);

  useEffect(() => {
    fetch(`/api/v1/favorites?locale=${locale}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Array<{ listingId: string }> } | null) => {
        if (data?.items) {
          setSavedIds(new Set(data.items.map((i) => i.listingId)));
        }
      })
      .catch(() => {});
  }, [locale]);

  const handleToggleSave = async (listingId: string) => {
    const already = savedIds.has(listingId);
    try {
      const res = already
        ? await fetch(`/api/v1/favorites?listingId=${encodeURIComponent(listingId)}`, {
            method: 'DELETE',
            headers: { 'Idempotency-Key': makeIdempotencyKey('fav-del') }
          })
        : await fetch('/api/v1/favorites', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': makeIdempotencyKey('fav-add')
            },
            body: JSON.stringify({ listingId, collectionName: 'default' })
          });

      if (res.status === 401) {
        showToast(locale === 'en' ? 'Sign in to save' : 'Connexion requise');
        return;
      }
      if (res.ok) {
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (already) next.delete(listingId);
          else next.add(listingId);
          return next;
        });
        showToast(already ? (locale === 'en' ? 'Removed' : 'Retiré') : locale === 'en' ? 'Saved' : 'Enregistré');
      }
    } catch {
      showToast('Erreur réseau');
    }
  };

  const handleNearMe = () => {
    if (nearPoint) {
      setNearPoint(null);
      setSortBy('relevance');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setNearPoint({
            label: locale === 'en' ? 'Near me' : 'Proximité',
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
          setSortBy('proximity');
        },
        () => {
          setNearPoint({ label: 'Yuexiu', lat: 23.1445, lng: 113.2775 });
          setSortBy('proximity');
        },
        { enableHighAccuracy: false, timeout: 4000 }
      );
    } else {
      setNearPoint({ label: 'Yuexiu', lat: 23.1445, lng: 113.2775 });
      setSortBy('proximity');
    }
  };

  const visibleItems = activeClusterId
    ? (() => {
        const node = clusters.find((c) => c.clusterId === activeClusterId);
        if (!node) return items;
        const ids = new Set(node.markers.map((m) => m.id));
        return items.filter((item) => ids.has(item.id));
      })()
    : items;

  return (
    <div className="space-y-4">
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      ) : null}

      {/* Compact App-First Search Bar (Zero Hero Text Bloat) */}
      <section className="space-y-3">
        <form
          method="get"
          action={`/${locale}/app`}
          onSubmit={(e) => {
            e.preventDefault();
            setShowSuggestions(false);
            void fetchListings({ q: query });
          }}
          className="relative flex items-center gap-2"
        >
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="search"
              name="q"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === 'fr'
                  ? 'Marché, transitaire, hôtel, Guangzhou, Foshan…'
                  : 'Market, freight, hotel, Guangzhou, Foshan…'
              }
              aria-label={dict.nav.search}
              className="w-full rounded-xl border border-[#E4E7E4] bg-white py-2.5 pl-10 pr-3.5 text-xs text-[#0F172A] shadow-sm placeholder:text-slate-400 focus:border-[#064E3B] focus:outline-none sm:py-3 sm:text-sm"
            />

            {showSuggestions && suggestions.length > 0 ? (
              <ul className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#E4E7E4] bg-white shadow-lg">
                {suggestions.map((sug, idx) => (
                  <li key={`${sug.label}-${idx}`}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        setQuery(sug.label);
                        setShowSuggestions(false);
                        void fetchListings({ q: sug.label });
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs text-[#0F172A] hover:bg-[#F5F6F4] sm:text-sm"
                    >
                      <span className="font-medium">{sug.label}</span>
                      <span className="text-[10px] font-semibold uppercase text-[#064E3B]">
                        {sug.type ?? 'lieu'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <button
            type="submit"
            className="shrink-0 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#047857] sm:px-5 sm:py-3 sm:text-sm"
          >
            {dict.nav.search}
          </button>
        </form>

        {/* Horizontal Scrollable Category Pills with Crisp SVG Icons */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              category === ''
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E4E7E4] bg-white text-[#0F172A] hover:border-[#064E3B]'
            }`}
          >
            <span>{locale === 'fr' ? 'Tout' : 'All'}</span>
          </button>
          {CATEGORY_KEYS.map((key) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(active ? '' : key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#E4E7E4] bg-white text-[#0F172A] hover:border-[#064E3B]'
                }`}
              >
                <Icon
                  name={categoryToIcon(key)}
                  className={`h-3.5 w-3.5 ${active ? 'text-[#F59E0B]' : 'text-[#064E3B]'}`}
                />
                <span>{(locale === 'en' ? SHORT_CAT_LABELS.en : SHORT_CAT_LABELS.fr)[key]}</span>
              </button>
            );
          })}
        </div>

        {/* Single Minimal Filter & View Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {(['', 'guangzhou', 'foshan'] as const).map((c) => (
              <button
                key={c || 'all'}
                type="button"
                onClick={() => setCity(c)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  city === c
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white text-slate-600 ring-1 ring-[#E4E7E4] hover:text-[#0F172A]'
                }`}
              >
                {c === '' ? 'GZ · FS' : c === 'guangzhou' ? 'Guangzhou' : 'Foshan'}
              </button>
            ))}

            <button
              type="button"
              onClick={handleNearMe}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                nearPoint
                  ? 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#F59E0B]'
                  : 'bg-white text-slate-600 ring-1 ring-[#E4E7E4] hover:text-[#0F172A]'
              }`}
            >
              <Icon name="pin" className="h-3 w-3" />
              <span>{nearPoint ? nearPoint.label : locale === 'en' ? 'Nearby' : 'Proche'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                verifiedOnly
                  ? 'bg-[#ECFDF5] text-[#064E3B] ring-1 ring-[#064E3B]'
                  : 'bg-white text-slate-600 ring-1 ring-[#E4E7E4] hover:text-[#0F172A]'
              }`}
            >
              <Icon name="check" className="h-3 w-3" />
              <span>{locale === 'en' ? 'Verified' : 'Vérifiés'}</span>
            </button>

            <button
              type="button"
              onClick={() => setOpenNow((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                openNow
                  ? 'bg-[#ECFDF5] text-[#064E3B] ring-1 ring-[#064E3B]'
                  : 'bg-white text-slate-600 ring-1 ring-[#E4E7E4] hover:text-[#0F172A]'
              }`}
            >
              <Icon name="clock" className="h-3 w-3" />
              <span>{dict.common.openNow}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {loading ? '…' : `${visibleItems.length}/${totalCount}`}
            </span>
            {activeClusterId ? (
              <button
                type="button"
                onClick={() => setActiveClusterId(null)}
                className="text-xs font-semibold text-[#064E3B] underline"
              >
                {locale === 'en' ? 'Reset' : 'Tout'}
              </button>
            ) : null}
            <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-[#E4E7E4]">
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'map' ? 'both' : 'grid')}
                aria-label="Grille"
                className={`rounded-md p-1.5 transition ${
                  viewMode !== 'map' ? 'bg-[#064E3B] text-white' : 'text-slate-500'
                }`}
              >
                <Icon name="grid" className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'map' ? 'both' : 'map')}
                aria-label="Carte"
                className={`rounded-md p-1.5 transition ${
                  viewMode === 'map' ? 'bg-[#064E3B] text-white' : 'text-slate-500'
                }`}
              >
                <Icon name="map" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Visual 2-Column Mobile Feed FIRST Above the Fold + Synchronized Map */}
      {items.length > 0 ? (
        <div className="space-y-4">
          {viewMode !== 'map' ? (
            <section
              aria-label="Catalogue vérifié"
              className={`grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 ${
                loading ? 'opacity-60 transition-opacity' : ''
              }`}
            >
              {visibleItems.map((listing) => (
                <ListingSummaryCard
                  key={listing.id}
                  listing={listing}
                  locale={locale}
                  href={`/${locale}/places/${listing.slug}`}
                  isOpenNow={listing.isOpenNow}
                  isSaved={savedIds.has(listing.id)}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </section>
          ) : null}

          {viewMode !== 'grid' ? (
            <CatalogClusterMap
              clusters={clusters}
              locale={locale}
              activeClusterId={activeClusterId}
              onSelectCluster={(id) =>
                setActiveClusterId((curr) => (curr === id ? null : id))
              }
            />
          ) : null}
        </div>
      ) : (
        <EmptySearchState
          locale={locale}
          reformulations={reformulations}
          onSelectQuery={(nextQ) => {
            setQuery(nextQ);
            setCategory('');
            setCity('');
            void fetchListings({ q: nextQ, category: '', city: '' });
          }}
        />
      )}
    </div>
  );
}
