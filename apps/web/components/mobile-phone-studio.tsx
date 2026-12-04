'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import type { SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  CatalogClusterMap,
  categoryToIcon,
  DriverAddressCard,
  getListingMedia,
  Icon,
  MediaPreviewBanner,
  TrustBadge,
  type ClusterMapNode,
  type IconName
} from '@afrolink/ui-web';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';
import { AppDownloadButton } from './app-download-modal';
import { PartnerHubInteractive } from './partner-hub-interactive';
import { RequestWizard } from './request-wizard';

type ListingItem = ListingPublicSummary & {
  isOpenNow?: boolean;
  description?: string;
  contacts?: Array<{ channel: string; displayValue: string }>;
};

type PhoneTab = 'explore' | 'place' | 'request' | 'saved' | 'partner' | 'account';
type DevicePreset = 'iphone15' | 'iphonese' | 'pixel';

const DEVICES: Record<DevicePreset, { label: string; width: number; height: number; radius: string }> = {
  iphone15: { label: 'iPhone 15 · 390px', width: 390, height: 740, radius: 'rounded-[44px]' },
  iphonese: { label: 'SE · 360px', width: 360, height: 660, radius: 'rounded-[34px]' },
  pixel: { label: 'Pixel · 408px', width: 408, height: 760, radius: 'rounded-[38px]' }
};

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function MobilePhoneStudio({
  initialLocale,
  initialItems,
  initialClusters
}: {
  initialLocale: SupportedLocale;
  initialItems: ListingItem[];
  initialClusters: ClusterMapNode[];
  supabaseProjectRef?: string | null;
}) {
  const [locale, setLocale] = useState<SupportedLocale>(initialLocale);
  const [device, setDevice] = useState<DevicePreset>('iphone15');
  const [offlineMode, setOfflineMode] = useState(false);
  const [tab, setTab] = useState<PhoneTab>('explore');

  const [query, setQuery] = useState('');
  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const [showMap, setShowMap] = useState(false);
  const [items, setItems] = useState<ListingItem[]>(initialItems);
  const [clusters, setClusters] = useState<ClusterMapNode[]>(initialClusters);
  const [selectedPlace, setSelectedPlace] = useState<ListingItem | null>(initialItems[0] ?? null);
  const [taxiFull, setTaxiFull] = useState(false);

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState<Array<{ listingId: string; title?: string; slug?: string; collectionName: string }>>([]);
  const [trips, setTrips] = useState<Array<{ id: string; title: string; items: Array<{ id: string }> }>>([]);
  const [newTripTitle, setNewTripTitle] = useState('');
  const [profile, setProfile] = useState<{ displayName: string; email: string } | null>(null);
  const [logs, setLogs] = useState<Array<{ ts: string; msg: string }>>([
    { ts: 'Live', msg: 'API /api/v1/* connecté' }
  ]);

  const pushLog = useCallback((msg: string) => {
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [{ ts, msg }, ...prev.slice(0, 9)]);
  }, []);

  const refreshCatalog = useCallback(
    async (opts?: { q?: string; city?: string; loc?: SupportedLocale }) => {
      const qv = opts?.q ?? query;
      const cv = opts?.city ?? city;
      const lv = opts?.loc ?? locale;
      const params = new URLSearchParams({ locale: lv });
      if (qv.trim()) params.set('q', qv.trim());
      if (cv) params.set('city', cv);
      const res = await fetch(`/api/v1/catalog/listings?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { items?: ListingItem[]; clusters?: ClusterMapNode[] };
        setItems(data.items ?? []);
        setClusters(data.clusters ?? []);
        pushLog(`GET catalog (${data.items?.length ?? 0})`);
      }
    },
    [query, city, locale, pushLog]
  );

  const refreshUserData = useCallback(async () => {
    const [meRes, favRes, tripRes] = await Promise.all([
      fetch('/api/v1/me', { cache: 'no-store' }),
      fetch(`/api/v1/favorites?locale=${locale}`, { cache: 'no-store' }),
      fetch('/api/v1/trips', { cache: 'no-store' })
    ]);
    if (meRes.ok) {
      const d = (await meRes.json()) as { profile?: { displayName: string; email: string } } & {
        displayName?: string;
        email?: string;
      };
      const resolved = d.profile ?? (d.displayName ? { displayName: d.displayName, email: d.email ?? '' } : null);
      setProfile(resolved);
    } else {
      setProfile(null);
    }
    if (favRes.ok) {
      const f = (await favRes.json()) as { items?: typeof favorites };
      setFavorites(f.items ?? []);
      setSavedIds(new Set((f.items ?? []).map((i) => i.listingId)));
    } else {
      setFavorites([]);
      setSavedIds(new Set());
    }
    if (tripRes.ok) {
      const t = (await tripRes.json()) as { items?: typeof trips };
      setTrips(t.items ?? []);
    } else {
      setTrips([]);
    }
  }, [locale]);

  useEffect(() => {
    void refreshUserData();
  }, [refreshUserData]);

  const signOutSession = async () => {
    await fetch('/api/v1/auth/session', {
      method: 'DELETE',
      headers: { 'Idempotency-Key': idem('sim-out') }
    });
    setProfile(null);
    setFavorites([]);
    setSavedIds(new Set());
    setTrips([]);
    pushLog('DELETE /api/v1/auth/session');
  };

  const openPlaceDetail = async (slug: string) => {
    const res = await fetch(`/api/v1/catalog/listings/${encodeURIComponent(slug)}?locale=${locale}`);
    if (res.ok) {
      const data = (await res.json()) as { item?: ListingItem };
      if (data.item) {
        setSelectedPlace(data.item);
        setTab('place');
        pushLog(`GET places/${slug}`);
      }
    }
  };

  const toggleSave = async (listingId: string) => {
    const already = savedIds.has(listingId);
    const res = already
      ? await fetch(`/api/v1/favorites?listingId=${encodeURIComponent(listingId)}`, {
          method: 'DELETE',
          headers: { 'Idempotency-Key': idem('sim-fav-d') }
        })
      : await fetch('/api/v1/favorites', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('sim-fav-a')
          },
          body: JSON.stringify({ listingId, collectionName: 'Mobile' })
        });
    if (res.status === 401) {
      pushLog('401 → Activez le profil Acheteur');
      return;
    }
    if (res.ok) {
      pushLog(already ? 'DELETE favorite' : 'POST favorite');
      await refreshUserData();
    }
  };

  const createQuickTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTripTitle.trim()) return;
    const res = await fetch('/api/v1/trips', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('sim-trip')
      },
      body: JSON.stringify({
        title: newTripTitle.trim(),
        items: [{ listingId: favorites[0]?.listingId ?? '33333333-3333-4333-8333-333333333302', sortOrder: 0 }]
      })
    });
    if (res.ok) {
      setNewTripTitle('');
      pushLog('POST trips');
      await refreshUserData();
    }
  };

  const dSpec = DEVICES[device];

  const bottomTabs: Array<{ id: PhoneTab; icon: IconName; label: string; accent?: boolean }> = [
    { id: 'explore', icon: 'compass', label: 'Explorer' },
    { id: 'saved', icon: 'heart', label: 'Favoris' },
    { id: 'request', icon: 'plus', label: 'Devis', accent: true },
    { id: 'partner', icon: 'briefcase', label: 'Pro' },
    { id: 'account', icon: 'user', label: 'Compte' }
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[auto_1fr]">
      {/* LEFT: INTERACTIVE SMARTPHONE */}
      <div className="flex justify-center">
        <div
          style={{ width: dSpec.width + 22, height: dSpec.height + 22 }}
          className={`relative flex flex-col bg-[#0B1F17] p-2.5 shadow-2xl ring-2 ring-[#0B1F17]/20 ${dSpec.radius}`}
        >
          <div className="absolute -left-1 top-28 h-9 w-1 rounded-l bg-slate-700" />
          <div className="absolute -left-1 top-40 h-11 w-1 rounded-l bg-slate-700" />
          <div className="absolute -right-1 top-32 h-14 w-1 rounded-r bg-slate-700" />

          <div className="relative flex flex-1 flex-col overflow-hidden rounded-[34px] bg-[#F3F5EE]">
            {/* Status Bar */}
            <div className="flex items-center justify-between bg-[#064E3B] px-5 pb-2 pt-2.5 text-[10px] font-semibold text-white">
              <span>09:41</span>
              <div className="h-4 w-20 rounded-full bg-[#0B1F17]" />
              <span>{offlineMode ? 'Offline' : '5G'}</span>
            </div>

            {offlineMode ? (
              <div className="flex items-center justify-center gap-1.5 bg-[#F59E0B] px-3 py-1 text-[10px] font-bold text-[#0B1F17]">
                <Icon name="wifiOff" className="h-3 w-3" />
                <span>Offline · Trips en cache</span>
              </div>
            ) : null}

            {/* Scrollable App Viewport */}
            <div className="flex-1 overflow-y-auto px-2.5 pb-4 pt-2.5">
              {tab === 'explore' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-sm font-extrabold tracking-tight text-[#0B1F17]">
                      AfroLink
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const nextLoc = locale === 'fr' ? 'en' : 'fr';
                          setLocale(nextLoc);
                          void refreshCatalog({ loc: nextLoc });
                        }}
                        className="rounded-lg border border-[#E2E7DC] bg-white px-2 py-0.5 text-[10px] font-bold text-[#0B1F17]"
                      >
                        {locale.toUpperCase()}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowMap((v) => !v)}
                        className={`rounded-lg p-1 ${
                          showMap ? 'bg-[#064E3B] text-white' : 'border border-[#E2E7DC] bg-white text-[#0B1F17]'
                        }`}
                        aria-label="Carte"
                      >
                        <Icon name={showMap ? 'grid' : 'map'} className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void refreshCatalog({ q: query });
                    }}
                    className="relative flex gap-1.5"
                  >
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        locale === 'en'
                          ? 'Search Guangdong (6 cities)…'
                          : 'Rechercher dans le Guangdong (6 villes)…'
                      }
                      className="flex-1 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[11px] text-[#0B1F17] placeholder:text-slate-400 focus:border-[#064E3B] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#064E3B] px-3 text-white"
                      aria-label="Rechercher"
                    >
                      <Icon name="search" className="h-3.5 w-3.5" />
                    </button>
                  </form>

                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {(
                      [
                        { code: '' as const, label: 'Guangdong' },
                        ...GUANGDONG_CITIES.map((c) => ({ code: c.code, label: c.name }))
                      ] as Array<{ code: '' | GuangdongCityKey; label: string }>
                    ).map((c) => (
                      <button
                        key={c.code || 'all'}
                        type="button"
                        onClick={() => {
                          setCity(c.code);
                          void refreshCatalog({ city: c.code });
                        }}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          city === c.code
                            ? 'bg-[#064E3B] text-white'
                            : 'border border-[#E2E7DC] bg-white text-slate-600'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>

                  {showMap ? (
                    <CatalogClusterMap clusters={clusters} locale={locale} />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {items.map((item) => {
                        const isSaved = savedIds.has(item.id);
                        const media = getListingMedia(item.categoryKey);
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white"
                          >
                            <div
                              onClick={() => void openPlaceDetail(item.slug)}
                              className="relative aspect-[16/10] cursor-pointer overflow-hidden bg-[#0B1F17]"
                            >
                              <img
                                src={media.imageUrl}
                                alt={item.title}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/75 via-transparent to-[#0B1F17]/30" />
                              <div className="absolute inset-x-1.5 top-1.5 flex items-start justify-between">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#0B1F17]/75 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                  <Icon
                                    name={categoryToIcon(item.categoryKey)}
                                    className="h-2.5 w-2.5 text-[#F59E0B]"
                                  />
                                  <span>{formatCityLabel(item.cityCode)}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void toggleSave(item.id);
                                  }}
                                  className={`flex h-5 w-5 items-center justify-center rounded-full ${
                                    isSaved ? 'bg-[#F59E0B] text-[#0B1F17]' : 'bg-[#0B1F17]/65 text-white'
                                  }`}
                                >
                                  <Icon
                                    name={isSaved ? 'heartFilled' : 'heart'}
                                    className="h-2.5 w-2.5"
                                  />
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void openPlaceDetail(item.slug)}
                              className="flex flex-1 flex-col justify-between p-2 text-left"
                            >
                              <div>
                                <TrustBadge trustLevel={item.trustLevel} locale={locale} compact />
                                <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight text-[#0B1F17]">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 truncate text-[10px] text-slate-500">
                                  {item.districtName}
                                </p>
                              </div>
                              {typeof item.averageScore === 'number' && (item.reviewCount ?? 0) > 0 ? (
                                <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-extrabold text-[#92400E]">
                                  <span className="text-[#F59E0B]">★</span>
                                  <span>{item.averageScore.toFixed(1)} / 5 ({item.reviewCount})</span>
                                </p>
                              ) : null}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {tab === 'place' && selectedPlace ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setTab('explore')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#064E3B]"
                  >
                    <Icon name="arrowLeft" className="h-3.5 w-3.5" />
                    <span>Explorer</span>
                  </button>
                  <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-3">
                    {(() => {
                      const placeMedia = getListingMedia(selectedPlace.categoryKey);
                      return (
                        <MediaPreviewBanner
                          imageUrl={placeMedia.imageUrl}
                          videoUrl={placeMedia.videoUrl}
                          alt={selectedPlace.title}
                          badge={formatCityLabel(selectedPlace.cityCode)}
                          heightClass="h-32"
                        />
                      );
                    })()}
                    <TrustBadge trustLevel={selectedPlace.trustLevel} locale={locale} compact />
                    <h2 className="text-sm font-extrabold text-[#0B1F17]">{selectedPlace.title}</h2>
                    <DriverAddressCard
                      addressZh={selectedPlace.addressZh}
                      addressTranslated={selectedPlace.addressTranslated}
                      nearestMetroOrLandmark={selectedPlace.nearestMetroOrLandmark}
                      locale={locale}
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <a
                        href={buildTrackedWhatsAppUrl(
                          selectedPlace.contacts?.find((c) => c.channel === 'whatsapp')
                            ?.displayValue ?? '+8613800138001',
                          generateTrackingReference('AFL'),
                          `AfroLink: ${selectedPlace.title}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-xl bg-[#064E3B] py-2 text-center text-[11px] font-semibold text-white"
                      >
                        WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => setTaxiFull(true)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#F59E0B] py-2 text-[11px] font-bold text-[#0B1F17]"
                      >
                        <Icon name="car" className="h-3.5 w-3.5" />
                        <span>Taxi CN</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSave(selectedPlace.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] py-2 text-[11px] font-semibold text-[#0B1F17]"
                      >
                        <Icon
                          name={savedIds.has(selectedPlace.id) ? 'heartFilled' : 'heart'}
                          className="h-3.5 w-3.5 text-[#064E3B]"
                        />
                        <span>{savedIds.has(selectedPlace.id) ? 'Sauvé' : 'Favori'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('request')}
                        className="rounded-xl border border-[#064E3B] bg-[#ECFDF5] py-2 text-[11px] font-semibold text-[#064E3B]"
                      >
                        Devis
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {tab === 'request' ? <RequestWizard locale={locale} /> : null}

              {tab === 'saved' ? (
                <div className="space-y-3 text-xs">
                  <h2 className="text-sm font-bold text-[#0B1F17]">
                    Favoris ({favorites.length}) · Trips ({trips.length})
                  </h2>
                  {!profile ? (
                    <div className="rounded-xl border border-[#E2E7DC] bg-white p-3.5 text-center">
                      <a
                        href={`/${locale}/auth/sign-in`}
                        className="inline-block rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Se connecter
                      </a>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {favorites.map((f) => (
                          <button
                            key={f.listingId}
                            type="button"
                            onClick={() => void openPlaceDetail(f.slug ?? '')}
                            className="rounded-xl border border-[#E2E7DC] bg-white p-2.5 text-left"
                          >
                            <p className="text-[9px] font-semibold uppercase text-[#064E3B]">
                              {f.collectionName}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] font-bold text-[#0B1F17]">
                              {f.title ?? f.slug}
                            </p>
                          </button>
                        ))}
                      </div>
                      <form onSubmit={createQuickTrip} className="flex gap-1.5">
                        <input
                          value={newTripTitle}
                          onChange={(e) => setNewTripTitle(e.target.value)}
                          placeholder="Nouveau Trip…"
                          className="flex-1 rounded-xl border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[11px]"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-white"
                          aria-label="Ajouter"
                        >
                          <Icon name="plus" className="h-3.5 w-3.5" />
                        </button>
                      </form>
                      {trips.map((t) => (
                        <div key={t.id} className="rounded-xl border border-[#E2E7DC] bg-white p-2.5">
                          <p className="font-bold text-[#0B1F17]">{t.title}</p>
                          <p className="text-[10px] text-slate-500">{t.items.length} étape(s)</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ) : null}

              {tab === 'partner' ? <PartnerHubInteractive locale={locale} /> : null}

              {tab === 'account' ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
                    <p className="text-[10px] font-semibold uppercase text-[#064E3B]">
                      {profile ? 'Connecté (Supabase)' : 'Non connecté'}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#0B1F17]">
                      {profile?.displayName ?? 'Visiteur'}
                    </p>
                    {profile?.email ? <p className="text-[11px] text-slate-500">{profile.email}</p> : null}
                  </div>
                  {profile ? (
                    <button
                      type="button"
                      onClick={() => void signOutSession()}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white py-2 font-semibold text-[#0B1F17]"
                    >
                      Se déconnecter
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`/${locale}/auth/sign-in`}
                        className="rounded-xl bg-[#064E3B] py-2 text-center font-semibold text-white"
                      >
                        Connexion
                      </a>
                      <a
                        href={`/${locale}/auth/sign-up`}
                        className="rounded-xl bg-[#F59E0B] py-2 text-center font-bold text-[#0B1F17]"
                      >
                        Créer compte
                      </a>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Taxi Fullscreen Overlay */}
            {taxiFull && selectedPlace ? (
              <div className="absolute inset-0 z-30 flex flex-col justify-center bg-[#0B1F17] p-5 text-white">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                  请带我去这个地址
                </p>
                <p lang="zh-CN" className="mt-3 text-2xl font-black leading-snug">
                  {selectedPlace.addressZh}
                </p>
                <p className="mt-2 text-xs text-slate-300">{selectedPlace.addressTranslated}</p>
                <button
                  type="button"
                  onClick={() => setTaxiFull(false)}
                  className="mt-6 rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#0B1F17]"
                >
                  Fermer
                </button>
              </div>
            ) : null}

            {/* Mobile Bottom Tab Bar */}
            <div className="border-t border-[#E2E7DC] bg-white px-2 pb-2.5 pt-1.5">
              <div className="grid grid-cols-5 gap-1">
                {bottomTabs.map((item) => {
                  const active = tab === item.id || (tab === 'place' && item.id === 'explore');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`flex flex-col items-center rounded-xl py-1 text-[9px] font-semibold transition ${
                        item.accent
                          ? 'bg-[#064E3B] text-[#F59E0B]'
                          : active
                            ? 'bg-[#ECFDF5] text-[#064E3B]'
                            : 'text-slate-500'
                      }`}
                    >
                      <Icon name={item.icon} className="h-3.5 w-3.5" />
                      <span className="mt-0.5">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT: MINIMAL CONTROL DOCK */}
      <aside className="space-y-4 rounded-2xl border border-[#E2E7DC] bg-white p-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-extrabold text-[#0B1F17]">AfroLink Mobile</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#064E3B]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#064E3B]" />
            Live
          </span>
        </div>

        {/* Auth Session */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Session Supabase
          </p>
          {profile ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs">
              <span className="truncate font-semibold text-[#0B1F17]">{profile.email || profile.displayName}</span>
              <button
                type="button"
                onClick={() => void signOutSession()}
                className="shrink-0 font-semibold text-[#064E3B] hover:underline"
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <a
                href={`/${locale}/auth/sign-in`}
                className="rounded-xl bg-[#064E3B] py-2 text-center font-semibold text-white"
              >
                Connexion
              </a>
              <a
                href={`/${locale}/auth/sign-up`}
                className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] py-2 text-center font-semibold text-[#0B1F17] hover:border-[#064E3B]"
              >
                Créer un compte
              </a>
            </div>
          )}
        </div>

        {/* Device */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Format</p>
          <div className="flex flex-wrap gap-2 text-xs">
            {(Object.keys(DEVICES) as DevicePreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setDevice(key)}
                className={`rounded-xl border px-3 py-1.5 font-semibold ${
                  device === key
                    ? 'border-[#0B1F17] bg-[#0B1F17] text-white'
                    : 'border-[#E2E7DC] bg-white text-slate-700'
                }`}
              >
                {DEVICES[key].label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-semibold ${
                offlineMode
                  ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
                  : 'border-[#E2E7DC] bg-white text-slate-700'
              }`}
            >
              <Icon name="wifiOff" className="h-3.5 w-3.5" />
              <span>Offline</span>
            </button>
          </div>
        </div>

        {/* Direct Screens */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Écrans</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {(
              [
                { label: 'Flux 2 col.', icon: 'grid' as IconName, run: () => { setShowMap(false); setTab('explore'); } },
                { label: 'Carte Guangdong', icon: 'map' as IconName, run: () => { setShowMap(true); setTab('explore'); } },
                { label: 'Fiche & Taxi', icon: 'car' as IconName, run: () => void openPlaceDetail('sahel-pearl-logistics-baiyun') },
                { label: 'Devis & OTP', icon: 'plus' as IconName, run: () => setTab('request') },
                { label: 'Favoris & Trips', icon: 'heart' as IconName, run: () => setTab('saved') },
                { label: 'Espace Pro', icon: 'briefcase' as IconName, run: () => setTab('partner') }
              ] as const
            ).map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={btn.run}
                className="flex items-center gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-left font-semibold text-[#0B1F17] transition hover:border-[#064E3B] hover:bg-white"
              >
                <Icon name={btn.icon} className="h-4 w-4 text-[#064E3B]" />
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-2">
            <AppDownloadButton locale={locale} variant="dock" />
            <a
              href="http://localhost:3101/auth/sign-in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1F17] py-2.5 text-xs font-semibold text-white transition hover:bg-[#064E3B]"
            >
              <span>Back-Office (:3101)</span>
              <Icon name="external" className="h-3.5 w-3.5 text-[#F59E0B]" />
            </a>
          </div>
        </div>

        {/* Compact API Console */}
        <div className="rounded-xl bg-[#0B1F17] p-3.5 text-[11px] text-slate-300">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B]">API Live</p>
          <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto font-mono">
            {logs.map((l, idx) => (
              <li key={`${l.ts}-${idx}`} className="truncate">
                <span className="text-slate-500">[{l.ts}]</span> {l.msg}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
