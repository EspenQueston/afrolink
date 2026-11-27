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
  const [newTripTitle, setNewTripTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
  };

  const collections = Array.from(new Set(favorites.map((f) => f.collectionName)));
  const filteredFavs =
    activeCollection === 'ALL'
      ? favorites
      : favorites.filter((f) => f.collectionName === activeCollection);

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

      {/* Favorites Section (2-column mobile feed!) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
            Favoris ({favorites.length})
          </h2>
          {collections.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCollection('ALL')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  activeCollection === 'ALL'
                    ? 'bg-emerald-900 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Tout
              </button>
              {collections.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActiveCollection(c)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    activeCollection === c
                      ? 'bg-emerald-900 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {filteredFavs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500">
            Aucun lieu enregistré. Parcourez le catalogue pour ajouter vos favoris.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
            {filteredFavs.map((fav) => (
              <div
                key={fav.listingId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
              >
                <div>
                  <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                    {fav.collectionName}
                  </span>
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
                    className="font-semibold text-slate-600 hover:text-[#0F172A] hover:underline"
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
