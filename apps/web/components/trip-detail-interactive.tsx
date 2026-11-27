'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface TripDetail {
  id: string;
  title: string;
  isPublicReadonly: boolean;
  shareToken?: string | null;
  items: Array<{ id: string; listingId: string; sortOrder: number; privateNote?: string | null }>;
}

const PILOT_PLACES = [
  { id: '33333333-3333-4333-8333-333333333301', label: 'Sahel Pearl Cargo (Baiyun)' },
  { id: '33333333-3333-4333-8333-333333333302', label: 'Marché Canaan (Yuexiu)' },
  { id: '33333333-3333-4333-8333-333333333303', label: 'Kora Sourcing (Foshan Lecong)' },
  { id: '33333333-3333-4333-8333-333333333305', label: 'Horizon Business Hotel (Xiaobei)' }
];

export function TripDetailInteractive({
  locale,
  tripId
}: {
  locale: SupportedLocale;
  tripId: string;
}) {
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState(PILOT_PLACES[0]!.id);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/trips/${tripId}`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      setError('Connectez-vous en tant que propriétaire pour modifier ce parcours.');
      return;
    }
    if (!res.ok) {
      setError('Parcours introuvable.');
      return;
    }
    const data = (await res.json()) as { trip?: TripDetail } & TripDetail;
    setTrip(data.trip ?? data);
    setError(null);
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/v1/trips/${tripId}/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('trip-add')
      },
      body: JSON.stringify({ listingId: selectedPlaceId, privateNote: note.trim() || null })
    });
    if (res.ok) {
      setNote('');
      setToast('Étape ajoutée au parcours ✓');
      await load();
    }
  };

  const moveStop = async (index: number, dir: -1 | 1) => {
    if (!trip) return;
    const next = [...trip.items];
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= next.length) return;
    const tmp = next[index]!;
    next[index] = next[swapIdx]!;
    next[swapIdx] = tmp;

    const res = await fetch(`/api/v1/trips/${tripId}/reorder`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('trip-reord')
      },
      body: JSON.stringify({ itemIds: next.map((i) => i.id) })
    });
    if (res.ok) {
      setToast('Ordre mis à jour ✓');
      await load();
    }
  };

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
        <p className="font-bold text-amber-950">{error}</p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-2 inline-block rounded-lg bg-emerald-900 px-3.5 py-2 font-bold text-white"
        >
          Se connecter →
        </Link>
      </div>
    );
  }

  if (!trip) return <p className="text-xs text-slate-500">Chargement du parcours…</p>;

  return (
    <div className="space-y-4 text-xs sm:text-sm">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-3.5 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-slate-900">{trip.title}</h2>
        {trip.isPublicReadonly && trip.shareToken ? (
          <Link
            href={`/${locale}/trips/share/${trip.shareToken}`}
            className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900"
          >
            Ouvrir le lien lecture seule →
          </Link>
        ) : null}
      </div>

      <ol className="space-y-2">
        {trip.items.map((item, idx) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <div>
              <p className="font-bold text-slate-900">
                Étape {idx + 1} ·{' '}
                {PILOT_PLACES.find((p) => p.id === item.listingId)?.label ?? item.listingId.slice(0, 8)}
              </p>
              {item.privateNote ? (
                <p className="mt-0.5 text-[11px] font-medium text-[#92400E]">Note privée · {item.privateNote}</p>
              ) : null}
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => void moveStop(idx, -1)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={idx === trip.items.length - 1}
                onClick={() => void moveStop(idx, 1)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold disabled:opacity-40"
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ol>

      <form onSubmit={handleAddStop} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
        <select
          value={selectedPlaceId}
          onChange={(e) => setSelectedPlaceId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
        >
          {PILOT_PLACES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note privée (jamais partagée)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="rounded-lg bg-emerald-900 py-2 text-xs font-extrabold text-white"
        >
          + Ajouter étape
        </button>
      </form>
    </div>
  );
}
