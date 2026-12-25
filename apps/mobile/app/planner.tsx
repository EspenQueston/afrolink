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
import { colors, radius, shadow, tactile, useAppTheme } from '../src/theme';

type PlannerTab = 'plan' | 'places' | 'options';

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

  const snapshot = useMemo(() => PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'], [isEn]);
  const [listings, setListings] = useState<ListingPublicSummary[]>(snapshot);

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
    return resolveRouteMarketIds(routeParam);
  }, [routeParam]);

  const [tab, setTab] = useState<PlannerTab>(initialSelected.length > 0 ? 'plan' : 'places');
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

  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [plan, setPlan] = useState<ItineraryOptimizationResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const origin = useMemo(() => {
    if (originCity === 'gps' && userLocation) {
      return { lat: userLocation.lat, lng: userLocation.lng, label: userLocation.label };
    }
    const city =
      GUANGDONG_CITIES.find((c) => c.code === (originCity === 'gps' ? 'guangzhou' : originCity)) ??
      GUANGDONG_CITIES[0]!;
    return { lat: city.center.lat, lng: city.center.lng, label: `${city.name} (${city.zhName})` };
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
    const instant = buildLocalFallback();
    if (instant) {
      setPlan(instant);
      setActiveDayIdx(0);
    }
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
  }, [selectedIds, buildLocalFallback, days, transportMode, origin, dayStartMinutes, lunchBreakMinutes, bufferPercent, locale]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runOptimize();
    }, 150);
    return () => clearTimeout(timer);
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
    const ids = resolveRouteMarketIds(routeId);
    if (ids.length === 0) return;
    setActiveRouteId(route.id);
    setSelectedIds(ids);
    setDays(1);
    if (route.cityCode) setOriginCity(route.cityCode);
    setTab('plan');
  };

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
      const start = new Date();
      const end = new Date(start);
      end.setDate(start.getDate() + Math.max(0, plan.days.length - 1));
      const created = await mobileApiRequest<{ trip?: { id?: string }; id?: string }>('/trips', {
        method: 'POST',
        idempotencyPrefix: 'mob-trip-opt',
        body: {
          title,
          startDate: start.toISOString().slice(0, 10),
          endDate: end.toISOString().slice(0, 10)
        }
      });
      const tripId = created.data.trip?.id ?? created.data.id;
      if (created.ok && tripId) {
        for (const d of plan.days) {
          for (const s of d.stops) {
            const noteStr = `J${d.dayNumber} | ${s.arrivalTime}–${s.departureTime} | ${transportLabels[plan.transportMode]} ${s.travelMinutes}m · ${s.distanceKm} km · ~¥${s.estimatedCostCny} | ${s.visitMinutes}m`;
            await mobileApiRequest(`/trips/${tripId}/items`, {
              method: 'POST',
              idempotencyPrefix: 'mob-trip-stop',
              body: {
                listingId: s.stop.id,
                privateNote: noteStr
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

  const activeDay = plan?.days[activeDayIdx] ?? plan?.days[0] ?? null;

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        {router.canGoBack() ? (
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={tc.ink} />
          </Pressable>
        ) : (
          <View style={styles.backBtn} />
        )}
        <Text style={[styles.topTitle, { color: tc.ink }]} numberOfLines={1}>
          {isEn ? `Planner · ${days}d` : `Itinéraire · ${days}j`}
        </Text>
        <Pressable
          onPress={() => setTransportMode(transportMode === 'moto' ? 'metro' : transportMode === 'metro' ? 'taxi' : 'moto')}
          style={[styles.modeQuickBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
        >
          <Text style={[styles.modeQuickText, { color: colors.emerald }]}>
            {transportLabels[transportMode]}
          </Text>
        </Pressable>
      </View>

      {/* Clean 3-Tab Segmented Control (Natural order: 1. Places → 2. My Plan → 3. Options) */}
      <View style={[styles.tabBar, { backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        {(
          [
            { k: 'places' as const, label: isEn ? 'Places' : 'Lieux', count: selectedIds.length },
            { k: 'plan' as const, label: isEn ? 'My Plan' : 'Mon Plan', ready: Boolean(plan && plan.days.length > 0) },
            { k: 'options' as const, label: isEn ? 'Options' : 'Réglages' }
          ]
        ).map((item) => {
          const active = tab === item.k;
          return (
            <Pressable
              key={item.k}
              onPress={() => setTab(item.k)}
              style={({ pressed }) => [
                styles.tabBtn,
                active && { backgroundColor: colors.emerald },
                pressed && tactile.buttonPressed
              ]}
            >
              <Text style={[styles.tabBtnText, { color: active ? colors.white : tc.textSecondary }]}>
                {item.label}
              </Text>
              {typeof item.count === 'number' && item.count > 0 ? (
                <View
                  style={[
                    styles.tabBadge,
                    { backgroundColor: active ? colors.gold : colors.emerald }
                  ]}
                >
                  <Text style={[styles.tabBadgeText, { color: active ? colors.ink : colors.white }]}>
                    {item.count}
                  </Text>
                </View>
              ) : null}
              {item.ready && !active ? <View style={styles.readyDot} /> : null}
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: insets.bottom + (tab === 'places' && selectedIds.length > 0 ? 92 : 32) }
        ]}
      >
        {/* TAB 1: MY PLAN */}
        {tab === 'plan' ? (
          plan && plan.days.length > 0 ? (
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.kpiRow}>
                {[
                  { v: String(plan.summary.totalStopsScheduled), l: isEn ? 'Stops' : 'Lieux' },
                  { v: `${plan.summary.totalDistanceKm} km`, l: 'Distance' },
                  { v: `${plan.summary.totalTravelMinutes}m`, l: isEn ? 'Transit' : 'Trajet' },
                  { v: `¥${plan.summary.totalEstimatedCostCny}`, l: isEn ? 'Fare' : 'Coût' }
                ].map((k) => (
                  <View key={k.l} style={[styles.kpiTile, { backgroundColor: tc.sand }]}>
                    <Text style={[styles.kpiVal, { color: tc.ink }]}>{k.v}</Text>
                    <Text style={[styles.kpiLab, { color: tc.textMuted }]}>{k.l}</Text>
                  </View>
                ))}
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
                              {isEn ? 'Break' : 'Pause'} · {step.lunchBeforeStop.startTime}–{step.lunchBeforeStop.endTime}
                            </Text>
                          </View>
                        ) : null}

                        <Text style={[styles.legText, { color: tc.textMuted }]}>
                          ↓ {transportLabels[transportMode]} {step.travelMinutes}m · {step.distanceKm} km · ~¥{step.estimatedCostCny}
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
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                              <Text style={[styles.stopMeta, { color: tc.textMuted }]}>
                                {step.visitMinutes} min
                              </Text>
                              {step.openStatusAtArrival === 'open_confirmed' ? (
                                <View style={{ backgroundColor: 'rgba(6,78,59,0.12)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: colors.emerald }}>
                                    {isEn ? 'Open ✓' : 'Ouvert ✓'}
                                  </Text>
                                </View>
                              ) : step.openStatusAtArrival === 'closing_soon' || step.outsideHoursWarning ? (
                                <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#92400E' }}>
                                    {isEn ? 'Closing soon' : 'Ferme bientôt'}
                                  </Text>
                                </View>
                              ) : step.openStatusAtArrival === 'closed_risk' ? (
                                <View style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#B91C1C' }}>
                                    {isEn ? 'Closed' : 'Fermé'}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Pressable
                                onPress={() => togglePlace(step.stop.id)}
                                style={[styles.removeStopPill, { backgroundColor: tc.white, borderColor: tc.line }]}
                                accessibilityLabel={isEn ? 'Remove stop' : 'Retirer'}
                              >
                                <Text style={[styles.removeStopText, { color: tc.textMuted }]}>×</Text>
                              </Pressable>
                              <Pressable onPress={() => void Linking.openURL(amapUrl)} style={styles.amapPill}>
                                <Text style={styles.amapPillText}>Amap ↗</Text>
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}

                  {activeDay.alongTheRouteSuggestions && activeDay.alongTheRouteSuggestions.length > 0 ? (
                    <View
                      style={{
                        marginTop: 8,
                        padding: 10,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderStyle: 'dashed',
                        borderColor: colors.emerald,
                        backgroundColor: tc.sand,
                        gap: 6
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '900', color: colors.emerald, textTransform: 'uppercase' }}>
                        {isEn ? 'Along your route' : 'Sur votre route'}
                      </Text>
                      {activeDay.alongTheRouteSuggestions.map((sug) => (
                        <Pressable
                          key={sug.id}
                          onPress={() => router.push(`/listings/${sug.slug}`)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: 8,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: tc.line,
                            backgroundColor: tc.white
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: tc.ink }} numberOfLines={1}>
                              {sug.categoryKey === 'freight' ? '📦 ' : '🍽 '}
                              {sug.title}
                            </Text>
                            <Text style={{ fontSize: 10, fontWeight: '600', color: tc.textMuted }} numberOfLines={1}>
                              {isEn ? sug.reasonEn : sug.reasonFr}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: colors.emerald }}>
                            ~{sug.travelMinutesEstimate}m
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {saveMsg ? (
                <Text style={[styles.saveNotice, { color: colors.emerald }]}>{saveMsg}</Text>
              ) : null}

              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => setTab('places')}
                  style={[styles.secondaryBtn, { borderColor: tc.line, backgroundColor: tc.sand }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: tc.ink }]}>
                    {isEn ? 'Edit places' : 'Modifier lieux'}
                  </Text>
                </Pressable>
                <Pressable
                  disabled={saving}
                  onPress={() => void handleSaveTrip()}
                  style={[styles.saveBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? '…' : isEn ? 'Save Trip' : 'Enregistrer'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, alignItems: 'center', gap: 12, paddingVertical: 24 }]}>
              <View style={[styles.emptyIconBox, { backgroundColor: tc.sand }]}>
                <Ionicons name="compass-outline" size={26} color={colors.emerald} />
              </View>
              <View style={{ alignItems: 'center', gap: 3 }}>
                <Text style={[styles.sectionTitle, { color: tc.ink }]}>
                  {isEn ? 'Start your Guangdong route' : 'Composez votre itinéraire'}
                </Text>
                <Text style={[styles.emptySub, { color: tc.textMuted }]}>
                  {isEn ? 'Select places or pick an express route.' : 'Choisissez vos lieux ou un circuit express.'}
                </Text>
              </View>
              <Pressable
                onPress={() => setTab('places')}
                style={({ pressed }) => [
                  styles.emptyPrimaryBtn,
                  { backgroundColor: colors.emerald },
                  pressed && tactile.buttonPressed
                ]}
              >
                <Text style={styles.saveBtnText}>{isEn ? '+ Choose places' : '+ Choisir mes lieux'}</Text>
              </Pressable>
              <View style={styles.emptyExpressWrap}>
                {GUANGDONG_SOURCING_ROUTES.slice(0, 3).map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => applyExpressRoute(r.id)}
                    style={({ pressed }) => [
                      styles.chip,
                      { backgroundColor: tc.sand, borderColor: tc.line },
                      pressed && tactile.buttonPressed
                    ]}
                  >
                    <Text style={[styles.chipText, { color: tc.ink }]}>
                      ⚡ {isEn ? r.goalEn : r.goalFr}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )
        ) : null}

        {/* TAB 2: PLACES PICKER + 11 EXPRESS ROUTES */}
        {tab === 'places' ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.kicker, { color: tc.textMuted }]}>
              {isEn ? '1-TAP EXPRESS ROUTES' : 'ITINÉRAIRES EXPRESS (1 CLIC)'}
            </Text>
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
                        backgroundColor: active ? colors.gold : tc.sand,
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

            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={isEn ? 'Search market, hotel, freight…' : 'Chercher marché, hôtel, fret…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.searchInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hChips}>
              {quickCategories.map((cat) => {
                const active = categoryFilter === cat.key;
                return (
                  <Pressable
                    key={cat.key || 'all-cat'}
                    onPress={() => setCategoryFilter(cat.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.ink : tc.sand,
                        borderColor: active ? colors.ink : tc.line
                      }
                    ]}
                  >
                    <Text style={[styles.chipText, { color: active ? colors.white : tc.ink }]}>
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hChips, { marginTop: 4 }]}>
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
                  {isEn ? 'All cities' : 'Toutes villes'}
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
              {filteredListings.slice(0, 40).map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => togglePlace(item.id)}
                    style={({ pressed }) => [
                      styles.pickRow,
                      {
                        backgroundColor: checked ? tc.emeraldSoft : tc.sand,
                        borderColor: checked ? colors.emerald : tc.line
                      },
                      pressed && tactile.cardPressed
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
                      size={22}
                      color={checked ? colors.emerald : tc.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* TAB 3: OPTIONS */}
        {tab === 'options' ? (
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
                    <Text style={[styles.dayPillText, { color: active ? colors.white : tc.ink }]}>{d}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.kicker, { color: tc.textMuted, marginTop: 12 }]}>
              {isEn ? 'TRANSPORT' : 'TRANSPORT'}
            </Text>
            <View style={styles.row5}>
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
                    <Text style={[styles.modePillText, { color: active ? colors.white : tc.ink }]} numberOfLines={1}>
                      {transportLabels[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.kicker, { color: tc.textMuted, marginTop: 12 }]}>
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
                <Text style={[styles.chipText, { color: originCity === 'gps' ? colors.ink : tc.ink }]}>GPS</Text>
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
                    <Text style={[styles.chipText, { color: active ? colors.white : tc.ink }]}>{c.name}</Text>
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

            <Pressable
              onPress={() => setTab('plan')}
              style={[styles.saveBtn, { backgroundColor: colors.emerald, marginTop: 14 }]}
            >
              <Text style={styles.saveBtnText}>
                {isEn ? 'Apply & view plan →' : 'Appliquer et voir le plan →'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* Floating Bottom Action Bar when picking places */}
      {tab === 'places' && selectedIds.length > 0 ? (
        <View
          style={[
            styles.floatingBar,
            {
              backgroundColor: tc.white,
              borderTopColor: tc.line,
              paddingBottom: Math.max(12, insets.bottom)
            }
          ]}
        >
          <Pressable
            onPress={() => setSelectedIds([])}
            style={({ pressed }) => [
              styles.clearBtn,
              { borderColor: tc.line, backgroundColor: tc.sand },
              pressed && tactile.buttonPressed
            ]}
          >
            <Text style={[styles.clearBtnText, { color: tc.textSecondary }]}>
              {isEn ? 'Clear' : 'Vider'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('plan')}
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: colors.emerald },
              pressed && tactile.buttonPressed
            ]}
          >
            <Text style={styles.saveBtnText}>
              {isEn ? `Generate plan (${selectedIds.length}) →` : `Générer le plan (${selectedIds.length}) →`}
            </Text>
          </Pressable>
        </View>
      ) : null}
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
  modeQuickBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1
  },
  modeQuickText: { fontSize: 11, fontWeight: '900' },
  tabBar: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 12
  },
  tabBtnText: { fontSize: 12, fontWeight: '800' },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabBadgeText: { fontSize: 10, fontWeight: '900' },
  readyDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  container: { padding: 10, gap: 10 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 12,
    ...shadow.card
  },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 6 },
  row7: { flexDirection: 'row', gap: 5 },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1
  },
  dayPillText: { fontSize: 12, fontWeight: '900' },
  row5: { flexDirection: 'row', gap: 5 },
  modePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 10,
    borderWidth: 1
  },
  modePillText: { fontSize: 10.5, fontWeight: '800' },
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
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1
  },
  miniPillText: { fontSize: 11, fontWeight: '800' },
  sectionTitle: { fontSize: 14, fontWeight: '900' },
  searchInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    marginTop: 8,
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
  kpiRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  kpiTile: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12 },
  kpiVal: { fontSize: 14, fontWeight: '900' },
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
    fontSize: 10,
    fontWeight: '900',
    paddingHorizontal: 6,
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
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  secondaryBtn: {
    flex: 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center'
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '800' },
  saveBtn: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 11,
    alignItems: 'center'
  },
  saveBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '900' },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptySub: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  emptyPrimaryBtn: {
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    paddingVertical: 11,
    alignItems: 'center'
  },
  emptyExpressWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2
  },
  removeStopPill: {
    width: 26,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  removeStopText: { fontSize: 13, fontWeight: '900', lineHeight: 15 },
  floatingBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    ...shadow.card
  },
  clearBtn: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center'
  },
  clearBtnText: { fontSize: 12, fontWeight: '800' }
});
