'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  GUANGDONG_MARKETS,
  GUANGDONG_SOURCING_ROUTES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import type {
  ItineraryOptimizationResult,
  TransportMode
} from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { Icon } from '@afrolink/ui-web';
import { wgs84ToGcj02 } from '@afrolink/utils';
import { useUserLocation } from '@/components/user-location-provider';

interface ItineraryPlannerProps {
  locale: PublicLocale;
  listings: ListingPublicSummary[];
  isAuthenticated: boolean;
  initialRouteId?: string | null;
}

function resolveRouteListingIds(routeId: string | null | undefined): string[] {
  if (!routeId) return [];
  const route = GUANGDONG_SOURCING_ROUTES.find((r) => r.id === routeId);
  if (!route) return [];
  const nums = new Set(route.marketNumbers);
  return GUANGDONG_MARKETS.filter((m) => nums.has(m.number)).map((m) => m.id);
}

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;
const START_OPTIONS = [
  { label: '08:30', min: 8 * 60 + 30 },
  { label: '09:00', min: 9 * 60 },
  { label: '09:30', min: 9 * 60 + 30 }
] as const;
const LUNCH_OPTIONS = [
  { label: '0m', min: 0 },
  { label: '45m', min: 45 },
  { label: '60m', min: 60 }
] as const;
const BUFFER_OPTIONS = [10, 15, 20] as const;

export function ItineraryPlanner({
  locale,
  listings,
  isAuthenticated,
  initialRouteId = null
}: ItineraryPlannerProps) {
  const isEn = locale === 'en';
  const { location: userLocation, locateMe } = useUserLocation();

  const initialRoute = useMemo(
    () => (initialRouteId ? GUANGDONG_SOURCING_ROUTES.find((r) => r.id === initialRouteId) ?? null : null),
    [initialRouteId]
  );

  // Pre-select the requested Express Route stops, or 4 iconic Guangdong spots by default
  const defaultSelected = useMemo(() => {
    const fromRoute = resolveRouteListingIds(initialRouteId);
    if (fromRoute.length > 0) return fromRoute;
    const gz = listings.filter((l) => l.cityCode === 'guangzhou').slice(0, 2);
    const fs = listings.filter((l) => l.cityCode === 'foshan').slice(0, 2);
    const seed = [...gz, ...fs];
    return (seed.length > 0 ? seed : listings.slice(0, 4)).map((l) => l.id);
  }, [listings, initialRouteId]);

  const [activeRouteId, setActiveRouteId] = useState<string | null>(initialRoute?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<string[]>(defaultSelected);
  const [days, setDays] = useState<number>(initialRoute ? 1 : 2);
  const [transportMode, setTransportMode] = useState<TransportMode>('moto');
  const [originCity, setOriginCity] = useState<GuangdongCityKey | 'gps'>(
    initialRoute?.cityCode ?? 'guangzhou'
  );
  const [dayStartMinutes, setDayStartMinutes] = useState<number>(9 * 60);
  const [lunchBreakMinutes, setLunchBreakMinutes] = useState<number>(45);
  const [bufferPercent, setBufferPercent] = useState<number>(15);

  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState<string>('');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [plan, setPlan] = useState<ItineraryOptimizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [savedTripId, setSavedTripId] = useState<string | null>(null);

  const origin = useMemo(() => {
    if (originCity === 'gps' && userLocation) {
      return {
        lat: userLocation.lat,
        lng: userLocation.lng,
        label: userLocation.label
      };
    }
    const city =
      GUANGDONG_CITIES.find((c) => c.code === (originCity === 'gps' ? 'guangzhou' : originCity)) ??
      GUANGDONG_CITIES[0]!;
    return {
      lat: city.center.lat,
      lng: city.center.lng,
      label: `${city.name} (${city.zhName})`
    };
  }, [originCity, userLocation]);

  const runOptimize = useCallback(async () => {
    if (selectedIds.length === 0) {
      setPlan(null);
      return;
    }
    setLoading(true);
    setError(null);
    setSavedTripId(null);
    try {
      const res = await fetch('/api/v1/trips/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingIds: selectedIds,
          days,
          transportMode,
          origin,
          dayStartMinutes,
          lunchBreakMinutes,
          bufferPercent,
          locale
        })
      });
      const data = (await res.json()) as ItineraryOptimizationResult & { message?: string };
      if (!res.ok) {
        setError(data.message ?? (isEn ? 'Optimization failed.' : 'Erreur de calcul.'));
        return;
      }
      setPlan(data);
      setActiveDayIdx(0);
    } catch {
      setError(isEn ? 'Network error.' : 'Erreur réseau.');
    } finally {
      setLoading(false);
    }
  }, [
    selectedIds,
    days,
    transportMode,
    origin,
    dayStartMinutes,
    lunchBreakMinutes,
    bufferPercent,
    locale,
    isEn
  ]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void runOptimize();
    }, 180);
    return () => window.clearTimeout(t);
  }, [runOptimize]);

  const togglePlace = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 28 ? [...prev, id] : prev
    );
  };

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (cityFilter && l.cityCode !== cityFilter) return false;
      if (!q) return true;
      return (
        (l.commonName ?? l.title).toLowerCase().includes(q) ||
        l.addressZh.toLowerCase().includes(q) ||
        l.districtName.toLowerCase().includes(q) ||
        l.categoryKey.toLowerCase().includes(q)
      );
    });
  }, [listings, query, cityFilter]);

  const handleSaveTrip = async () => {
    if (!plan || plan.days.length === 0 || !isAuthenticated) return;
    setSavingTrip(true);
    try {
      const title = isEn
        ? `${plan.days.length}-Day Guangdong Route (${plan.summary.totalStopsScheduled} stops)`
        : `Itinéraire Guangdong ${plan.days.length}j (${plan.summary.totalStopsScheduled} lieux)`;
      const createRes = await fetch('/api/v1/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `trip-opt-${Date.now()}`
        },
        body: JSON.stringify({
          title,
          city: (plan.days[0]?.primaryCityCode as GuangdongCityKey) ?? 'guangzhou',
          objective: `${plan.transportMode} · ${plan.summary.totalDistanceKm} km`
        })
      });
      if (!createRes.ok) return;
      const created = (await createRes.json()) as { trip?: { id?: string }; id?: string };
      const tripId = created.trip?.id ?? created.id;
      if (!tripId) return;

      for (const d of plan.days) {
        for (const s of d.stops) {
          await fetch(`/api/v1/trips/${tripId}/items`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': `trip-item-${tripId}-${s.stop.id}`
            },
            body: JSON.stringify({
              listingId: s.stop.id,
              dayNumber: d.dayNumber,
              note: `${s.arrivalTime}–${s.departureTime} (${s.travelMinutes}m)`
            })
          });
        }
      }
      setSavedTripId(tripId);
    } finally {
      setSavingTrip(false);
    }
  };

  const transportLabels: Record<TransportMode, string> = {
    moto: 'Moto',
    metro: isEn ? 'Metro' : 'Métro',
    taxi: 'Taxi',
    car: isEn ? 'Car' : 'Voiture',
    walk: isEn ? 'Walk' : 'Marche'
  };

  const applyExpressRoute = (routeId: string) => {
    const route = GUANGDONG_SOURCING_ROUTES.find((r) => r.id === routeId);
    if (!route) return;
    const ids = resolveRouteListingIds(routeId);
    if (ids.length === 0) return;
    setActiveRouteId(route.id);
    setSelectedIds(ids);
    setDays(1);
    if (route.cityCode) setOriginCity(route.cityCode);
  };

  const activeDay = plan?.days[activeDayIdx] ?? plan?.days[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
            {isEn ? 'Smart Itinerary Planner' : 'Itinéraire intelligent'}
          </h1>
          <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
            1–7 {isEn ? 'days' : 'jours'}
          </span>
        </div>
        {plan ? (
          <span className="rounded-full border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[10px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]">
            {plan.routingEngine === 'amap_live' ? 'Amap Live Traffic' : 'TD-TOPTW · Guangdong'}
          </span>
        ) : null}
      </div>

      {/* Interactive Controls Bar */}
      <section className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {/* 1. Days 1..7 */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Duration (days)' : 'Durée (jours)'}
            </p>
            <div className="mt-1.5 flex gap-1">
              {DAY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-black transition ${
                    days === d
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Transport */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Transport' : 'Transport'}
            </p>
            <div className="mt-1.5 grid grid-cols-5 gap-1">
              {(['moto', 'metro', 'taxi', 'car', 'walk'] as TransportMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTransportMode(m)}
                  className={`truncate rounded-lg px-1 py-1.5 text-[11px] font-bold transition ${
                    transportMode === m
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                  }`}
                >
                  {transportLabels[m]}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Departure Point */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Departure / Hotel' : 'Départ / Hôtel'}
            </p>
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setOriginCity('gps');
                  if (!userLocation) void locateMe(locale);
                }}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                  originCity === 'gps'
                    ? 'bg-[#F59E0B] text-[#0B1F17]'
                    : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]'
                }`}
              >
                GPS
              </button>
              <select
                value={originCity === 'gps' ? 'guangzhou' : originCity}
                onChange={(e) => setOriginCity(e.target.value as GuangdongCityKey)}
                aria-label={isEn ? 'Departure city' : 'Ville de départ'}
                className="min-w-0 flex-1 rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                {GUANGDONG_CITIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.zhName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4. Start / Break / Buffer */}
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Start · Break · Buffer' : 'Départ · Pause · Marge'}
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-1">
              <select
                value={dayStartMinutes}
                onChange={(e) => setDayStartMinutes(Number(e.target.value))}
                className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                {START_OPTIONS.map((o) => (
                  <option key={o.min} value={o.min}>
                    {o.label}
                  </option>
                ))}
              </select>
              <select
                value={lunchBreakMinutes}
                onChange={(e) => setLunchBreakMinutes(Number(e.target.value))}
                className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                {LUNCH_OPTIONS.map((o) => (
                  <option key={o.min} value={o.min}>
                    {isEn ? 'Break' : 'Pause'} {o.label}
                  </option>
                ))}
              </select>
              <select
                value={bufferPercent}
                onChange={(e) => setBufferPercent(Number(e.target.value))}
                className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                {BUFFER_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    +{b}%
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 1-Tap 11 Express Sourcing Routes Strip */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {GUANGDONG_SOURCING_ROUTES.map((r) => {
          const active = activeRouteId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => applyExpressRoute(r.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                active
                  ? 'bg-[#F59E0B] text-[#0B1F17]'
                  : 'border border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white'
              }`}
            >
              {isEn ? r.goalEn : r.goalFr} ({r.marketNumbers.length})
            </button>
          );
        })}
      </div>

      {/* Main Split: Place Picker (left) + Optimized Timeline (right) */}
      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.35fr]">
        {/* Left: Place Selector */}
        <section className="flex flex-col rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Places to visit' : 'Lieux à visiter'} ({selectedIds.length})
            </h2>
            {selectedIds.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-bold text-[#5F6E66] hover:text-[#064E3B] dark:text-[#8FA49A]"
              >
                {isEn ? 'Clear' : 'Vider'}
              </button>
            ) : null}
          </div>

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Search market, freight, hotel...' : 'Chercher marché, fret, hôtel...'}
            className="mt-2.5 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/80 px-3 py-2 text-xs font-medium text-[#0B1F17] placeholder:text-[#5F6E66] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />

          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCityFilter('')}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                cityFilter === ''
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
              }`}
            >
              {isEn ? 'All' : 'Tout'}
            </button>
            {GUANGDONG_CITIES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => setCityFilter(c.code)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                  cityFilter === c.code
                    ? 'bg-[#064E3B] text-white'
                    : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="mt-2 max-h-[420px] space-y-1.5 overflow-y-auto pr-0.5">
            {filteredListings.slice(0, 60).map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => togglePlace(item.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    checked
                      ? 'border-[#064E3B] bg-[#064E3B]/10 dark:border-[#F59E0B] dark:bg-[#064E3B]/30'
                      : 'border-[#E2E7DC] bg-[#F3F5EE]/40 hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#0B1F17] dark:text-white">
                      {item.commonName ?? item.title}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      {formatCityLabel(item.cityCode)} · {item.districtName}
                    </p>
                  </div>
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      checked
                        ? 'bg-[#064E3B] text-[#F59E0B]'
                        : 'border border-[#E2E7DC] bg-white text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F]'
                    }`}
                  >
                    {checked ? '✓' : '+'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Optimized Day-by-Day Timeline */}
        <section className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          {error ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>
          ) : null}

          {!plan || plan.days.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
              <Icon name="compass" className="h-8 w-8 text-[#064E3B] opacity-50 dark:text-[#34D399]" />
              <p className="mt-2 text-sm font-extrabold text-[#0B1F17] dark:text-white">
                {loading
                  ? isEn
                    ? 'Optimizing route…'
                    : 'Calcul optimal…'
                  : isEn
                    ? 'Select places on the left to build your route.'
                    : 'Sélectionnez des lieux à gauche pour générer l’itinéraire.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* KPI Summary Row */}
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-xl bg-[#F3F5EE] p-2.5 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Stops' : 'Étapes'}
                  </p>
                  <p className="text-lg font-black text-[#0B1F17] dark:text-white">
                    {plan.summary.totalStopsScheduled}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE] p-2.5 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Distance' : 'Distance'}
                  </p>
                  <p className="text-lg font-black text-[#064E3B] dark:text-[#34D399]">
                    {plan.summary.totalDistanceKm} km
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE] p-2.5 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Transit' : 'Trajet'}
                  </p>
                  <p className="text-lg font-black text-[#0B1F17] dark:text-white">
                    {plan.summary.totalTravelMinutes}m
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE] p-2.5 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Est. Fare' : 'Coût est.'}
                  </p>
                  <p className="text-lg font-black text-[#064E3B] dark:text-[#F59E0B]">
                    ¥{plan.summary.totalEstimatedCostCny}
                  </p>
                </div>
              </div>

              {/* Day Tabs */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {plan.days.map((d, idx) => (
                  <button
                    key={d.dayNumber}
                    type="button"
                    onClick={() => setActiveDayIdx(idx)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                      activeDay?.dayNumber === d.dayNumber
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                    }`}
                  >
                    {isEn ? `Day ${d.dayNumber}` : `Jour ${d.dayNumber}`} · {formatCityLabel(d.primaryCityCode)}
                  </button>
                ))}
              </div>

              {/* Active Day Timeline */}
              {activeDay ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    <span>
                      {activeDay.estimatedStartTime} → {activeDay.estimatedEndTime} · {activeDay.totalDistanceKm} km
                    </span>
                    <span>
                      {isEn ? 'Return:' : 'Retour :'} ~{activeDay.returnToOriginMinutes} min
                    </span>
                  </div>

                  {activeDay.stops.map((step) => {
                    const gcj = wgs84ToGcj02(step.stop.coordinates);
                    const amapUrl = `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${encodeURIComponent(step.stop.title)}&coordinate=gaode&callnative=1`;
                    return (
                      <div key={step.stop.id} className="space-y-1.5">
                        {step.lunchBeforeStop ? (
                          <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1.5 text-[11px] font-extrabold text-[#92400E] dark:text-[#F59E0B]">
                            <span>
                              {isEn ? 'Break' : 'Pause'} · {step.lunchBeforeStop.startTime}–{step.lunchBeforeStop.endTime} ({step.lunchBeforeStop.durationMinutes} min)
                            </span>
                          </div>
                        ) : null}

                        {/* Travel Leg Pill */}
                        <div className="flex items-center gap-2 pl-2 text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                          <span className="h-3 w-0.5 bg-[#064E3B]/40 dark:bg-[#10B981]/50" />
                          <span>
                            {transportLabels[transportMode]} {step.travelMinutes} min
                            {step.bufferMinutes > 0 ? ` (+${step.bufferMinutes}m)` : ''} · {step.distanceKm} km · ~¥{step.estimatedCostCny}
                          </span>
                          {step.trafficLevel === 'peak' ? (
                            <span className="rounded-full bg-[#F59E0B]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#92400E] dark:text-[#F59E0B]">
                              {isEn ? 'Peak traffic' : 'Heure de pointe'}
                            </span>
                          ) : null}
                        </div>

                        {/* Stop Card */}
                        <div
                          data-deal-card="true"
                          className="rounded-2xl border border-[#E2E7DC] border-l-4 border-l-[#064E3B] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:border-l-[#10B981] dark:bg-[#091812]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-black text-[#F59E0B]">
                                {step.order}
                              </span>
                              <div className="min-w-0">
                                <Link
                                  href={`/${locale}/places/${step.stop.slug}`}
                                  className="block truncate text-xs font-black text-[#0B1F17] hover:underline dark:text-white sm:text-sm"
                                >
                                  {step.stop.title}
                                </Link>
                                <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                                  {step.stop.addressZh}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-black text-[#064E3B] dark:bg-[#12271F] dark:text-[#34D399]">
                              {step.arrivalTime}–{step.departureTime}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                              <span>{step.visitMinutes} min</span>
                              {step.waitMinutes > 0 ? (
                                <span className="text-[#92400E] dark:text-[#F59E0B]">
                                  · +{step.waitMinutes}m {isEn ? 'wait' : 'attente'}
                                </span>
                              ) : null}
                              {step.outsideHoursWarning ? (
                                <span className="rounded bg-[#F59E0B]/20 px-1.5 py-0.5 text-[#92400E] dark:text-[#F59E0B]">
                                  {isEn ? 'Near closing' : 'Proche fermeture'}
                                </span>
                              ) : null}
                            </div>
                            <a
                              href={amapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-[#053F30]"
                            >
                              <span>Amap ↗</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Unscheduled overflow notice */}
              {plan.unscheduled.length > 0 ? (
                <div className="rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-3 py-2 text-xs font-bold text-[#92400E] dark:text-[#F59E0B]">
                  {isEn
                    ? `${plan.unscheduled.length} stop(s) exceed daily hours — add +1 day to fit all.`
                    : `${plan.unscheduled.length} lieu(x) dépassent la journée — ajoutez +1 jour.`}
                </div>
              ) : null}

              {/* Save to Sourcing Trips CTA */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
                {savedTripId ? (
                  <Link
                    href={`/${locale}/saved`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    <span>{isEn ? 'Saved! Open Sourcing Trips →' : 'Enregistré ! Voir mes voyages →'}</span>
                  </Link>
                ) : isAuthenticated ? (
                  <button
                    type="button"
                    disabled={savingTrip}
                    onClick={() => void handleSaveTrip()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-60"
                  >
                    <span>
                      {savingTrip
                        ? isEn
                          ? 'Saving…'
                          : 'Enregistrement…'
                        : isEn
                          ? 'Save as Sourcing Trip'
                          : 'Enregistrer dans mes voyages'}
                    </span>
                  </button>
                ) : (
                  <Link
                    href={`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/planner`)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#064E3B] px-4 py-2 text-xs font-extrabold text-[#064E3B] dark:border-[#34D399] dark:text-[#34D399]"
                  >
                    <span>{isEn ? 'Sign in to save trip' : 'Connexion pour enregistrer'}</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
