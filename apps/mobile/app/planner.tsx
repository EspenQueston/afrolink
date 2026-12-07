import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  GUANGDONG_MARKETS,
  GUANGDONG_SOURCING_ROUTES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import {
  optimizeMultiDayItinerary,
  type ItineraryOptimizationResult,
  type ItineraryStopInput,
  type TransportMode
} from '@afrolink/domain';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { wgs84ToGcj02 } from '@afrolink/utils';
import { PILOT_LISTINGS_SNAPSHOT } from '../src/data/pilot-listings';
import { mobileApiRequest } from '../src/services/api';
import { detectMobileCurrentLocation } from '../src/services/location';
import { useMobileUiStore } from '../src/store/ui-store';
import { colors, radius, shadow, useAppTheme } from '../src/theme';

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;
const START_OPTIONS = [
  { label: '08:30', min: 8 * 60 + 30 },
  { label: '09:00', min: 9 * 60 },
  { label: '09:30', min: 9 * 60 + 30 }
] as const;
const LUNCH_OPTIONS = [0, 45, 60] as const;
const BUFFER_OPTIONS = [10, 15, 20] as const;

function resolveRouteMarketIds(routeId: string | undefined): string[] {
  if (!routeId) return [];
  const route = GUANGDONG_SOURCING_ROUTES.find((r) => r.id === routeId);
  if (!route) return [];
  const nums = new Set(route.marketNumbers);
  return GUANGDONG_MARKETS.filter((m) => nums.has(m.number)).map((m) => m.id);
}

export default function MobileItineraryPlannerScreen() {
  const { route: routeParam } = useLocalSearchParams<{ route?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const snapshot = useMemo(
    () => PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'],
    [isEn]
  );
  const [listings, setListings] = useState<ListingPublicSummary[]>(snapshot);

  // Sync latest listings from Web/Admin API (graceful offline fallback to snapshot)
  useEffect(() => {
    let active = true;
    void mobileApiRequest<{ items?: ListingPublicSummary[] }>(
      `/catalog/listings?locale=${locale}&limit=200`
    )
      .then((res) => {
        if (active && res.ok && Array.isArray(res.data.items) && res.data.items.length > 0) {
          setListings(res.data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [locale]);

  const initialRoute = useMemo(
    () => (routeParam ? GUANGDONG_SOURCING_ROUTES.find((r) => r.id === routeParam) ?? null : null),
    [routeParam]
  );

  const initialSelected = useMemo(() => {
    const fromRoute = resolveRouteMarketIds(routeParam);
    if (fromRoute.length > 0) return fromRoute;
    const gz = snapshot.filter((l) => l.cityCode === 'guangzhou').slice(0, 2);
    const fs = snapshot.filter((l) => l.cityCode === 'foshan').slice(0, 2);
    return [...gz, ...fs].map((l) => l.id);
  }, [snapshot, routeParam]);

  const [activeRouteId, setActiveRouteId] = useState<string | null>(initialRoute?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelected);
  const [days, setDays] = useState<number>(initialRoute ? 1 : 2);
  const [transportMode, setTransportMode] = useState<TransportMode>('moto');
  const [originCity, setOriginCity] = useState<GuangdongCityKey | 'gps'>(
    initialRoute?.cityCode ?? (userLocation ? 'gps' : 'guangzhou')
  );
  const [dayStartMinutes, setDayStartMinutes] = useState<number>(9 * 60);
  const [lunchBreakMinutes, setLunchBreakMinutes] = useState<number>(45);
  const [bufferPercent, setBufferPercent] = useState<number>(15);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [plan, setPlan] = useState<ItineraryOptimizationResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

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

  const buildLocalFallback = useCallback((): ItineraryOptimizationResult | null => {
    const byId = new Map(listings.map((l) => [l.id, l]));
    const stops: ItineraryStopInput[] = [];
    for (const id of selectedIds) {
      const item = byId.get(id);
      if (!item) continue;
      stops.push({
        id: item.id,
        slug: item.slug,
        title: item.commonName ?? item.title,
        cityCode: item.cityCode,
        districtName: item.districtName,
        categoryKey: item.categoryKey,
        addressZh: item.addressZh,
        addressTranslated: item.addressTranslated,
        coordinates: item.coordinatesWgs84
      });
    }
    if (stops.length === 0) return null;
    return optimizeMultiDayItinerary({
      days,
      origin,
      stops,
      transportMode,
      dayStartMinutes,
      lunchBreakMinutes,
      bufferPercent
    });
  }, [listings, selectedIds, days, origin, transportMode, dayStartMinutes, lunchBreakMinutes, bufferPercent]);

  const runOptimize = useCallback(async () => {
    if (selectedIds.length === 0) {
      setPlan(null);
      return;
    }
    setSaveMsg(null);
    // Compute instant local plan immediately for zero-latency mobile feel
    const instant = buildLocalFallback();
    if (instant) {
      setPlan(instant);
      setActiveDayIdx(0);
    }

    // Upgrade with backend API (includes confirmed DB hours + live Amap traffic when configured)
    try {
      const res = await mobileApiRequest<ItineraryOptimizationResult>('/trips/optimize', {
        method: 'POST',
        idempotencyPrefix: 'mob-opt',
        body: {
          listingIds: selectedIds,
          days,
          transportMode,
          origin,
          dayStartMinutes,
          lunchBreakMinutes,
          bufferPercent,
          locale
        }
      });
      if (res.ok && Array.isArray(res.data.days)) {
        setPlan(res.data);
      }
    } catch {
      // Offline fallback already rendered
    }
  }, [
    selectedIds,
    buildLocalFallback,
    days,
    transportMode,
    origin,
    dayStartMinutes,
    lunchBreakMinutes,
    bufferPercent,
    locale
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runOptimize();
    }, 150);
    return () => clearTimeout(timer);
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
        l.districtName.toLowerCase().includes(q)
      );
    });
  }, [listings, query, cityFilter]);

  const handleSaveTrip = async () => {
    if (!plan || plan.days.length === 0) return;
    if (!userEmail) {
      router.push('/(auth)/sign-in');
      return;
    }
    setSaving(true);
    try {
      const title = isEn
        ? `${plan.days.length}-Day Guangdong Route (${plan.summary.totalStopsScheduled})`
        : `Itinéraire Guangdong ${plan.days.length}j (${plan.summary.totalStopsScheduled})`;
      const created = await mobileApiRequest<{ trip?: { id?: string }; id?: string }>('/trips', {
        method: 'POST',
        idempotencyPrefix: 'mob-trip-opt',
        body: {
          title,
          city: (plan.days[0]?.primaryCityCode as GuangdongCityKey) ?? 'guangzhou',
          objective: `${plan.transportMode} · ${plan.summary.totalDistanceKm} km`
        }
      });
      const tripId = created.data.trip?.id ?? created.data.id;
      if (created.ok && tripId) {
        for (const d of plan.days) {
          for (const s of d.stops) {
            await mobileApiRequest(`/trips/${tripId}/items`, {
              method: 'POST',
              idempotencyPrefix: 'mob-trip-stop',
              body: {
                listingId: s.stop.id,
                dayNumber: d.dayNumber,
                note: `${s.arrivalTime}–${s.departureTime} (${s.travelMinutes}m)`
              }
            });
          }
        }
        setSaveMsg(isEn ? 'Saved to Trips ✓' : 'Enregistré dans Voyages ✓');
      }
    } finally {
      setSaving(false);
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
    const ids = resolveRouteMarketIds(routeId);
    if (ids.length === 0) return;
    setActiveRouteId(route.id);
    setSelectedIds(ids);
    setDays(1);
    if (route.cityCode) setOriginCity(route.cityCode);
  };

  const activeDay = plan?.days[activeDayIdx] ?? plan?.days[0] ?? null;

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]} numberOfLines={1}>
          {isEn ? 'Smart Planner (1–7d)' : 'Itinéraire (1–7j)'}
        </Text>
        <Pressable
          onPress={() => setPickerOpen((v) => !v)}
          style={[styles.placesBtn, { backgroundColor: colors.emerald }]}
        >
          <Ionicons name="add" size={14} color={colors.gold} />
          <Text style={styles.placesBtnText}>{selectedIds.length}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {/* 1. Compact Parameters Card */}
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.kicker, { color: tc.textMuted }]}>
            {isEn ? 'DAYS (1–7)' : 'JOURS (1–7)'}
          </Text>
          <View style={styles.row7}>
            {DAY_OPTIONS.map((d) => {
              const active = days === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDays(d)}
                  style={[
                    styles.dayPill,
                    {
                      backgroundColor: active ? colors.emerald : tc.sand,
                      borderColor: active ? colors.emerald : tc.line
                    }
                  ]}
                >
                  <Text style={[styles.dayPillText, { color: active ? colors.white : tc.ink }]}>
                    {d}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.kicker, { color: tc.textMuted, marginTop: 10 }]}>
            {isEn ? 'TRANSPORT' : 'TRANSPORT'}
          </Text>
          <View style={styles.row4}>
            {(['moto', 'metro', 'taxi', 'car', 'walk'] as TransportMode[]).map((m) => {
              const active = transportMode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setTransportMode(m)}
                  style={[
                    styles.modePill,
                    {
                      backgroundColor: active ? colors.emerald : tc.sand,
                      borderColor: active ? colors.emerald : tc.line
                    }
                  ]}
                >
                  <Text
                    style={[styles.modePillText, { color: active ? colors.white : tc.ink }]}
                    numberOfLines={1}
                  >
                    {transportLabels[m]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.kicker, { color: tc.textMuted, marginTop: 10 }]}>
            {isEn ? 'DEPARTURE' : 'DÉPART'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
            <Pressable
              onPress={() => {
                setOriginCity('gps');
                if (!userLocation) {
                  void detectMobileCurrentLocation(locale).then((r) => {
                    if (r.ok) setUserLocation(r.location);
                  });
                }
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: originCity === 'gps' ? colors.gold : tc.sand,
                  borderColor: originCity === 'gps' ? colors.gold : tc.line
                }
              ]}
            >
              <Text style={[styles.chipText, { color: originCity === 'gps' ? colors.ink : tc.ink }]}>
                GPS
              </Text>
            </Pressable>
            {GUANGDONG_CITIES.map((c) => {
              const active = originCity === c.code;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => setOriginCity(c.code)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.emerald : tc.sand,
                      borderColor: active ? colors.emerald : tc.line
                    }
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? colors.white : tc.ink }]}>
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.miniControls}>
            <Pressable
              onPress={() => {
                const idx = START_OPTIONS.findIndex((o) => o.min === dayStartMinutes);
                setDayStartMinutes(START_OPTIONS[(idx + 1) % START_OPTIONS.length]!.min);
              }}
              style={[styles.miniPill, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Text style={[styles.miniPillText, { color: tc.ink }]}>
                {START_OPTIONS.find((o) => o.min === dayStartMinutes)?.label ?? '09:00'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const idx = LUNCH_OPTIONS.indexOf(lunchBreakMinutes as 0 | 45 | 60);
                setLunchBreakMinutes(LUNCH_OPTIONS[(idx + 1) % LUNCH_OPTIONS.length]!);
              }}
              style={[styles.miniPill, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Text style={[styles.miniPillText, { color: tc.ink }]}>
                {isEn ? 'Break' : 'Pause'} {lunchBreakMinutes}m
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const idx = BUFFER_OPTIONS.indexOf(bufferPercent as 10 | 15 | 20);
                setBufferPercent(BUFFER_OPTIONS[(idx + 1) % BUFFER_OPTIONS.length]!);
              }}
              style={[styles.miniPill, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Text style={[styles.miniPillText, { color: tc.ink }]}>+{bufferPercent}%</Text>
            </Pressable>
          </View>
        </View>

        {/* 1b. Quick-Load 11 Express Routes */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
          {GUANGDONG_SOURCING_ROUTES.map((r) => {
            const active = activeRouteId === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => applyExpressRoute(r.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.gold : tc.white,
                    borderColor: active ? colors.gold : tc.line
                  }
                ]}
              >
                <Text style={[styles.chipText, { color: active ? colors.ink : tc.ink }]}>
                  {isEn ? r.goalEn : r.goalFr} ({r.marketNumbers.length})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* 2. Collapsible Place Picker */}
        {pickerOpen ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <View style={styles.pickerHead}>
              <Text style={[styles.sectionTitle, { color: tc.ink }]}>
                {isEn ? 'Select places' : 'Choisir les lieux'} ({selectedIds.length})
              </Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: colors.emerald }}>
                  {isEn ? 'Done' : 'OK'}
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={isEn ? 'Search market, hotel, freight…' : 'Chercher marché, hôtel, fret…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.searchInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
              <Pressable
                onPress={() => setCityFilter('')}
                style={[
                  styles.chip,
                  {
                    backgroundColor: cityFilter === '' ? colors.emerald : tc.sand,
                    borderColor: cityFilter === '' ? colors.emerald : tc.line
                  }
                ]}
              >
                <Text style={[styles.chipText, { color: cityFilter === '' ? colors.white : tc.ink }]}>
                  {isEn ? 'All' : 'Tout'}
                </Text>
              </Pressable>
              {GUANGDONG_CITIES.map((c) => (
                <Pressable
                  key={c.code}
                  onPress={() => setCityFilter(c.code)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: cityFilter === c.code ? colors.emerald : tc.sand,
                      borderColor: cityFilter === c.code ? colors.emerald : tc.line
                    }
                  ]}
                >
                  <Text style={[styles.chipText, { color: cityFilter === c.code ? colors.white : tc.ink }]}>
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={{ gap: 6, marginTop: 8 }}>
              {filteredListings.slice(0, 25).map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => togglePlace(item.id)}
                    style={[
                      styles.pickRow,
                      {
                        backgroundColor: checked ? tc.emeraldSoft : tc.sand,
                        borderColor: checked ? colors.emerald : tc.line
                      }
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickTitle, { color: tc.ink }]} numberOfLines={1}>
                        {item.commonName ?? item.title}
                      </Text>
                      <Text style={[styles.pickSub, { color: tc.textMuted }]} numberOfLines={1}>
                        {formatCityLabel(item.cityCode)} · {item.districtName}
                      </Text>
                    </View>
                    <Ionicons
                      name={checked ? 'checkmark-circle' : 'add-circle-outline'}
                      size={20}
                      color={checked ? colors.emerald : tc.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* 3. Optimized Schedule */}
        {plan && plan.days.length > 0 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <View style={styles.kpiRow}>
              <View style={[styles.kpiTile, { backgroundColor: tc.sand }]}>
                <Text style={[styles.kpiVal, { color: tc.ink }]}>{plan.summary.totalStopsScheduled}</Text>
                <Text style={[styles.kpiLab, { color: tc.textMuted }]}>{isEn ? 'Stops' : 'Lieux'}</Text>
              </View>
              <View style={[styles.kpiTile, { backgroundColor: tc.sand }]}>
                <Text style={[styles.kpiVal, { color: colors.emerald }]}>{plan.summary.totalDistanceKm} km</Text>
                <Text style={[styles.kpiLab, { color: tc.textMuted }]}>Distance</Text>
              </View>
              <View style={[styles.kpiTile, { backgroundColor: tc.sand }]}>
                <Text style={[styles.kpiVal, { color: tc.ink }]}>{plan.summary.totalTravelMinutes}m</Text>
                <Text style={[styles.kpiLab, { color: tc.textMuted }]}>{isEn ? 'Transit' : 'Trajet'}</Text>
              </View>
              <View style={[styles.kpiTile, { backgroundColor: tc.sand }]}>
                <Text style={[styles.kpiVal, { color: colors.emerald }]}>¥{plan.summary.totalEstimatedCostCny}</Text>
                <Text style={[styles.kpiLab, { color: tc.textMuted }]}>{isEn ? 'Fare' : 'Coût'}</Text>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
              {plan.days.map((d, idx) => {
                const active = activeDay?.dayNumber === d.dayNumber;
                return (
                  <Pressable
                    key={d.dayNumber}
                    onPress={() => setActiveDayIdx(idx)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.emerald : tc.sand,
                        borderColor: active ? colors.emerald : tc.line
                      }
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.white : tc.ink }]}>
                      {isEn ? `Day ${d.dayNumber}` : `Jour ${d.dayNumber}`} · {formatCityLabel(d.primaryCityCode)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {activeDay ? (
              <View style={{ gap: 8, marginTop: 10 }}>
                {activeDay.stops.map((step) => {
                  const gcj = wgs84ToGcj02(step.stop.coordinates);
                  const amapUrl = `https://uri.amap.com/marker?position=${gcj.lng.toFixed(6)},${gcj.lat.toFixed(6)}&name=${encodeURIComponent(step.stop.title)}&coordinate=gaode&callnative=1`;
                  return (
                    <View key={step.stop.id} style={{ gap: 5 }}>
                      {step.lunchBeforeStop ? (
                        <View style={styles.lunchBanner}>
                          <Text style={styles.lunchText}>
                            {isEn ? 'Break' : 'Pause'} · {step.lunchBeforeStop.startTime}–{step.lunchBeforeStop.endTime} ({step.lunchBeforeStop.durationMinutes}m)
                          </Text>
                        </View>
                      ) : null}

                      <Text style={[styles.legText, { color: tc.textMuted }]}>
                        ↓ {transportLabels[transportMode]} {step.travelMinutes}m
                        {step.bufferMinutes > 0 ? ` (+${step.bufferMinutes}m)` : ''} · {step.distanceKm} km · ~¥{step.estimatedCostCny}
                        {step.trafficLevel === 'peak' ? (isEn ? ' · Peak' : ' · Pointe') : ''}
                      </Text>

                      <View
                        style={[
                          styles.stopCard,
                          { backgroundColor: tc.sand, borderColor: tc.line, borderLeftColor: colors.emerald }
                        ]}
                      >
                        <View style={styles.stopHead}>
                          <View style={styles.orderCircle}>
                            <Text style={styles.orderText}>{step.order}</Text>
                          </View>
                          <Pressable
                            onPress={() => router.push(`/listings/${step.stop.slug}`)}
                            style={{ flex: 1 }}
                          >
                            <Text style={[styles.stopTitle, { color: tc.ink }]} numberOfLines={1}>
                              {step.stop.title}
                            </Text>
                            <Text style={[styles.stopZh, { color: tc.textMuted }]} numberOfLines={1}>
                              {step.stop.addressZh}
                            </Text>
                          </Pressable>
                          <Text style={[styles.timeBadge, { backgroundColor: tc.white, color: colors.emerald }]}>
                            {step.arrivalTime}–{step.departureTime}
                          </Text>
                        </View>
                        <View style={styles.stopFoot}>
                          <Text style={[styles.stopMeta, { color: tc.textMuted }]}>
                            {step.visitMinutes} min{step.outsideHoursWarning ? (isEn ? ' · Near close' : ' · Fin proche') : ''}
                          </Text>
                          <Pressable
                            onPress={() => void Linking.openURL(amapUrl)}
                            style={styles.amapPill}
                          >
                            <Text style={styles.amapPillText}>Amap ↗</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {saveMsg ? (
              <Text style={[styles.saveNotice, { color: colors.emerald }]}>{saveMsg}</Text>
            ) : null}

            <Pressable
              disabled={saving}
              onPress={() => void handleSaveTrip()}
              style={[styles.saveBtn, { backgroundColor: colors.emerald }]}
            >
              <Text style={styles.saveBtnText}>
                {saving
                  ? isEn
                    ? 'Saving…'
                    : 'Enregistrement…'
                  : isEn
                    ? 'Save as Sourcing Trip'
                    : 'Enregistrer dans mes voyages'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '900' },
  placesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill
  },
  placesBtnText: { color: colors.white, fontSize: 12, fontWeight: '900' },
  container: { padding: 12, gap: 12 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    ...shadow.card
  },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 6 },
  row7: { flexDirection: 'row', gap: 5 },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1
  },
  dayPillText: { fontSize: 12, fontWeight: '900' },
  row4: { flexDirection: 'row', gap: 6 },
  modePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 1
  },
  modePillText: { fontSize: 11, fontWeight: '800' },
  hChips: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1
  },
  chipText: { fontSize: 11, fontWeight: '800' },
  miniControls: { flexDirection: 'row', gap: 6, marginTop: 10 },
  miniPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1
  },
  miniPillText: { fontSize: 11, fontWeight: '800' },
  pickerHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  sectionTitle: { fontSize: 14, fontWeight: '900' },
  searchInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    marginBottom: 8
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1
  },
  pickTitle: { fontSize: 12.5, fontWeight: '800' },
  pickSub: { fontSize: 10.5, fontWeight: '600', marginTop: 1 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  kpiTile: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  kpiVal: { fontSize: 16, fontWeight: '900' },
  kpiLab: { fontSize: 10, fontWeight: '700', marginTop: 1 },
  lunchBanner: {
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  lunchText: { fontSize: 11, fontWeight: '800', color: '#92400E' },
  legText: { fontSize: 11, fontWeight: '700', paddingLeft: 6 },
  stopCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 10,
    gap: 6
  },
  stopHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  orderCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center'
  },
  orderText: { color: colors.gold, fontSize: 11, fontWeight: '900' },
  stopTitle: { fontSize: 13, fontWeight: '900' },
  stopZh: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  timeBadge: {
    fontSize: 10.5,
    fontWeight: '900',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8
  },
  stopFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stopMeta: { fontSize: 10.5, fontWeight: '700' },
  amapPill: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill
  },
  amapPillText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  saveNotice: { marginTop: 10, textAlign: 'center', fontSize: 12, fontWeight: '800' },
  saveBtn: {
    marginTop: 12,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center'
  },
  saveBtnText: { color: colors.white, fontSize: 13, fontWeight: '900' }
});
