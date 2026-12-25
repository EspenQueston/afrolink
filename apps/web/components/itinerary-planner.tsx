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

type MobileTab = 'plan' | 'places' | 'options';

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

function resolveRouteListingIds(routeId: string | null | undefined): string[] {
  if (!routeId) return [];
  const route = GUANGDONG_SOURCING_ROUTES.find((r) => r.id === routeId);
  if (!route) return [];
  const nums = new Set(route.marketNumbers);
  return GUANGDONG_MARKETS.filter((m) => nums.has(m.number)).map((m) => m.id);
}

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

  const defaultSelected = useMemo(() => {
    return resolveRouteListingIds(initialRouteId);
  }, [initialRouteId]);

  const [mobileTab, setMobileTab] = useState<MobileTab>(
    defaultSelected.length > 0 ? 'plan' : 'places'
  );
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
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [plan, setPlan] = useState<ItineraryOptimizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [savedTripId, setSavedTripId] = useState<string | null>(null);

  const origin = useMemo(() => {
    if (originCity === 'gps' && userLocation) {
      return { lat: userLocation.lat, lng: userLocation.lng, label: userLocation.label };
    }
    const city =
      GUANGDONG_CITIES.find((c) => c.code === (originCity === 'gps' ? 'guangzhou' : originCity)) ??
      GUANGDONG_CITIES[0]!;
    return { lat: city.center.lat, lng: city.center.lng, label: `${city.name} (${city.zhName})` };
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
  }, [selectedIds, days, transportMode, origin, dayStartMinutes, lunchBreakMinutes, bufferPercent, locale, isEn]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void runOptimize();
    }, 160);
    return () => window.clearTimeout(t);
  }, [runOptimize]);

  const togglePlace = (id: string) => {
    setActiveRouteId(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 28 ? [...prev, id] : prev
    );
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
    setMobileTab('plan');
  };

  const selectedListings = useMemo(() => {
    const map = new Map(listings.map((l) => [l.id, l]));
    return selectedIds.map((id) => map.get(id)).filter((x): x is ListingPublicSummary => Boolean(x));
  }, [listings, selectedIds]);

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (cityFilter && l.cityCode !== cityFilter) return false;
      if (categoryFilter && l.categoryKey !== categoryFilter) return false;
      if (!q) return true;
      return (
        (l.commonName ?? l.title).toLowerCase().includes(q) ||
        l.addressZh.toLowerCase().includes(q) ||
        l.districtName.toLowerCase().includes(q)
      );
    });
  }, [listings, query, cityFilter, categoryFilter]);

  const quickCategories = useMemo(
    () => [
      { key: '', label: isEn ? 'All' : 'Tout' },
      { key: 'markets', label: isEn ? 'Markets' : 'Marchés' },
      { key: 'freight', label: isEn ? 'Freight' : 'Fret' },
      { key: 'accommodation', label: isEn ? 'Hotels' : 'Hôtels' },
      { key: 'restaurants', label: isEn ? 'Food' : 'Restos' },
      { key: 'sourcing', label: 'Sourcing' }
    ],
    [isEn]
  );

  const handleSaveTrip = async () => {
    if (!plan || plan.days.length === 0 || !isAuthenticated) return;
    setSavingTrip(true);
    setError(null);
    try {
      const title = isEn
        ? `${plan.days.length}-Day Guangdong Route (${plan.summary.totalStopsScheduled})`
        : `Itinéraire Guangdong ${plan.days.length}j (${plan.summary.totalStopsScheduled})`;
      const start = new Date();
      const end = new Date(start);
      end.setDate(start.getDate() + Math.max(0, plan.days.length - 1));
      const createRes = await fetch('/api/v1/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `trip-opt-${Date.now()}`
        },
        body: JSON.stringify({
          title,
          startDate: start.toISOString().slice(0, 10),
          endDate: end.toISOString().slice(0, 10)
        })
      });
      if (!createRes.ok) {
        setError(isEn ? 'Could not save trip.' : 'Impossible d’enregistrer le voyage.');
        return;
      }
      const created = (await createRes.json()) as { trip?: { id?: string }; id?: string };
      const tripId = created.trip?.id ?? created.id;
      if (!tripId) return;

      for (const d of plan.days) {
        for (const s of d.stops) {
          const noteStr = `J${d.dayNumber} | ${s.arrivalTime}–${s.departureTime} | ${transportLabels[plan.transportMode]} ${s.travelMinutes}m · ${s.distanceKm} km · ~¥${s.estimatedCostCny} | ${s.visitMinutes}m`;
          await fetch(`/api/v1/trips/${tripId}/items`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': `trip-item-${tripId}-${s.stop.id}`
            },
            body: JSON.stringify({
              listingId: s.stop.id,
              privateNote: noteStr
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

  const activeDay = plan?.days[activeDayIdx] ?? plan?.days[0] ?? null;

  return (
    <div className="w-full max-w-full min-w-0 space-y-3.5 overflow-x-hidden pb-6">
      {/* Compact Header */}
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-lg font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
            {isEn ? 'Itinerary Planner' : 'Itinéraire intelligent'}
          </h1>
          <span className="shrink-0 rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
            {days} {isEn ? (days > 1 ? 'days' : 'day') : days > 1 ? 'jours' : 'jour'}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTransportMode(transportMode === 'moto' ? 'metro' : transportMode === 'metro' ? 'taxi' : 'moto')}
            className="rounded-full border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-extrabold text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F59E0B]"
          >
            {transportLabels[transportMode]} ▾
          </button>
        </div>
      </div>

      {/* Mobile-Only 3-Step Segmented Switcher (Natural journey order: 1. Places → 2. Plan → 3. Options) */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-1 dark:border-[#223D32] dark:bg-[#091812] lg:hidden">
        {(
          [
            { k: 'places' as const, label: isEn ? 'Places' : 'Lieux', count: selectedIds.length },
            { k: 'plan' as const, label: isEn ? 'My Plan' : 'Mon Plan', ready: Boolean(plan && plan.days.length > 0) },
            { k: 'options' as const, label: isEn ? 'Options' : 'Réglages' }
          ]
        ).map((tab) => (
          <button
            key={tab.k}
            type="button"
            onClick={() => setMobileTab(tab.k)}
            className={`flex items-center justify-center gap-1.5 truncate rounded-xl py-2.5 text-xs font-extrabold transition ${
              mobileTab === tab.k
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#4B5B53] dark:text-[#C2D1C9]'
            }`}
          >
            <span className="truncate">{tab.label}</span>
            {typeof tab.count === 'number' && tab.count > 0 ? (
              <span
                className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-black ${
                  mobileTab === tab.k
                    ? 'bg-[#F59E0B] text-[#0B1F17]'
                    : 'bg-[#064E3B] text-white'
                }`}
              >
                {tab.count}
              </span>
            ) : null}
            {tab.ready && mobileTab !== tab.k ? (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
            ) : null}
          </button>
        ))}
      </div>

      {/* Main Responsive Workspace: Clean 2-Column on Desktop, Single Focused Tab on Mobile */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
        {/* LEFT COLUMN (Options + Places Picker) */}
        <div className="min-w-0 max-w-full space-y-3.5">
          {/* Options Card */}
          <section
            className={`${
              mobileTab === 'options' ? 'block' : 'hidden lg:block'
            } min-w-0 max-w-full space-y-3 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]`}
          >
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Duration (1–7 days)' : 'Durée (1–7 jours)'}
              </p>
              <div className="mt-1.5 grid grid-cols-7 gap-1">
                {DAY_OPTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`rounded-lg py-1.5 text-xs font-black transition ${
                      days === d
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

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
                    className={`truncate rounded-lg py-1.5 text-[11px] font-bold transition ${
                      transportMode === m
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                    }`}
                  >
                    {transportLabels[m]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Departure' : 'Départ'}
                </p>
                <div className="mt-1.5 flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOriginCity('gps');
                      if (!userLocation) void locateMe(locale);
                    }}
                    className={`shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-extrabold ${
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
                    className="min-w-0 flex-1 rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  >
                    {GUANGDONG_CITIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <label className="block min-w-0">
                  <span className="block truncate text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Start' : 'Heure'}
                  </span>
                  <select
                    value={dayStartMinutes}
                    onChange={(e) => setDayStartMinutes(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  >
                    {START_OPTIONS.map((o) => (
                      <option key={o.min} value={o.min}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="block truncate text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Break' : 'Pause'}
                  </span>
                  <select
                    value={lunchBreakMinutes}
                    onChange={(e) => setLunchBreakMinutes(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  >
                    {LUNCH_OPTIONS.map((o) => (
                      <option key={o.min} value={o.min}>{o.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="block truncate text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Buffer' : 'Marge'}
                  </span>
                  <select
                    value={bufferPercent}
                    onChange={(e) => setBufferPercent(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-1.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  >
                    {BUFFER_OPTIONS.map((b) => (
                      <option key={b} value={b}>+{b}%</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileTab('plan')}
              className="w-full rounded-full bg-[#064E3B] py-2.5 text-xs font-extrabold text-white lg:hidden"
            >
              {isEn ? 'View optimized plan →' : 'Voir mon itinéraire →'}
            </button>
          </section>

          {/* Places Picker Card */}
          <section
            className={`${
              mobileTab === 'places' ? 'flex' : 'hidden lg:flex'
            } min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? '1-Tap Express Routes' : 'Itinéraires Express'}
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

            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {GUANGDONG_SOURCING_ROUTES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => applyExpressRoute(r.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                    activeRouteId === r.id
                      ? 'bg-[#F59E0B] text-[#0B1F17]'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                  }`}
                >
                  {isEn ? r.goalEn : r.goalFr}
                </button>
              ))}
            </div>

            {/* Selected chips summary */}
            {selectedListings.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedListings.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => togglePlace(s.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-bold text-white"
                  >
                    <span className="max-w-[140px] truncate">{s.commonName ?? s.title}</span>
                    <span className="text-[#F59E0B]">×</span>
                  </button>
                ))}
              </div>
            ) : null}

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search market, hotel, freight...' : 'Chercher marché, hôtel, fret...'}
              className="mt-2.5 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/80 px-3 py-2 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />

            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {quickCategories.map((cat) => (
                <button
                  key={cat.key || 'all-cat'}
                  type="button"
                  onClick={() => setCategoryFilter(cat.key)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                    categoryFilter === cat.key
                      ? 'bg-[#0B1F17] text-white dark:bg-[#F59E0B] dark:text-[#0B1F17]'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="no-scrollbar mt-1 flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCityFilter('')}
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  cityFilter === ''
                    ? 'bg-[#064E3B] text-white'
                    : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {isEn ? 'All cities' : 'Toutes villes'}
              </button>
              {GUANGDONG_CITIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCityFilter(c.code)}
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                    cityFilter === c.code
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="mt-2 max-h-[380px] space-y-1.5 overflow-y-auto pr-0.5 lg:max-h-[340px]">
              {filteredListings.slice(0, 50).map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePlace(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                      checked
                        ? 'border-[#064E3B] bg-[#064E3B]/10 dark:border-[#10B981] dark:bg-[#064E3B]/30'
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
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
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

            {/* Mobile sticky CTA bar when stops are selected */}
            {selectedIds.length > 0 ? (
              <div className="sticky bottom-0 mt-3 flex items-center gap-2 border-t border-[#E2E7DC] bg-white pt-2.5 dark:border-[#223D32] dark:bg-[#12271F] lg:hidden">
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="shrink-0 rounded-full border border-[#E2E7DC] px-3 py-2.5 text-xs font-extrabold text-[#5F6E66] dark:border-[#223D32] dark:text-[#C2D1C9]"
                >
                  {isEn ? 'Clear' : 'Vider'}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('plan')}
                  className="flex-1 rounded-full bg-[#064E3B] py-2.5 text-xs font-extrabold text-white shadow-sm"
                >
                  {isEn ? `Generate plan (${selectedIds.length}) →` : `Générer le plan (${selectedIds.length}) →`}
                </button>
              </div>
            ) : null}
          </section>
        </div>

        {/* RIGHT COLUMN (Optimized Schedule — Default Visible on Mobile!) */}
        <section
          className={`${
            mobileTab === 'plan' ? 'block' : 'hidden lg:block'
          } min-w-0 max-w-full overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5`}
        >
          {error ? (
            <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>
          ) : null}

          {!plan || plan.days.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-3.5 px-2 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F5EE] text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
                <Icon name="compass" className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {loading
                    ? isEn
                      ? 'Optimizing route…'
                      : 'Calcul optimal…'
                    : isEn
                      ? 'Start your Guangdong route'
                      : 'Composez votre itinéraire'}
                </p>
                {!loading ? (
                  <p className="text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn
                      ? 'Select places or pick an express route below.'
                      : 'Sélectionnez vos lieux ou un circuit express ci-dessous.'}
                  </p>
                ) : null}
              </div>
              {!loading ? (
                <>
                  <button
                    type="button"
                    onClick={() => setMobileTab('places')}
                    className="rounded-full bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white lg:hidden"
                  >
                    {isEn ? '+ Choose places' : '+ Choisir mes lieux'}
                  </button>
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {GUANGDONG_SOURCING_ROUTES.slice(0, 3).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => applyExpressRoute(r.id)}
                        className="rounded-full border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-1.5 text-[11px] font-bold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      >
                        ⚡ {isEn ? r.goalEn : r.goalFr}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Compact 4-Metric Bar */}
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: isEn ? 'Stops' : 'Lieux', value: String(plan.summary.totalStopsScheduled) },
                  { label: 'km', value: String(plan.summary.totalDistanceKm) },
                  { label: isEn ? 'Transit' : 'Trajet', value: `${plan.summary.totalTravelMinutes}m` },
                  { label: isEn ? 'Fare' : 'Coût', value: `¥${plan.summary.totalEstimatedCostCny}` }
                ].map((k) => (
                  <div key={k.label} className="rounded-xl bg-[#F3F5EE] p-2 text-center dark:bg-[#091812]">
                    <p className="text-sm font-black text-[#0B1F17] dark:text-white sm:text-base">{k.value}</p>
                    <p className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">{k.label}</p>
                  </div>
                ))}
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

              {/* Timeline */}
              {activeDay ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    <span>{activeDay.estimatedStartTime} → {activeDay.estimatedEndTime}</span>
                    <span>{isEn ? 'Return' : 'Retour'} ~{activeDay.returnToOriginMinutes}m</span>
                  </div>

                  {activeDay.stops.map((step) => {
                    const gcj = wgs84ToGcj02(step.stop.coordinates);
                    const amapUrl = `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${encodeURIComponent(step.stop.title)}&coordinate=gaode&callnative=1`;
                    return (
                      <div key={step.stop.id} className="space-y-1.5">
                        {step.lunchBeforeStop ? (
                          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1.5 text-[11px] font-extrabold text-[#92400E] dark:text-[#F59E0B]">
                            {isEn ? 'Break' : 'Pause'} · {step.lunchBeforeStop.startTime}–{step.lunchBeforeStop.endTime}
                          </div>
                        ) : null}

                        <div className="flex items-center gap-2 pl-2 text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                          <span className="h-3 w-0.5 bg-[#064E3B]/40 dark:bg-[#10B981]/50" />
                          <span>
                            {transportLabels[transportMode]} {step.travelMinutes}m · {step.distanceKm} km · ~¥{step.estimatedCostCny}
                          </span>
                        </div>

                        <div className="rounded-2xl border border-[#E2E7DC] border-l-4 border-l-[#064E3B] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:border-l-[#10B981] dark:bg-[#091812]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-black text-[#F59E0B]">
                                {step.order}
                              </span>
                              <div className="min-w-0">
                                <Link
                                  href={`/${locale}/places/${step.stop.slug}`}
                                  className="block truncate text-xs font-black text-[#0B1F17] hover:underline dark:text-white"
                                >
                                  {step.stop.title}
                                </Link>
                                <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                                  {step.stop.addressZh}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-black text-[#064E3B] dark:bg-[#12271F] dark:text-[#34D399]">
                              {step.arrivalTime}–{step.departureTime}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                                {step.visitMinutes} min
                              </span>
                              {step.openStatusAtArrival === 'open_confirmed' ? (
                                <span className="rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                                  {isEn ? 'Open at arrival ✓' : 'Ouvert à l’arrivée ✓'}
                                </span>
                              ) : step.openStatusAtArrival === 'closing_soon' || step.outsideHoursWarning ? (
                                <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                                  {isEn ? 'Closing soon' : 'Ferme bientôt'}
                                </span>
                              ) : step.openStatusAtArrival === 'closed_risk' ? (
                                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-extrabold text-red-700">
                                  {isEn ? 'Likely closed' : 'Fermé à l’arrivée'}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => togglePlace(step.stop.id)}
                                aria-label={isEn ? 'Remove stop' : 'Retirer'}
                                className="rounded-full border border-[#E2E7DC] bg-white px-2 py-1 text-[10px] font-extrabold text-[#5F6E66] hover:border-red-400 hover:text-red-600 dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]"
                              >
                                ×
                              </button>
                              <a
                                href={amapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full bg-[#064E3B] px-2.5 py-1 text-[10px] font-extrabold text-white"
                              >
                                Amap ↗
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Sprint 3: Along-the-Route Contextual Suggestions (Nearby Cargo / Restaurant) */}
                  {activeDay.alongTheRouteSuggestions && activeDay.alongTheRouteSuggestions.length > 0 ? (
                    <div className="mt-3 space-y-2 rounded-2xl border border-dashed border-[#064E3B]/30 bg-[#F3F5EE]/70 p-3 dark:border-[#34D399]/30 dark:bg-[#091812]">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                        {isEn ? 'Along your route' : 'Sur votre route'}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {activeDay.alongTheRouteSuggestions.map((sug) => (
                          <Link
                            key={sug.id}
                            href={`/${locale}/places/${sug.slug}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119]"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-black text-[#0B1F17] dark:text-white">
                                {sug.categoryKey === 'freight' ? '📦 ' : '🍽 '}
                                {sug.title}
                              </p>
                              <p className="truncate text-[10.5px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                                {isEn ? sug.reasonEn : sug.reasonFr}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#132A20] dark:text-[#34D399]">
                              ~{sug.travelMinutesEstimate}m
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
                <button
                  type="button"
                  onClick={() => setMobileTab('places')}
                  className="rounded-full border border-[#E2E7DC] px-3.5 py-2 text-xs font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:text-white lg:hidden"
                >
                  {isEn ? 'Edit places' : 'Modifier lieux'}
                </button>
                {savedTripId ? (
                  <Link
                    href={`/${locale}/saved`}
                    className="rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    {isEn ? 'Open Trips →' : 'Voir mes voyages →'}
                  </Link>
                ) : isAuthenticated ? (
                  <button
                    type="button"
                    disabled={savingTrip}
                    onClick={() => void handleSaveTrip()}
                    className="rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    {savingTrip ? '…' : isEn ? 'Save Trip' : 'Enregistrer'}
                  </button>
                ) : (
                  <Link
                    href={`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/planner`)}`}
                    className="rounded-full border border-[#064E3B] px-4 py-2 text-xs font-extrabold text-[#064E3B] dark:border-[#34D399] dark:text-[#34D399]"
                  >
                    {isEn ? 'Sign in to save' : 'Connexion'}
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
