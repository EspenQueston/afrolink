'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { formatCityLabel } from '@afrolink/config/guangdong';
import {
  optimizeMultiDayItinerary,
  type ItineraryOptimizationResult,
  type TransportMode
} from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';

interface TripItemRow {
  id: string;
  listingId: string;
  sortOrder: number;
  privateNote?: string | null;
}

interface TripDetail {
  id: string;
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  isPublicReadonly: boolean;
  shareToken?: string | null;
  items: TripItemRow[];
}

function detectDaysCount(trip: TripDetail): number {
  // 1) Check J1 / J2 / ... markers in privateNote
  let maxTagDay = 0;
  for (const it of trip.items) {
    const m = it.privateNote?.match(/^J(\d+)\s*\|/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxTagDay) maxTagDay = n;
    }
  }
  if (maxTagDay >= 1) return Math.min(7, maxTagDay);

  // 2) Check startDate / endDate
  if (trip.startDate && trip.endDate) {
    const s = Date.parse(trip.startDate);
    const e = Date.parse(trip.endDate);
    if (Number.isFinite(s) && Number.isFinite(e) && e >= s) {
      return Math.min(7, Math.max(1, Math.round((e - s) / 86_400_000) + 1));
    }
  }

  // 3) Check title pattern ("2j", "3-Day", "4 jours")
  const titleMatch = trip.title.match(/(\d+)\s*(?:j\b|jours?\b|-day\b|days?\b)/i);
  if (titleMatch) {
    const n = Number(titleMatch[1]);
    if (Number.isFinite(n) && n >= 1) return Math.min(7, n);
  }
  return 1;
}

function detectTransportMode(trip: TripDetail): TransportMode {
  const joined = `${trip.title} ${trip.items.map((i) => i.privateNote ?? '').join(' ')}`.toLowerCase();
  if (joined.includes('moto')) return 'moto';
  if (joined.includes('métro') || joined.includes('metro')) return 'metro';
  if (joined.includes('taxi')) return 'taxi';
  if (joined.includes('voiture') || joined.includes('car')) return 'car';
  if (joined.includes('marche') || joined.includes('walk')) return 'walk';
  return 'moto';
}

function buildAmapUrl(listing: ListingPublicSummary): string {
  const coords = listing.coordinatesGcj02 ?? listing.coordinatesWgs84;
  const name = encodeURIComponent(listing.commonName ?? listing.title);
  return `https://uri.amap.com/marker?position=${coords.lng},${coords.lat}&name=${name}`;
}

export function TripDetailInteractive({
  locale,
  tripId,
  listings
}: {
  locale: SupportedLocale;
  tripId: string;
  listings: ListingPublicSummary[];
}) {
  const isEn = locale === 'en';
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');
  const [transportMode, setTransportMode] = useState<TransportMode>('moto');
  const [error, setError] = useState<string | null>(null);

  const listingMap = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/trips/${tripId}`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      setError(
        isEn
          ? 'Sign in as the owner to view this saved itinerary.'
          : 'Connectez-vous pour consulter cet itinéraire enregistré.'
      );
      return;
    }
    if (!res.ok) {
      setError(isEn ? 'Itinerary not found.' : 'Itinéraire introuvable.');
      return;
    }
    const data = (await res.json()) as { trip?: TripDetail } & TripDetail;
    const loaded = data.trip ?? data;
    setTrip(loaded);
    setTransportMode(detectTransportMode(loaded));
    setError(null);
  }, [tripId, isEn]);

  useEffect(() => {
    void load();
  }, [load]);

  const daysCount = useMemo(() => (trip ? detectDaysCount(trip) : 1), [trip]);

  const computedPlan: ItineraryOptimizationResult | null = useMemo(() => {
    if (!trip || trip.items.length === 0) return null;
    const resolvedStops = trip.items
      .map((it) => listingMap.get(it.listingId))
      .filter((l): l is ListingPublicSummary => Boolean(l));
    if (resolvedStops.length === 0) return null;

    const first = resolvedStops[0]!;
    return optimizeMultiDayItinerary({
      days: daysCount,
      transportMode,
      origin: {
        ...first.coordinatesWgs84,
        label: formatCityLabel(first.cityCode)
      },
      dayStartMinutes: 9 * 60,
      lunchBreakMinutes: 45,
      bufferPercent: 15,
      stops: resolvedStops.map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.commonName ?? l.title,
        addressZh: l.addressZh,
        cityCode: l.cityCode,
        districtName: l.districtName,
        categoryKey: l.categoryKey,
        coordinates: l.coordinatesWgs84
      }))
    });
  }, [trip, listingMap, daysCount, transportMode]);

  const transportLabels: Record<TransportMode, string> = {
    moto: 'Moto',
    metro: isEn ? 'Metro' : 'Métro',
    taxi: 'Taxi',
    car: isEn ? 'Car' : 'Voiture',
    walk: isEn ? 'Walk' : 'Marche'
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-white p-5 text-xs dark:border-[#223D32] dark:bg-[#12271F]">
        <p className="font-bold text-[#0B1F17] dark:text-white">{error}</p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-3 inline-block rounded-xl bg-[#064E3B] px-4 py-2 font-extrabold text-white"
        >
          {isEn ? 'Sign in →' : 'Se connecter →'}
        </Link>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-white p-6 text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]">
        {isEn ? 'Loading itinerary…' : 'Chargement de l’itinéraire…'}
      </div>
    );
  }

  const visibleDays =
    computedPlan?.days.filter((d) => selectedDay === 'all' || d.dayNumber === selectedDay) ?? [];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/${locale}/saved`}
                className="text-xs font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
              >
                ← {isEn ? 'Favorites' : 'Favoris'}
              </Link>
              <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
                {daysCount} {isEn ? (daysCount > 1 ? 'days' : 'day') : daysCount > 1 ? 'jours' : 'jour'}
              </span>
              {trip.startDate && trip.endDate ? (
                <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {trip.startDate} → {trip.endDate}
                </span>
              ) : null}
            </div>
            <h1 className="mt-1.5 truncate text-lg font-black text-[#0B1F17] dark:text-white sm:text-xl">
              {trip.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={transportMode}
              onChange={(e) => setTransportMode(e.target.value as TransportMode)}
              aria-label="Transport"
              className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1.5 text-xs font-extrabold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B]"
            >
              {(['moto', 'metro', 'taxi', 'car', 'walk'] as TransportMode[]).map((m) => (
                <option key={m} value={m}>
                  {transportLabels[m]}
                </option>
              ))}
            </select>
            {trip.isPublicReadonly && trip.shareToken ? (
              <Link
                href={`/${locale}/trips/share/${trip.shareToken}`}
                className="rounded-xl border border-[#064E3B]/25 bg-[#ECFDF5] px-3 py-1.5 text-xs font-extrabold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]"
              >
                {isEn ? 'Share link →' : 'Lien partage →'}
              </Link>
            ) : null}
            <Link
              href={`/${locale}/planner`}
              className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-extrabold text-white dark:bg-[#F59E0B] dark:text-[#0B1F17]"
            >
              {isEn ? 'Edit in Planner' : 'Modifier'}
            </Link>
          </div>
        </div>

        {/* 4-Metric KPI Summary */}
        {computedPlan ? (
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              { label: isEn ? 'Stops' : 'Lieux', value: String(computedPlan.summary.totalStopsScheduled) },
              { label: 'km', value: String(computedPlan.summary.totalDistanceKm) },
              { label: isEn ? 'Transit' : 'Trajet', value: `${computedPlan.summary.totalTravelMinutes}m` },
              { label: isEn ? 'Est. Fare' : 'Coût est.', value: `¥${computedPlan.summary.totalEstimatedCostCny}` }
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl bg-[#F3F5EE] p-2.5 text-center dark:bg-[#091812]"
              >
                <p className="text-sm font-black text-[#0B1F17] dark:text-white sm:text-base">{k.value}</p>
                <p className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">{k.label}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Day Tabs (Tous les jours · Jour 1 · Jour 2 · ...) */}
      {computedPlan && computedPlan.days.length > 0 ? (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedDay('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              selectedDay === 'all'
                ? 'bg-[#064E3B] text-white'
                : 'border border-[#E2E7DC] bg-white text-[#4B5B53] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
            }`}
          >
            {isEn ? `All ${computedPlan.days.length} days` : `Tous les jours (${computedPlan.days.length})`}
          </button>
          {computedPlan.days.map((d) => (
            <button
              key={d.dayNumber}
              type="button"
              onClick={() => setSelectedDay(d.dayNumber)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                selectedDay === d.dayNumber
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#4B5B53] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
              }`}
            >
              {isEn ? `Day ${d.dayNumber}` : `Jour ${d.dayNumber}`} · {formatCityLabel(d.primaryCityCode)}
            </button>
          ))}
        </div>
      ) : null}

      {/* Full Day-by-Day Timeline */}
      <div className="space-y-4">
        {visibleDays.map((day) => (
          <div
            key={day.dayNumber}
            className="rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7DC] pb-2.5 dark:border-[#223D32]">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-[#064E3B] px-2.5 py-1 text-xs font-black text-[#F59E0B]">
                  {isEn ? `Day ${day.dayNumber}` : `Jour ${day.dayNumber}`}
                </span>
                <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {formatCityLabel(day.primaryCityCode)}
                </h2>
              </div>
              <span className="text-xs font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                {day.estimatedStartTime} → {day.estimatedEndTime} · {day.totalDistanceKm} km · ~¥{day.totalEstimatedCostCny}
              </span>
            </div>

            {day.stops.length === 0 ? (
              <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Free day / buffer day.' : 'Journée libre / marge achats.'}
              </p>
            ) : (
              <div className="space-y-3">
                {day.stops.map((s, idx) => {
                  const full = listingMap.get(s.stop.id);
                  return (
                    <div key={`${day.dayNumber}-${s.stop.id}`} className="space-y-1.5">
                      <div className="flex items-center gap-2 pl-3 text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                        <span className="h-3.5 w-0.5 rounded-full bg-[#064E3B]/40 dark:bg-[#10B981]/50" />
                        <span>
                          {transportLabels[transportMode]} {s.travelMinutes}m · {s.distanceKm} km · ~¥
                          {s.estimatedCostCny}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-black text-white">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <Link
                                href={`/${locale}/places/${s.stop.slug}`}
                                className="block truncate text-sm font-black text-[#0B1F17] hover:text-[#064E3B] dark:text-white dark:hover:text-[#34D399]"
                              >
                                {s.stop.title}
                              </Link>
                              {full ? (
                                <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                                  {formatCityLabel(full.cityCode)} · {full.districtName}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/70 dark:text-[#34D399]">
                            {s.arrivalTime}–{s.departureTime}
                          </span>
                        </div>

                        <p className="mt-2 rounded-xl border border-[#064E3B]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#064E3B] dark:border-[#10B981]/40 dark:bg-[#12271F] dark:text-[#34D399]">
                          {s.stop.addressZh}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                            {isEn ? `Visit ${s.visitMinutes} min` : `Visite ${s.visitMinutes} min`}
                          </span>
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/${locale}/places/${s.stop.slug}`}
                              className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                            >
                              {isEn ? 'Details' : 'Voir la fiche'}
                            </Link>
                            {full ? (
                              <a
                                href={buildAmapUrl(full)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-extrabold text-white dark:bg-[#F59E0B] dark:text-[#0B1F17]"
                              >
                                Amap ↗
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
