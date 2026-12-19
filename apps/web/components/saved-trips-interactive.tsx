'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export interface SavedFavoriteItem {
  listingId: string;
  collectionName: string;
  slug?: string;
  title?: string;
  cityCode?: string;
}

export interface SavedTripItem {
  id: string;
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  isPublicReadonly: boolean;
  shareToken?: string | null;
  items: Array<{ id: string; listingId: string; sortOrder: number; privateNote?: string | null }>;
}

export function SavedTripsInteractive({
  locale,
  initialFavorites,
  initialTrips
}: {
  locale: SupportedLocale;
  initialFavorites: SavedFavoriteItem[];
  initialTrips: SavedTripItem[];
}) {
  const [favorites, setFavorites] = useState(initialFavorites);
  const [trips, setTrips] = useState(initialTrips);
  const [activeCollection, setActiveCollection] = useState<string>('ALL');
  const [customLists, setCustomLists] = useState<string[]>([]);
  const [showNewList, setShowNewList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newTripTitle, setNewTripTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
  };

  const collections = Array.from(
    new Set([...favorites.map((f) => f.collectionName), ...customLists])
  );
  const filteredFavs =
    activeCollection === 'ALL'
      ? favorites
      : favorites.filter((f) => f.collectionName === activeCollection);

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed) return;
    if (!collections.includes(trimmed)) {
      setCustomLists((prev) => [...prev, trimmed]);
    }
    setActiveCollection(trimmed);
    setNewListName('');
    setShowNewList(false);
    notify(`Liste « ${trimmed} » créée ✓`);
  };

  const handleMoveFavorite = async (listingId: string, targetCollection: string) => {
    const trimmed = targetCollection.trim();
    if (!trimmed) return;
    setFavorites((prev) =>
      prev.map((f) => (f.listingId === listingId ? { ...f, collectionName: trimmed } : f))
    );
    try {
      const res = await fetch('/api/v1/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('fav-mv')
        },
        body: JSON.stringify({ listingId, collectionName: trimmed })
      });
      if (res.ok) {
        notify(`Déplacé vers « ${trimmed} » ✓`);
      }
    } catch {
      // Optimistic state kept
    }
  };

  const handleRemoveFavorite = async (listingId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/favorites?listingId=${encodeURIComponent(listingId)}`, {
        method: 'DELETE',
        headers: { 'Idempotency-Key': idem('fav-rm') }
      });
      if (res.ok) {
        setFavorites((prev) => prev.filter((f) => f.listingId !== listingId));
        notify('Favori supprimé.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTripTitle.trim()) return;
    setBusy(true);
    try {
      const seedListingId =
        favorites[0]?.listingId ?? '33333333-3333-4333-8333-333333333302';
      const res = await fetch('/api/v1/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('trip-new')
        },
        body: JSON.stringify({
          title: newTripTitle.trim(),
          startDate: '2026-12-05',
          endDate: '2026-12-10',
          items: [{ listingId: seedListingId, sortOrder: 0, privateNote: 'Note privée sourcing' }]
        })
      });
      if (res.ok) {
        const data = (await res.json()) as { trip?: SavedTripItem; id?: string };
        const created = data.trip ?? (data as unknown as SavedTripItem);
        if (created?.id) {
          setTrips((prev) => [created, ...prev]);
          setNewTripTitle('');
          notify('Parcours Sourcing Trip créé ✓');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShare = async (trip: SavedTripItem) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/trips/${trip.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('trip-share')
        },
        body: JSON.stringify({ isPublicReadonly: !trip.isPublicReadonly })
      });
      if (res.ok) {
        const data = (await res.json()) as { trip?: SavedTripItem };
        const updated = data.trip ?? (data as unknown as SavedTripItem);
        setTrips((prev) => prev.map((t) => (t.id === trip.id ? updated : t)));
        notify(
          updated.isPublicReadonly
            ? 'Lien lecture seule activé (notes privées masquées) ✓'
            : 'Lien de partage révoqué.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadOffline = async (tripId: string, title: string) => {
    const res = await fetch(`/api/v1/trips/${tripId}/offline?locale=${locale}`);
    if (!res.ok) return;
    const bundle = await res.json();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afrolink-trip-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Pack hors-ligne téléchargé ✓');
  };

  return (
    <div className="space-y-6">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-4 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      {/* Favorites Section (2-column mobile feed + named lists) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
            Favoris ({favorites.length})
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCollection('ALL')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                activeCollection === 'ALL'
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tout
            </button>
            {collections.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setActiveCollection(c)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  activeCollection === c
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowNewList((v) => !v)}
              className="rounded-full border border-[#064E3B]/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-[#064E3B] hover:bg-emerald-100"
            >
              + Liste
            </button>
          </div>
        </div>

        {showNewList ? (
          <form onSubmit={handleCreateList} className="flex gap-2">
            <input
              type="text"
              required
              maxLength={40}
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="Ex : Marchés Textile, Hôtels Canton..."
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#053D2E]"
            >
              Créer
            </button>
          </form>
        ) : null}

        {filteredFavs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500">
            {activeCollection === 'ALL'
              ? 'Aucun lieu enregistré.'
              : `Aucun lieu dans « ${activeCollection} ».`}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
            {filteredFavs.map((fav) => (
              <div
                key={fav.listingId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <select
                      aria-label="Liste"
                      value={fav.collectionName}
                      onChange={(e) => void handleMoveFavorite(fav.listingId, e.target.value)}
                      className="max-w-[140px] truncate rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#064E3B] outline-none"
                    >
                      {Array.from(new Set([fav.collectionName, ...collections])).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Link
                    href={`/${locale}/places/${fav.slug ?? fav.listingId}`}
                    className="mt-1.5 block line-clamp-2 font-bold text-slate-900 hover:text-emerald-800"
                  >
                    {fav.title ?? fav.slug ?? fav.listingId}
                  </Link>
                </div>
                <div className="mt-2.5 flex items-center justify-between pt-2 text-[10px] text-slate-500">
                  <span className="uppercase">{fav.cityCode ?? 'GZ/FS'}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRemoveFavorite(fav.listingId)}
                    className="font-semibold text-slate-600 hover:text-[#0B1F17] hover:underline"
                  >
                    Retirer
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sourcing Trips Builder */}
      <div className="space-y-3 border-t border-slate-100 pt-5">
        <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
          Parcours Sourcing Trips ({trips.length})
        </h2>

        <form onSubmit={handleCreateTrip} className="flex gap-2">
          <input
            type="text"
            required
            value={newTripTitle}
            onChange={(e) => setNewTripTitle(e.target.value)}
            placeholder="Ex : Mission Textile Yuexiu + Fret Baiyun (Déc. 2026)"
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 rounded-xl bg-emerald-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
          >
            + Créer
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2">
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/${locale}/trips/${trip.id}`}
                    className="text-sm font-extrabold text-slate-900 hover:text-emerald-800"
                  >
                    {trip.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {trip.items.length} étape(s) ·{' '}
                    {trip.isPublicReadonly ? 'Partage lecture seule actif' : 'Privé'}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleShare(trip)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  {trip.isPublicReadonly ? 'Révoquer lien' : 'Partager (sans notes)'}
                </button>
                {trip.isPublicReadonly && trip.shareToken ? (
                  <Link
                    href={`/${locale}/trips/share/${trip.shareToken}`}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900"
                  >
                    Voir lien public →
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleDownloadOffline(trip.id, trip.title)}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950"
                >
                  ⬇ Pack Offline
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
