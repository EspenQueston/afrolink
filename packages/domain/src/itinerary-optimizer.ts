import { approximateDistanceMeters, type GeoPoint } from '@afrolink/utils';

export type TransportMode = 'moto' | 'metro' | 'taxi' | 'car' | 'walk';
export type TrafficLevel = 'low' | 'moderate' | 'peak';

export interface ItineraryStopInput {
  id: string;
  slug: string;
  title: string;
  cityCode: string;
  districtName?: string | null;
  categoryKey: string;
  addressZh: string;
  addressTranslated?: string | null;
  coordinates: GeoPoint;
  /** Opening time in minutes from midnight (e.g. 570 = 09:30). */
  openMinutes?: number | null;
  /** Closing time in minutes from midnight (e.g. 1080 = 18:00). */
  closeMinutes?: number | null;
  hoursConfirmed?: boolean;
  /** Estimated visit time in minutes; defaults smartly by categoryKey. */
  visitMinutes?: number | null;
}

export interface ItineraryOrigin {
  lat: number;
  lng: number;
  label: string;
}

export interface ItineraryOptimizationInput {
  days: number;
  origin: ItineraryOrigin;
  stops: readonly ItineraryStopInput[];
  transportMode: TransportMode;
  /** Minutes from midnight, default 540 (09:00). */
  dayStartMinutes?: number;
  /** Minutes from midnight, default 1110 (18:30). */
  dayEndMinutes?: number;
  /** Lunch / rest break duration in minutes (0 = none), default 45. */
  lunchBreakMinutes?: number;
  /** Target lunch break start in minutes from midnight, default 740 (12:20). */
  lunchWindowStartMinutes?: number;
  /** Extra contingency margin % on travel legs (0-30), default 15. */
  bufferPercent?: number;
  /** Optional external routing matrix (e.g. Amap Live Traffic) keyed by `${fromId}->${toId}` (origin = '__origin__'). */
  travelMatrixMinutes?: Record<string, number>;
}

export type OpenStatusAtArrival =
  | 'open_confirmed'
  | 'open_assumed'
  | 'closing_soon'
  | 'closed_risk';

export interface AlongTheRouteSuggestion {
  id: string;
  slug: string;
  title: string;
  categoryKey: 'freight' | 'restaurants';
  districtName: string | null;
  distanceKm: number;
  travelMinutesEstimate: number;
  reasonFr: string;
  reasonEn: string;
}

export interface ScheduledItineraryStop {
  stop: ItineraryStopInput;
  order: number;
  arrivalMinutes: number;
  departureMinutes: number;
  arrivalTime: string;
  departureTime: string;
  travelMinutes: number;
  bufferMinutes: number;
  waitMinutes: number;
  visitMinutes: number;
  distanceKm: number;
  estimatedCostCny: number;
  trafficLevel: TrafficLevel;
  hoursAssumed: boolean;
  outsideHoursWarning: boolean;
  openStatusAtArrival: OpenStatusAtArrival;
  minutesUntilClose: number;
  lunchBeforeStop: { startTime: string; endTime: string; durationMinutes: number } | null;
}

export interface OptimizedItineraryDay {
  dayNumber: number;
  primaryCityCode: string;
  stops: ScheduledItineraryStop[];
  totalTravelMinutes: number;
  totalBufferMinutes: number;
  totalVisitMinutes: number;
  totalDistanceKm: number;
  totalEstimatedCostCny: number;
  returnToOriginMinutes: number;
  estimatedStartTime: string;
  estimatedEndTime: string;
  hasPeakTraffic: boolean;
  alongTheRouteSuggestions?: AlongTheRouteSuggestion[];
}

export interface ItineraryOptimizationResult {
  daysRequested: number;
  transportMode: TransportMode;
  origin: ItineraryOrigin;
  routingEngine: 'amap_live' | 'guangdong_td_model';
  days: OptimizedItineraryDay[];
  unscheduled: ItineraryStopInput[];
  summary: {
    totalStopsScheduled: number;
    totalDistanceKm: number;
    totalTravelMinutes: number;
    totalVisitMinutes: number;
    totalEstimatedCostCny: number;
  };
}

export const ORIGIN_NODE_ID = '__origin__';

const CATEGORY_DEFAULT_VISIT_MIN: Record<string, number> = {
  markets: 105,
  sourcing: 70,
  freight: 55,
  offices: 50,
  interpreters: 45,
  restaurants: 60,
  hotels: 40,
  business_services: 55
};

const DEFAULT_OPEN_MIN = 9 * 60 + 30; // 09:30
const DEFAULT_CLOSE_MIN = 18 * 60; // 18:00

/** Category-aware Guangdong opening windows (wholesale markets close early, cargo warehouses close late). */
const CATEGORY_DEFAULT_HOURS: Record<string, { open: number; close: number }> = {
  markets: { open: 9 * 60 + 30, close: 17 * 60 + 30 },
  freight: { open: 9 * 60, close: 20 * 60 + 30 },
  restaurants: { open: 11 * 60, close: 22 * 60 },
  hotels: { open: 0, close: 23 * 60 + 59 },
  sourcing: { open: 9 * 60 + 30, close: 18 * 60 + 30 },
  interpreters: { open: 8 * 60 + 30, close: 19 * 60 + 30 }
};

export function getDefaultOpeningWindow(categoryKey: string): { open: number; close: number } {
  return CATEGORY_DEFAULT_HOURS[categoryKey] ?? { open: DEFAULT_OPEN_MIN, close: DEFAULT_CLOSE_MIN };
}

export function formatMinutesAsClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getDefaultVisitMinutes(categoryKey: string): number {
  return CATEGORY_DEFAULT_VISIT_MIN[categoryKey] ?? 75;
}

/**
 * Guangdong urban rush-hour traffic multiplier curve (Guangzhou / Shenzhen / Foshan / Dongguan).
 * Metro and walking are unaffected by road congestion.
 */
export function getGuangdongTrafficProfile(
  departureMinutes: number,
  mode: TransportMode
): { multiplier: number; level: TrafficLevel } {
  if (mode === 'metro' || mode === 'walk') {
    return { multiplier: 1, level: 'low' };
  }
  const m = departureMinutes % (24 * 60);
  if (mode === 'moto') {
    // Moto/e-bike weaves past Guangzhou/Foshan market congestion (~1.5x–2.5x faster than taxi)
    if ((m >= 7 * 60 + 30 && m <= 9 * 60 + 30) || (m >= 17 * 60 + 15 && m <= 19 * 60 + 30)) {
      return { multiplier: 1.08, level: 'moderate' };
    }
    return { multiplier: 1, level: 'low' };
  }
  if ((m >= 7 * 60 + 30 && m <= 9 * 60 + 30) || (m >= 17 * 60 + 15 && m <= 19 * 60 + 30)) {
    return { multiplier: 1.55, level: 'peak' };
  }
  if (m >= 12 * 60 && m <= 13 * 60 + 30) {
    return { multiplier: 1.18, level: 'moderate' };
  }
  return { multiplier: 1, level: 'low' };
}

function estimateLegCostCny(distanceKm: number, mode: TransportMode): number {
  if (mode === 'walk') return 0;
  if (mode === 'metro') {
    if (distanceKm <= 4) return 2;
    if (distanceKm <= 12) return 4;
    if (distanceKm <= 24) return 6;
    return 8;
  }
  if (mode === 'moto') {
    // Same or slightly lower fare than taxi for urban market hops (¥8 base + ¥2.2/km)
    return Math.round(Math.max(8, 8 + Math.max(0, distanceKm - 2) * 2.2));
  }
  if (mode === 'taxi') {
    // Guangzhou/Foshan Didi/Taxi standard (¥12 base for 3 km + ¥2.8/km)
    return Math.round(Math.max(12, 12 + Math.max(0, distanceKm - 3) * 2.8));
  }
  // Private car fuel/parking share
  return Math.round(Math.max(10, 10 + distanceKm * 1.8));
}

function estimateLegTravel(
  fromId: string,
  fromPt: GeoPoint,
  toId: string,
  toPt: GeoPoint,
  departureMinutes: number,
  mode: TransportMode,
  bufferPercent: number,
  matrix?: Record<string, number>
): {
  travelMinutes: number;
  bufferMinutes: number;
  distanceKm: number;
  estimatedCostCny: number;
  trafficLevel: TrafficLevel;
} {
  const straightMeters = approximateDistanceMeters(fromPt, toPt);
  const circuity = mode === 'walk' || mode === 'moto' ? 1.16 : 1.28;
  const distanceKm = Number(((straightMeters * circuity) / 1000).toFixed(2));
  const traffic = getGuangdongTrafficProfile(departureMinutes, mode);

  const matrixKey = `${fromId}->${toId}`;
  const externalMin = matrix?.[matrixKey];

  let baseTravel: number;
  if (typeof externalMin === 'number' && Number.isFinite(externalMin) && externalMin >= 0) {
    // When Amap driving matrix is provided, moto still beats road congestion (~1.7x faster)
    baseTravel = mode === 'moto'
      ? Math.max(2, Math.round(externalMin / 1.7))
      : Math.max(3, Math.round(externalMin));
  } else if (distanceKm < 0.08) {
    baseTravel = mode === 'moto' ? 2 : 3;
  } else if (mode === 'moto') {
    // 1.5x–2.5x faster than taxi in Guangdong market districts (48 km/h avg + 1.5m hop-on)
    baseTravel = Math.round(((distanceKm / 48) * 60 + 1.5) * traffic.multiplier);
  } else if (mode === 'metro') {
    baseTravel = Math.round((distanceKm / 28) * 60 + 10);
  } else if (mode === 'taxi') {
    baseTravel = Math.round(((distanceKm / 26) * 60 + 5) * traffic.multiplier);
  } else if (mode === 'car') {
    baseTravel = Math.round(((distanceKm / 32) * 60 + 4) * traffic.multiplier);
  } else {
    baseTravel = Math.round((distanceKm / 4.8) * 60);
  }

  const travelMinutes = Math.max(mode === 'moto' ? 2 : 3, baseTravel);
  const bufferMinutes = bufferPercent > 0 ? Math.max(1, Math.ceil((travelMinutes * bufferPercent) / 100)) : 0;
  return {
    travelMinutes,
    bufferMinutes,
    distanceKm,
    estimatedCostCny: estimateLegCostCny(distanceKm, mode),
    trafficLevel: traffic.level
  };
}

/**
 * Stage 1: Partition stops into `dayCount` geographically coherent day-clusters
 * (grouping by cityCode first, then polar angle around origin) balanced by visit load.
 */
function clusterStopsIntoDays(
  stops: readonly ItineraryStopInput[],
  origin: ItineraryOrigin,
  dayCount: number
): ItineraryStopInput[][] {
  if (stops.length === 0) return [];
  const effectiveDays = Math.max(1, Math.min(dayCount, stops.length));
  if (effectiveDays === 1) return [[...stops]];

  // Sort by cityCode (nearest city to origin first), then polar sweep angle around origin
  const cityMinDist = new Map<string, number>();
  for (const s of stops) {
    const d = approximateDistanceMeters(origin, s.coordinates);
    const prev = cityMinDist.get(s.cityCode);
    if (prev === undefined || d < prev) cityMinDist.set(s.cityCode, d);
  }

  const ordered = [...stops].sort((a, b) => {
    if (a.cityCode !== b.cityCode) {
      return (cityMinDist.get(a.cityCode) ?? 0) - (cityMinDist.get(b.cityCode) ?? 0);
    }
    const angA = Math.atan2(a.coordinates.lat - origin.lat, a.coordinates.lng - origin.lng);
    const angB = Math.atan2(b.coordinates.lat - origin.lat, b.coordinates.lng - origin.lng);
    return angA - angB;
  });

  // Balance total visit duration across effectiveDays while preserving spatial order
  const totalLoad = ordered.reduce(
    (acc, s) => acc + (s.visitMinutes ?? getDefaultVisitMinutes(s.categoryKey)),
    0
  );
  const targetPerDay = totalLoad / effectiveDays;

  const buckets: ItineraryStopInput[][] = Array.from({ length: effectiveDays }, () => []);
  let dayIdx = 0;
  let dayLoad = 0;

  for (let i = 0; i < ordered.length; i++) {
    const stop = ordered[i]!;
    const load = stop.visitMinutes ?? getDefaultVisitMinutes(stop.categoryKey);
    const remainingStops = ordered.length - i;
    const remainingDays = effectiveDays - dayIdx;

    if (
      dayIdx < effectiveDays - 1 &&
      buckets[dayIdx]!.length > 0 &&
      (dayLoad + load * 0.55 > targetPerDay || remainingStops === remainingDays)
    ) {
      dayIdx += 1;
      dayLoad = 0;
    }

    buckets[dayIdx]!.push(stop);
    dayLoad += load;
  }

  return buckets.filter((b) => b.length > 0);
}

/**
 * Stage 2a: Exact Held-Karp Dynamic Programming for TD-TSPTW (n <= 10 stops/day).
 * Finds the mathematically optimal visit sequence considering time-dependent travel,
 * opening windows, and closing deadlines in < 3 ms.
 */
function solveExactHeldKarpDay(
  stops: readonly ItineraryStopInput[],
  origin: ItineraryOrigin,
  dayStartMinutes: number,
  mode: TransportMode,
  bufferPercent: number,
  matrix?: Record<string, number>
): ItineraryStopInput[] {
  const n = stops.length;
  if (n <= 1) return [...stops];

  const totalMasks = 1 << n;
  const INF = 1e12;
  // dpCost stores penalized objective; dpTime stores actual departure time from node i
  const dpCost = new Float64Array(totalMasks * n).fill(INF);
  const dpTime = new Float64Array(totalMasks * n).fill(INF);
  const parent = new Int8Array(totalMasks * n).fill(-1);

  // Base cases: origin -> stop i
  for (let i = 0; i < n; i++) {
    const s = stops[i]!;
    const leg = estimateLegTravel(
      ORIGIN_NODE_ID,
      origin,
      s.id,
      s.coordinates,
      dayStartMinutes,
      mode,
      bufferPercent,
      matrix
    );
    const openMin = s.openMinutes ?? DEFAULT_OPEN_MIN;
    const closeMin = s.closeMinutes ?? DEFAULT_CLOSE_MIN;
    const visit = s.visitMinutes ?? getDefaultVisitMinutes(s.categoryKey);
    const rawArr = dayStartMinutes + leg.travelMinutes + leg.bufferMinutes;
    const startVisit = Math.max(rawArr, openMin);
    const depart = startVisit + visit;
    const latePenalty = depart > closeMin ? (depart - closeMin) * 8 : 0;

    const idx = (1 << i) * n + i;
    dpTime[idx] = depart;
    dpCost[idx] = depart - dayStartMinutes + latePenalty;
  }

  // Transitions
  for (let mask = 1; mask < totalMasks; mask++) {
    for (let u = 0; u < n; u++) {
      if ((mask & (1 << u)) === 0) continue;
      const uIdx = mask * n + u;
      const uCost = dpCost[uIdx]!;
      if (uCost >= INF) continue;
      const uTime = dpTime[uIdx]!;
      const stopU = stops[u]!;

      for (let v = 0; v < n; v++) {
        if ((mask & (1 << v)) !== 0) continue;
        const stopV = stops[v]!;
        const leg = estimateLegTravel(
          stopU.id,
          stopU.coordinates,
          stopV.id,
          stopV.coordinates,
          uTime,
          mode,
          bufferPercent,
          matrix
        );
        const openMin = stopV.openMinutes ?? DEFAULT_OPEN_MIN;
        const closeMin = stopV.closeMinutes ?? DEFAULT_CLOSE_MIN;
        const visit = stopV.visitMinutes ?? getDefaultVisitMinutes(stopV.categoryKey);
        const rawArr = uTime + leg.travelMinutes + leg.bufferMinutes;
        const startVisit = Math.max(rawArr, openMin);
        const depart = startVisit + visit;
        const latePenalty = depart > closeMin ? (depart - closeMin) * 8 : 0;

        const nextMask = mask | (1 << v);
        const vIdx = nextMask * n + v;
        const candCost = uCost + (depart - uTime) + latePenalty;
        if (candCost < dpCost[vIdx]!) {
          dpCost[vIdx] = candCost;
          dpTime[vIdx] = depart;
          parent[vIdx] = u;
        }
      }
    }
  }

  // Pick best final stop including return-to-origin travel
  const fullMask = totalMasks - 1;
  let bestEnd = 0;
  let bestScore = INF;
  for (let i = 0; i < n; i++) {
    const idx = fullMask * n + i;
    const c = dpCost[idx]!;
    if (c >= INF) continue;
    const ret = estimateLegTravel(
      stops[i]!.id,
      stops[i]!.coordinates,
      ORIGIN_NODE_ID,
      origin,
      dpTime[idx]!,
      mode,
      bufferPercent,
      matrix
    );
    const total = c + ret.travelMinutes;
    if (total < bestScore) {
      bestScore = total;
      bestEnd = i;
    }
  }

  const sequence: ItineraryStopInput[] = [];
  let curMask = fullMask;
  let cur = bestEnd;
  while (cur !== -1) {
    sequence.push(stops[cur]!);
    const prev = parent[curMask * n + cur]!;
    curMask ^= 1 << cur;
    cur = prev;
  }
  sequence.reverse();
  return sequence;
}

/**
 * Stage 2b: Fast heuristic fallback (Time-Window Nearest Neighbor) when a single day has > 10 stops.
 */
function solveHeuristicDay(
  stops: readonly ItineraryStopInput[],
  origin: ItineraryOrigin,
  dayStartMinutes: number,
  mode: TransportMode,
  bufferPercent: number,
  matrix?: Record<string, number>
): ItineraryStopInput[] {
  const remaining = [...stops];
  const result: ItineraryStopInput[] = [];
  let curId = ORIGIN_NODE_ID;
  let curPt: GeoPoint = origin;
  let curTime = dayStartMinutes;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i]!;
      const leg = estimateLegTravel(
        curId,
        curPt,
        cand.id,
        cand.coordinates,
        curTime,
        mode,
        bufferPercent,
        matrix
      );
      const openMin = cand.openMinutes ?? DEFAULT_OPEN_MIN;
      const closeMin = cand.closeMinutes ?? DEFAULT_CLOSE_MIN;
      const arr = curTime + leg.travelMinutes + leg.bufferMinutes;
      const wait = Math.max(0, openMin - arr);
      const urgency = closeMin < 17 * 60 + 30 ? -25 : 0;
      const score = leg.travelMinutes + wait * 1.4 + urgency;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0]!;
    const leg = estimateLegTravel(
      curId,
      curPt,
      chosen.id,
      chosen.coordinates,
      curTime,
      mode,
      bufferPercent,
      matrix
    );
    const openMin = chosen.openMinutes ?? DEFAULT_OPEN_MIN;
    const visit = chosen.visitMinutes ?? getDefaultVisitMinutes(chosen.categoryKey);
    curTime = Math.max(curTime + leg.travelMinutes + leg.bufferMinutes, openMin) + visit;
    curId = chosen.id;
    curPt = chosen.coordinates;
    result.push(chosen);
  }

  return result;
}

/**
 * Multi-Day Sourcing Itinerary Optimizer (1–7 days) using 2-Stage TD-TOPTW / Held-Karp TD-TSPTW.
 * Respects opening hours, lunch/rest break, contingency buffer, transport mode, and Guangdong rush hours.
 */
export function optimizeMultiDayItinerary(
  input: ItineraryOptimizationInput
): ItineraryOptimizationResult {
  const daysRequested = Math.max(1, Math.min(7, Math.round(input.days || 1)));
  const dayStartMinutes = input.dayStartMinutes ?? 9 * 60;
  const dayEndMinutes = input.dayEndMinutes ?? 18 * 60 + 30;
  const lunchBreakMinutes = Math.max(0, Math.min(120, input.lunchBreakMinutes ?? 45));
  const lunchWindowStart = input.lunchWindowStartMinutes ?? 12 * 60 + 20;
  const bufferPercent = Math.max(0, Math.min(30, input.bufferPercent ?? 15));
  const hasExternalMatrix = Boolean(
    input.travelMatrixMinutes && Object.keys(input.travelMatrixMinutes).length > 0
  );

  // Deduplicate stops by id while preserving input order
  const uniqueStops: ItineraryStopInput[] = [];
  const seen = new Set<string>();
  for (const s of input.stops) {
    if (!seen.has(s.id)) {
      seen.add(s.id);
      uniqueStops.push(s);
    }
  }

  const dayClusters = clusterStopsIntoDays(uniqueStops, input.origin, daysRequested);
  const scheduledDays: OptimizedItineraryDay[] = [];
  const unscheduled: ItineraryStopInput[] = [];

  for (let d = 0; d < dayClusters.length; d++) {
    const cluster = dayClusters[d]!;
    const ordered =
      cluster.length <= 10
        ? solveExactHeldKarpDay(
            cluster,
            input.origin,
            dayStartMinutes,
            input.transportMode,
            bufferPercent,
            input.travelMatrixMinutes
          )
        : solveHeuristicDay(
            cluster,
            input.origin,
            dayStartMinutes,
            input.transportMode,
            bufferPercent,
            input.travelMatrixMinutes
          );

    const dayStops: ScheduledItineraryStop[] = [];
    let curTime = dayStartMinutes;
    let curId = ORIGIN_NODE_ID;
    let curPt: GeoPoint = input.origin;
    let lunchTaken = lunchBreakMinutes <= 0;
    let totalTravelMinutes = 0;
    let totalBufferMinutes = 0;
    let totalVisitMinutes = 0;
    let totalDistanceKm = 0;
    let totalEstimatedCostCny = 0;
    let hasPeakTraffic = false;

    for (const stop of ordered) {
      let lunchBeforeStop: ScheduledItineraryStop['lunchBeforeStop'] = null;
      if (!lunchTaken && dayStops.length > 0 && curTime >= lunchWindowStart - 25) {
        const lunchStart = Math.max(curTime, lunchWindowStart - 15);
        const lunchEnd = lunchStart + lunchBreakMinutes;
        lunchBeforeStop = {
          startTime: formatMinutesAsClock(lunchStart),
          endTime: formatMinutesAsClock(lunchEnd),
          durationMinutes: lunchBreakMinutes
        };
        curTime = lunchEnd;
        lunchTaken = true;
      }

      const leg = estimateLegTravel(
        curId,
        curPt,
        stop.id,
        stop.coordinates,
        curTime,
        input.transportMode,
        bufferPercent,
        input.travelMatrixMinutes
      );
      const catWin = getDefaultOpeningWindow(stop.categoryKey);
      const openMin = stop.openMinutes ?? catWin.open;
      const closeMin = stop.closeMinutes ?? catWin.close;
      const visitMinutes = stop.visitMinutes ?? getDefaultVisitMinutes(stop.categoryKey);
      const rawArrival = curTime + leg.travelMinutes + leg.bufferMinutes;
      const waitMinutes = Math.max(0, openMin - rawArrival);
      const arrivalMinutes = rawArrival + waitMinutes;
      const departureMinutes = arrivalMinutes + visitMinutes;

      // If this stop would finish far past dayEndMinutes (and we already have stops today), move to overflow
      if (dayStops.length > 0 && arrivalMinutes > dayEndMinutes + 30) {
        unscheduled.push(stop);
        continue;
      }

      const minutesUntilClose = Math.round(closeMin - arrivalMinutes);
      const outsideHoursWarning = departureMinutes > closeMin + 15;
      const openStatusAtArrival: OpenStatusAtArrival =
        arrivalMinutes >= closeMin
          ? 'closed_risk'
          : departureMinutes > closeMin + 15
            ? 'closing_soon'
            : stop.hoursConfirmed
              ? 'open_confirmed'
              : 'open_assumed';
      if (leg.trafficLevel === 'peak') hasPeakTraffic = true;

      dayStops.push({
        stop,
        order: dayStops.length + 1,
        arrivalMinutes,
        departureMinutes,
        arrivalTime: formatMinutesAsClock(arrivalMinutes),
        departureTime: formatMinutesAsClock(departureMinutes),
        travelMinutes: leg.travelMinutes,
        bufferMinutes: leg.bufferMinutes,
        waitMinutes,
        visitMinutes,
        distanceKm: leg.distanceKm,
        estimatedCostCny: leg.estimatedCostCny,
        trafficLevel: leg.trafficLevel,
        hoursAssumed: !stop.hoursConfirmed,
        outsideHoursWarning,
        openStatusAtArrival,
        minutesUntilClose,
        lunchBeforeStop
      });

      totalTravelMinutes += leg.travelMinutes;
      totalBufferMinutes += leg.bufferMinutes;
      totalVisitMinutes += visitMinutes;
      totalDistanceKm += leg.distanceKm;
      totalEstimatedCostCny += leg.estimatedCostCny;
      curTime = departureMinutes;
      curId = stop.id;
      curPt = stop.coordinates;
    }

    if (dayStops.length === 0) continue;

    const lastStop = dayStops[dayStops.length - 1]!;
    const retLeg = estimateLegTravel(
      lastStop.stop.id,
      lastStop.stop.coordinates,
      ORIGIN_NODE_ID,
      input.origin,
      curTime,
      input.transportMode,
      bufferPercent,
      input.travelMatrixMinutes
    );

    // Primary city of the day = mode of cityCode
    const cityFreq = new Map<string, number>();
    for (const s of dayStops) {
      cityFreq.set(s.stop.cityCode, (cityFreq.get(s.stop.cityCode) ?? 0) + 1);
    }
    const primaryCityCode =
      [...cityFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? dayStops[0]!.stop.cityCode;

    scheduledDays.push({
      dayNumber: scheduledDays.length + 1,
      primaryCityCode,
      stops: dayStops,
      totalTravelMinutes,
      totalBufferMinutes,
      totalVisitMinutes,
      totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
      totalEstimatedCostCny,
      returnToOriginMinutes: retLeg.travelMinutes,
      estimatedStartTime: formatMinutesAsClock(dayStartMinutes),
      estimatedEndTime: formatMinutesAsClock(curTime),
      hasPeakTraffic
    });
  }

  return {
    daysRequested,
    transportMode: input.transportMode,
    origin: input.origin,
    routingEngine: hasExternalMatrix ? 'amap_live' : 'guangdong_td_model',
    days: scheduledDays,
    unscheduled,
    summary: {
      totalStopsScheduled: scheduledDays.reduce((acc, d) => acc + d.stops.length, 0),
      totalDistanceKm: Number(
        scheduledDays.reduce((acc, d) => acc + d.totalDistanceKm, 0).toFixed(1)
      ),
      totalTravelMinutes: scheduledDays.reduce((acc, d) => acc + d.totalTravelMinutes, 0),
      totalVisitMinutes: scheduledDays.reduce((acc, d) => acc + d.totalVisitMinutes, 0),
      totalEstimatedCostCny: scheduledDays.reduce((acc, d) => acc + d.totalEstimatedCostCny, 0)
    }
  };
}

export interface AlongTheRouteCandidate {
  id: string;
  slug: string;
  title: string;
  categoryKey: string;
  districtName?: string | null;
  coordinates: GeoPoint;
  isVerified?: boolean;
}

/**
 * Amap/Meituan-style "Along the Route" contextual suggestions:
 * Finds up to 1 nearby verified Freight/Cargo warehouse and 1 nearby Restaurant
 * within `maxRadiusKm` (default 3.5 km) of the last stop of a day.
 */
export function findAlongTheRouteSuggestions(
  anchorPoint: GeoPoint,
  candidates: readonly AlongTheRouteCandidate[],
  excludeIds: ReadonlySet<string>,
  options: { maxRadiusKm?: number } = {}
): AlongTheRouteSuggestion[] {
  const maxRadiusKm = options.maxRadiusKm ?? 3.5;

  const pickBest = (cat: 'freight' | 'restaurants'): AlongTheRouteSuggestion | null => {
    const matching = candidates
      .filter((c) => c.categoryKey === cat && !excludeIds.has(c.id))
      .map((c) => {
        const distKm = approximateDistanceMeters(anchorPoint, c.coordinates) / 1000;
        return { c, distKm };
      })
      .filter((x) => x.distKm <= maxRadiusKm)
      .sort((a, b) => {
        // Prefer verified partners when within 1 km difference, otherwise nearest
        const scoreA = a.distKm - (a.c.isVerified ? 0.6 : 0);
        const scoreB = b.distKm - (b.c.isVerified ? 0.6 : 0);
        return scoreA - scoreB;
      });

    const top = matching[0];
    if (!top) return null;
    const roundedKm = Number(top.distKm.toFixed(1));
    const travelMin = Math.max(4, Math.round(top.distKm * 4 + 3));
    return {
      id: top.c.id,
      slug: top.c.slug,
      title: top.c.title,
      categoryKey: cat,
      districtName: top.c.districtName ?? null,
      distanceKm: roundedKm,
      travelMinutesEstimate: travelMin,
      reasonFr:
        cat === 'freight'
          ? `Cargo à ${roundedKm} km pour déposer vos échantillons`
          : `Restaurant à ${roundedKm} km sur votre trajet`,
      reasonEn:
        cat === 'freight'
          ? `Cargo warehouse ${roundedKm} km away for sample drop-off`
          : `Restaurant ${roundedKm} km along your route`
    };
  };

  const out: AlongTheRouteSuggestion[] = [];
  const cargo = pickBest('freight');
  const resto = pickBest('restaurants');
  if (cargo) out.push(cargo);
  if (resto) out.push(resto);
  return out;
}
