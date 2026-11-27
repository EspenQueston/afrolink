'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  CatalogClusterMap,
  EmptySearchState,
  ListingSummaryCard,
  type ClusterMapNode
} from '@afrolink/ui-web';

type ListingItem = ListingPublicSummary & { isOpenNow?: boolean };

interface AutocompleteSuggestion {
  label: string;
  slug?: string;
  type?: string;
}

const HUB_PRESETS = [
  { key: 'yuexiu', label: 'Yuexiu / Xiaobei', lat: 23.1445, lng: 113.2775 },
  { key: 'baiyun', label: 'Baiyun Fret', lat: 23.2015, lng: 113.2412 },
  { key: 'pazhou', label: 'Pazhou / Canton Fair', lat: 23.1005, lng: 113.3592 },
  { key: 'lecong', label: 'Foshan Lecong', lat: 22.9564, lng: 113.0972 }
] as const;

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
  initialCategory = '',
  supabaseProjectRef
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
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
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

  // Live filter updates after initial SSR hydration
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchListings();
    }, 180);
    return () => clearTimeout(timer);
  }, [city, category, verifiedOnly, openNow, sortBy, nearPoint, fetchListings]);

  // Debounced autocomplete
  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/catalog/autocomplete?q=${encodeURIComponent(query.trim())}&locale=${locale}&limit=6`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: AutocompleteSuggestion[] };
        setSuggestions(data.suggestions ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, locale]);

  // Load user's saved favorites silently if authenticated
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
        showToast(
          locale === 'en'
            ? 'Sign in to save favorites permanently.'
            : 'Connectez-vous pour enregistrer vos favoris.'
        );
        return;
      }
      if (res.ok) {
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (already) next.delete(listingId);
          else next.add(listingId);
          return next;
        });
        showToast(
          already
            ? locale === 'en'
              ? 'Removed from favorites'
              : 'Retiré des favoris'
            : locale === 'en'
              ? 'Saved to your favorites ♥'
              : 'Ajouté à vos favoris ♥'
        );
      }
    } catch {
      showToast(locale === 'en' ? 'Network error' : 'Erreur réseau');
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
            label: locale === 'en' ? 'My location' : 'Ma position',
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
          setSortBy('proximity');
        },
        () => {
          // Fallback to Yuexiu Xiaobei hub when permission declined
          setNearPoint({ label: 'Yuexiu / Xiaobei', lat: 23.1445, lng: 113.2775 });
          setSortBy('proximity');
        },
        { enableHighAccuracy: false, timeout: 4000 }
      );
    } else {
      setNearPoint({ label: 'Yuexiu / Xiaobei', lat: 23.1445, lng: 113.2775 });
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
    <div className="space-y-4 sm:space-y-6">
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl md:bottom-6"
        >
          {toast}
        </div>
      ) : null}

      {/* Hero Compact Mobile-First + Live Search */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 p-4 text-white shadow-md sm:rounded-3xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200 sm:px-3 sm:py-1 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Guangzhou · Foshan
          </span>
          {supabaseProjectRef ? (
            <span className="hidden rounded-full bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-medium text-emerald-200 sm:inline-flex">
              Supabase Live · {supabaseProjectRef.slice(0, 8)}
            </span>
          ) : null}
        </div>

        <h1 className="mt-2.5 text-xl font-extrabold leading-tight tracking-tight sm:mt-3 sm:text-3xl">
          {dict.common.corridorTagline}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs text-emerald-100/90 sm:text-sm">
          {dict.requests.maxRecipientsNotice}
        </p>

        <form
          method="get"
          action={`/${locale}`}
          onSubmit={(e) => {
            e.preventDefault();
            setShowSuggestions(false);
            void fetchListings({ q: query });
          }}
          className="relative mt-4 flex gap-2 sm:mt-5"
        >
          <div className="relative flex-1">
            <input
              type="search"
              name="q"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === 'fr'
                  ? 'Marché Canaan, transitaire Baiyun, Lecong…'
                  : 'Canaan market, Baiyun freight, Lecong…'
              }
              aria-label={dict.nav.search}
              className="w-full rounded-xl border border-emerald-700/70 bg-white px-3.5 py-2.5 text-xs text-slate-900 shadow-inner placeholder:text-slate-400 focus:border-amber-400 focus:outline-none sm:px-4 sm:py-3 sm:text-sm"
            />

            {showSuggestions && suggestions.length > 0 ? (
              <ul className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl">
                {suggestions.map((sug, idx) => (
                  <li key={`${sug.label}-${idx}`}>
                    <button
                      type="button"
                      onMouseDown={() => {
                        setQuery(sug.label);
                        setShowSuggestions(false);
                        void fetchListings({ q: sug.label });
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-emerald-50 sm:text-sm"
                    >
                      <span className="font-medium text-slate-800">{sug.label}</span>
                      <span className="text-[10px] uppercase text-emerald-700">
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
            className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 sm:px-6 sm:py-3 sm:text-sm"
          >
            {dict.nav.search}
          </button>
        </form>

        {/* Quick hub proximity chips */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
          <button
            type="button"
            onClick={handleNearMe}
            className={`shrink-0 rounded-full border px-2.5 py-1 font-semibold transition ${
              nearPoint
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            ◎ {nearPoint ? nearPoint.label : locale === 'en' ? 'Near me' : 'Autour de moi'}
          </button>
          {HUB_PRESETS.map((hub) => {
            const active = nearPoint?.label === hub.label;
            return (
              <button
                key={hub.key}
                type="button"
                onClick={() => {
                  setNearPoint(active ? null : { label: hub.label, lat: hub.lat, lng: hub.lng });
                  if (!active) setSortBy('proximity');
                }}
                className={`shrink-0 rounded-full border px-2.5 py-1 font-medium transition ${
                  active
                    ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-emerald-100 hover:bg-white/15'
                }`}
              >
                {hub.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Scrollable Mobile-First Categories & Live Facets */}
      <section aria-label="Filtres dynamiques" className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition sm:text-xs ${
              category === ''
                ? 'border-emerald-900 bg-emerald-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-600'
            }`}
          >
            {locale === 'fr' ? 'Toutes' : 'All'}
          </button>
          {CATEGORY_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(category === key ? '' : key)}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition sm:text-xs ${
                category === key
                  ? 'border-emerald-900 bg-emerald-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-600'
              }`}
            >
              {dict.categories[key]}
            </button>
          ))}
        </div>

        {/* Compact Control Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['', 'guangzhou', 'foshan'] as const).map((c) => (
              <button
                key={c || 'all'}
                type="button"
                onClick={() => setCity(c)}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold transition sm:px-2.5 sm:text-xs ${
                  city === c
                    ? 'bg-emerald-100 text-emerald-950'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {c === ''
                  ? locale === 'en'
                    ? 'All cities'
                    : '2 villes'
                  : c === 'guangzhou'
                    ? 'Guangzhou'
                    : 'Foshan'}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition sm:text-xs ${
                verifiedOnly
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              ✓ {locale === 'en' ? 'Verified' : 'Vérifiés'}
            </button>

            <button
              type="button"
              onClick={() => setOpenNow((v) => !v)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition sm:text-xs ${
                openNow
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              ● {dict.common.openNow}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              aria-label={locale === 'en' ? 'Sort results' : 'Trier'}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 sm:text-xs"
            >
              <option value="relevance">{locale === 'en' ? 'Relevance' : 'Pertinence'}</option>
              <option value="recently_checked">
                {locale === 'en' ? 'Recently checked' : 'Contrôle récent'}
              </option>
              <option value="popular_useful">
                {locale === 'en' ? 'Most useful' : 'Populaires'}
              </option>
              <option value="proximity">{locale === 'en' ? 'Proximity' : 'Proximité'}</option>
            </select>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-bold sm:text-xs">
              {(['both', 'grid', 'map'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`rounded-md px-2 py-0.5 transition ${
                    viewMode === m ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {m === 'both'
                    ? locale === 'en'
                      ? 'Split'
                      : 'Mixte'
                    : m === 'grid'
                      ? locale === 'en'
                        ? 'Grid'
                        : 'Grille'
                      : locale === 'en'
                        ? 'Map'
                        : 'Carte'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Result Counter + Cluster Reset */}
        <div className="flex items-center justify-between text-[11px] text-slate-600 sm:text-xs">
          <span className="font-semibold">
            {loading
              ? locale === 'en'
                ? 'Updating live results…'
                : 'Actualisation en direct…'
              : `${visibleItems.length} / ${totalCount} ${
                  locale === 'en' ? 'verified entries' : 'fiches affichées'
                }`}
          </span>
          {activeClusterId ? (
            <button
              type="button"
              onClick={() => setActiveClusterId(null)}
              className="font-semibold text-emerald-800 underline"
            >
              {locale === 'en' ? 'Show all clusters' : 'Voir tous les secteurs'}
            </button>
          ) : null}
        </div>
      </section>

      {/* Interactive Cluster Map + 2-Column Mobile Feed */}
      {items.length > 0 ? (
        <div className="space-y-4 sm:space-y-6">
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

          {viewMode !== 'map' ? (
            <section
              aria-label="Résultats vérifiés"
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
