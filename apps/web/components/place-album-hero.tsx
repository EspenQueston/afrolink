'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AlbumCategoryKey, ListingAlbum, ListingAlbumPhoto } from '@afrolink/config/media';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

function idempKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function PlaceAlbumHero({
  locale,
  listingId,
  slug,
  placeName,
  locationBadge,
  album,
  isAuthenticated
}: {
  locale: SupportedLocale;
  listingId: string;
  slug: string;
  placeName: string;
  locationBadge: string;
  album: ListingAlbum;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const isEn = locale === 'en';
  const [activeHeroCat, setActiveHeroCat] = useState<AlbumCategoryKey>('cover');
  const [albumOpen, setAlbumOpen] = useState(false);
  const [albumTab, setAlbumTab] = useState<'featured' | AlbumCategoryKey>('featured');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    void fetch(`/api/v1/favorites?locale=${locale}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items?: Array<{ listingId: string }> } | null) => {
        if (active && Array.isArray(data?.items)) {
          setSaved(data.items.some((f) => f.listingId === listingId));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, listingId, locale]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3000);
  };

  const heroTabs = useMemo(
    () => album.tabs.filter((t): t is { key: AlbumCategoryKey; labelFr: string; labelEn: string; count: number } => t.key !== 'featured'),
    [album.tabs]
  );

  const heroPhoto: ListingAlbumPhoto = useMemo(() => {
    return (
      album.photos.find((p) => p.category === activeHeroCat) ??
      album.photos[0]!
    );
  }, [album.photos, activeHeroCat]);

  const filteredAlbumPhotos = useMemo(() => {
    if (albumTab === 'featured') return album.photos;
    return album.photos.filter((p) => p.category === albumTab);
  }, [album.photos, albumTab]);

  const activeAlbumTabMeta = useMemo(
    () => album.tabs.find((t) => t.key === albumTab) ?? album.tabs[0]!,
    [album.tabs, albumTab]
  );

  // Keyboard navigation for album & lightbox
  useEffect(() => {
    if (!albumOpen && lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null);
        } else {
          setAlbumOpen(false);
        }
      } else if (lightboxIndex !== null && e.key === 'ArrowRight') {
        setLightboxIndex((idx) => (idx === null ? null : (idx + 1) % filteredAlbumPhotos.length));
      } else if (lightboxIndex !== null && e.key === 'ArrowLeft') {
        setLightboxIndex((idx) =>
          idx === null ? null : (idx - 1 + filteredAlbumPhotos.length) % filteredAlbumPhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [albumOpen, lightboxIndex, filteredAlbumPhotos.length]);

  // Lock background scroll while album modal is open
  useEffect(() => {
    if (!albumOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [albumOpen]);

  const handleFavorite = async () => {
    if (!isAuthenticated) {
      notify(isEn ? 'Sign in to save favorites.' : 'Connectez-vous pour enregistrer en favori.');
      return;
    }
    if (favBusy) return;
    setFavBusy(true);
    try {
      if (saved) {
        const res = await fetch(`/api/v1/favorites?listingId=${encodeURIComponent(listingId)}`, {
          method: 'DELETE',
          headers: { 'Idempotency-Key': idempKey('fav-hero-del') }
        });
        if (res.ok) {
          setSaved(false);
          notify(isEn ? 'Removed from favorites' : 'Retiré de vos favoris');
        }
        return;
      }
      const res = await fetch('/api/v1/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('fav-hero')
        },
        body: JSON.stringify({ listingId, collectionName: 'default' })
      });
      if (res.ok) {
        setSaved(true);
        notify(isEn ? 'Saved to favorites' : 'Enregistré dans vos favoris');
      }
    } catch {
      notify(isEn ? 'Network error' : 'Erreur réseau');
    } finally {
      setFavBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: placeName, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      notify(isEn ? 'Link copied' : 'Lien copié');
    } catch {
      // User cancelled share sheet
    }
  };

  const openAlbumAt = (tab: 'featured' | AlbumCategoryKey) => {
    setAlbumTab(tab);
    setAlbumOpen(true);
  };

  return (
    <>
      {/* Hero Banner with floating actions + Meituan-style frosted album capsule */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0B1F17] shadow-sm">
        <div className="relative h-60 w-full sm:h-[340px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={heroPhoto.id}
            src={heroPhoto.url}
            alt={isEn ? `${placeName} — ${heroPhoto.labelEn}` : `${placeName} — ${heroPhoto.labelFr}`}
            onClick={() => openAlbumAt('featured')}
            className="h-full w-full cursor-pointer object-cover transition-transform duration-500 hover:scale-[1.02]"
          />

          {/* Top & Bottom subtle contrast gradients */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B1F17]/65 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B1F17]/80 via-[#0B1F17]/25 to-transparent" />

          {/* Top bar: single flex row so location pill truncates cleanly and never collides with right icons */}
          <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5 sm:inset-x-3 sm:top-3 sm:gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => router.back()}
                aria-label={isEn ? 'Back' : 'Retour'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B1F17]/65 text-white backdrop-blur-md transition hover:bg-[#064E3B] sm:h-9 sm:w-9"
              >
                <Icon name="arrowLeft" className="h-4 w-4" />
              </button>
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 overflow-hidden rounded-full bg-[#0B1F17]/65 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur-md sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                <Icon name="pin" className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                <span className="truncate">{locationBadge}</span>
              </span>
            </div>

            {/* Top-right: Favorite, Share, More (•••) floating circular controls */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => void handleFavorite()}
              aria-label={isEn ? 'Save place' : 'Enregistrer'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition sm:h-9 sm:w-9 ${
                saved
                  ? 'bg-[#F59E0B] text-[#0B1F17]'
                  : 'bg-[#0B1F17]/60 text-white hover:bg-[#064E3B]'
              }`}
            >
              <Icon name={saved ? 'heartFilled' : 'heart'} className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label={isEn ? 'Share' : 'Partager'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1F17]/60 text-white backdrop-blur-md transition hover:bg-[#064E3B] sm:h-9 sm:w-9"
            >
              <Icon name="share" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-label={isEn ? 'More options' : 'Plus d’options'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1F17]/60 text-white backdrop-blur-md transition hover:bg-[#064E3B] sm:h-9 sm:w-9"
              >
                <span className="text-xs font-black tracking-widest leading-none sm:text-sm">•••</span>
              </button>
              {moreOpen ? (
                <div className="absolute right-0 top-11 z-30 w-52 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white py-1.5 shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]">
                  {isAuthenticated ? (
                    <Link
                      href={`/${locale}/places/${slug}/review`}
                      onClick={() => setMoreOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE] dark:text-[#F3F6F1] dark:hover:bg-[#12271F]"
                    >
                      <span className="text-[#F59E0B]">★</span>
                      <span>{isEn ? 'Write a review' : 'Publier un avis'}</span>
                    </Link>
                  ) : null}
                  <Link
                    href={`/${locale}/places/${slug}/report`}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE] dark:text-[#F3F6F1] dark:hover:bg-[#12271F]"
                  >
                    <Icon name="sliders" className="h-3.5 w-3.5 text-[#5F6E66]" />
                    <span>{isEn ? 'Report an issue' : 'Signaler cette fiche'}</span>
                  </Link>
                  <Link
                    href={`/${locale}/claim/${slug}`}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold text-[#064E3B] transition hover:bg-[#ECFDF5] dark:text-[#34D399] dark:hover:bg-[#12271F]"
                  >
                    <Icon name="check" className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Claim this listing' : 'Revendiquer cette fiche'}</span>
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
          </div>

          {toast ? (
            <div className="absolute left-1/2 top-14 z-20 -translate-x-1/2 rounded-full bg-[#0B1F17]/90 px-3.5 py-1.5 text-xs font-bold text-[#F59E0B] shadow-lg backdrop-blur-md">
              {toast}
            </div>
          ) : null}

          {/* Bottom frosted dark capsule bar: scrollable category tabs + pinned Album › button (always visible on mobile!) */}
          <div className="absolute inset-x-3 bottom-3 flex items-center">
            <div className="flex w-full max-w-full items-center gap-1 rounded-full bg-[#0B1F17]/75 p-1 backdrop-blur-md sm:w-auto">
              <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
                {heroTabs.map((tab) => {
                  const isActive = activeHeroCat === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveHeroCat(tab.key)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition sm:px-3 ${
                        isActive
                          ? 'bg-white text-[#0B1F17] shadow-sm'
                          : 'text-white/90 hover:text-white'
                      }`}
                    >
                      {isEn ? tab.labelEn : tab.labelFr}
                    </button>
                  );
                })}
              </div>
              <span className="h-3.5 w-px shrink-0 bg-white/30" aria-hidden="true" />
              <button
                type="button"
                onClick={() => openAlbumAt('featured')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-[#F59E0B] transition hover:bg-white/10 sm:px-3"
              >
                <span>Album</span>
                <span aria-hidden="true">›</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Editorial Album Modal rendered via Portal to escape any transform stacking context */}
      {albumOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={isEn ? 'Photo album' : 'Album photos'}
              className="fixed inset-0 z-[9998] flex flex-col bg-white dark:bg-[#07140F]"
            >
          {/* Top sticky gallery header */}
          <div className="border-b border-[#E2E7DC] bg-white/95 px-4 py-3 backdrop-blur-md dark:border-[#223D32] dark:bg-[#0B1D16]/95">
            <div className="mx-auto flex max-w-4xl items-center justify-between">
              <button
                type="button"
                onClick={() => setAlbumOpen(false)}
                aria-label={isEn ? 'Close album' : 'Fermer l’album'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7DC] bg-white text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              >
                <Icon name="arrowLeft" className="h-4 w-4" />
              </button>
              <div className="text-center">
                <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {isEn ? 'Album' : 'Album'}
                </p>
                <p className="max-w-[200px] truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                  {placeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAlbumOpen(false)}
                aria-label={isEn ? 'Close' : 'Fermer'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            {/* Category filter pills with counts */}
            <div className="mx-auto mt-3 flex max-w-4xl items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {album.tabs.map((tab) => {
                const active = albumTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setAlbumTab(tab.key)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-[#34D399] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                        : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] hover:border-[#064E3B]/40 dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                    }`}
                  >
                    {isEn ? tab.labelEn : tab.labelFr} {tab.count}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable editorial 1 + 2 alternating photo grid */}
          <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
            <div className="mx-auto max-w-4xl space-y-3">
              <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                {isEn ? activeAlbumTabMeta.labelEn : activeAlbumTabMeta.labelFr}{' '}
                <span className="text-[#064E3B] dark:text-[#F59E0B]">{filteredAlbumPhotos.length}</span>
              </p>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {filteredAlbumPhotos.map((photo, idx) => {
                  // Editorial 1 + 2 rhythm: indices 0, 3, 6, 9... span full width
                  const isWide = idx % 3 === 0;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      data-no-liquid="true"
                      onClick={() => setLightboxIndex(idx)}
                      className={`group relative overflow-hidden rounded-2xl bg-[#0B1F17] text-left focus:outline-none focus:ring-2 focus:ring-[#064E3B] ${
                        isWide ? 'col-span-2 aspect-[16/10] sm:aspect-[16/9]' : 'col-span-1 aspect-[4/3]'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.url}
                        alt={isEn ? photo.captionEn : photo.captionFr}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B1F17]/80 to-transparent" />
                      <span className="absolute bottom-2.5 left-3 rounded-md bg-[#0B1F17]/55 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                        {isEn ? photo.labelEn : photo.labelFr}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
            document.body
          )
        : null}

      {/* Fullscreen Lightbox rendered via Portal */}
      {lightboxIndex !== null && filteredAlbumPhotos[lightboxIndex] && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0B1F17]/95 p-4 backdrop-blur-md"
            >
          <div className="flex w-full max-w-4xl items-center justify-between pb-3 text-white">
            <span className="text-xs font-bold text-white/80">
              {lightboxIndex + 1} / {filteredAlbumPhotos.length} ·{' '}
              {isEn
                ? filteredAlbumPhotos[lightboxIndex]!.captionEn
                : filteredAlbumPhotos[lightboxIndex]!.captionFr}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={isEn ? 'Close zoom' : 'Fermer'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
          <div className="relative flex w-full max-w-4xl items-center justify-center">
            <button
              type="button"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + filteredAlbumPhotos.length) % filteredAlbumPhotos.length
                )
              }
              aria-label={isEn ? 'Previous photo' : 'Photo précédente'}
              className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0B1F17]/75 text-white transition hover:bg-[#064E3B]"
            >
              ‹
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={filteredAlbumPhotos[lightboxIndex]!.url}
              alt={
                isEn
                  ? filteredAlbumPhotos[lightboxIndex]!.captionEn
                  : filteredAlbumPhotos[lightboxIndex]!.captionFr
              }
              className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setLightboxIndex((lightboxIndex + 1) % filteredAlbumPhotos.length)}
              aria-label={isEn ? 'Next photo' : 'Photo suivante'}
              className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0B1F17]/75 text-white transition hover:bg-[#064E3B]"
            >
              ›
            </button>
          </div>
        </div>,
            document.body
          )
        : null}
    </>
  );
}
