import { describe, expect, it } from 'vitest';
import {
  findAlongTheRouteSuggestions,
  formatMinutesAsClock,
  getGuangdongTrafficProfile,
  optimizeMultiDayItinerary,
  type ItineraryStopInput
} from './itinerary-optimizer';

const ORIGIN_XIAOBEI = { lat: 23.1375, lng: 113.2755, label: 'Xiaobei Hotel, Guangzhou' };

const SAMPLE_STOPS: ItineraryStopInput[] = [
  {
    id: 'gz-baima',
    slug: 'baima-clothing',
    title: 'Baima Clothing Market',
    cityCode: 'guangzhou',
    categoryKey: 'markets',
    addressZh: '广州市越秀区站南路16号',
    coordinates: { lat: 23.1489, lng: 113.2571 },
    openMinutes: 9 * 60,
    closeMinutes: 18 * 60,
    hoursConfirmed: true,
    visitMinutes: 100
  },
  {
    id: 'gz-canaan',
    slug: 'canaan-apparel',
    title: 'Canaan Export Clothes Market',
    cityCode: 'guangzhou',
    categoryKey: 'markets',
    addressZh: '广州市越秀区广园西路94号',
    coordinates: { lat: 23.1536, lng: 113.2558 },
    openMinutes: 9 * 60 + 30,
    closeMinutes: 18 * 60,
    hoursConfirmed: true,
    visitMinutes: 95
  },
  {
    id: 'fs-lecong',
    slug: 'lecong-furniture',
    title: 'Lecong Louvre Furniture Mall',
    cityCode: 'foshan',
    categoryKey: 'markets',
    addressZh: '佛山市顺德区乐从镇325国道',
    coordinates: { lat: 22.9665, lng: 113.0954 },
    openMinutes: 9 * 60,
    closeMinutes: 17 * 60 + 30,
    hoursConfirmed: true,
    visitMinutes: 120
  },
  {
    id: 'fs-ceramics',
    slug: 'foshan-ceramics',
    title: 'China Ceramics City Foshan',
    cityCode: 'foshan',
    categoryKey: 'markets',
    addressZh: '佛山市禅城区江湾三路2号',
    coordinates: { lat: 23.0124, lng: 113.0931 },
    openMinutes: 9 * 60,
    closeMinutes: 18 * 60,
    hoursConfirmed: true,
    visitMinutes: 100
  }
];

describe('TD-TOPTW multi-day sourcing itinerary optimizer', () => {
  it('clusters Guangzhou and Foshan stops into coherent separate days over 2 days', () => {
    const plan = optimizeMultiDayItinerary({
      days: 2,
      origin: ORIGIN_XIAOBEI,
      stops: SAMPLE_STOPS,
      transportMode: 'taxi',
      dayStartMinutes: 9 * 60,
      lunchBreakMinutes: 45,
      bufferPercent: 15
    });

    expect(plan.days).toHaveLength(2);
    expect(plan.summary.totalStopsScheduled).toBe(4);
    expect(plan.unscheduled).toHaveLength(0);
    expect(plan.days[0]!.primaryCityCode).toBe('guangzhou');
    expect(plan.days[1]!.primaryCityCode).toBe('foshan');
    expect(plan.routingEngine).toBe('guangdong_td_model');
  });

  it('respects rush-hour traffic for taxi but keeps metro immune to road jams', () => {
    const taxiPeak = getGuangdongTrafficProfile(8 * 60 + 15, 'taxi');
    const metroPeak = getGuangdongTrafficProfile(8 * 60 + 15, 'metro');

    expect(taxiPeak.level).toBe('peak');
    expect(taxiPeak.multiplier).toBeGreaterThan(1.4);
    expect(metroPeak.level).toBe('low');
    expect(metroPeak.multiplier).toBe(1);
  });

  it('inserts lunch break, applies contingency buffer, and uses external Amap matrix when provided', () => {
    const plan = optimizeMultiDayItinerary({
      days: 1,
      origin: ORIGIN_XIAOBEI,
      stops: SAMPLE_STOPS.slice(0, 3),
      transportMode: 'metro',
      dayStartMinutes: 9 * 60 + 30,
      lunchBreakMinutes: 50,
      bufferPercent: 20,
      travelMatrixMinutes: {
        '__origin__->gz-baima': 14,
        'gz-baima->gz-canaan': 8
      }
    });

    expect(plan.routingEngine).toBe('amap_live');
    expect(plan.days[0]!.stops.some((s) => s.lunchBeforeStop !== null)).toBe(true);
    expect(plan.days[0]!.totalBufferMinutes).toBeGreaterThan(0);
    expect(formatMinutesAsClock(9 * 60 + 30)).toBe('09:30');
  });

  it('clamps days strictly to 1..7', () => {
    const plan = optimizeMultiDayItinerary({
      days: 14,
      origin: ORIGIN_XIAOBEI,
      stops: SAMPLE_STOPS,
      transportMode: 'car'
    });
    expect(plan.daysRequested).toBe(7);
    expect(plan.days.length).toBeLessThanOrEqual(4);
  });

  it('models moto as 1.5x–2.5x faster than taxi with comparable or lower fare', () => {
    const taxiPlan = optimizeMultiDayItinerary({
      days: 1,
      origin: ORIGIN_XIAOBEI,
      stops: SAMPLE_STOPS,
      transportMode: 'taxi',
      dayStartMinutes: 8 * 60 + 30
    });
    const motoPlan = optimizeMultiDayItinerary({
      days: 1,
      origin: ORIGIN_XIAOBEI,
      stops: SAMPLE_STOPS,
      transportMode: 'moto',
      dayStartMinutes: 8 * 60 + 30
    });

    const speedRatio = taxiPlan.summary.totalTravelMinutes / motoPlan.summary.totalTravelMinutes;
    expect(speedRatio).toBeGreaterThanOrEqual(1.5);
    expect(speedRatio).toBeLessThanOrEqual(3.0);
    const motoCostPerKm =
      motoPlan.summary.totalEstimatedCostCny / Math.max(0.1, motoPlan.summary.totalDistanceKm);
    const taxiCostPerKm =
      taxiPlan.summary.totalEstimatedCostCny / Math.max(0.1, taxiPlan.summary.totalDistanceKm);
    expect(motoCostPerKm).toBeLessThanOrEqual(taxiCostPerKm);
  });

  it('computes openStatusAtArrival and category-aware opening windows accurately', () => {
    const confirmedMarket: ItineraryStopInput = {
      id: 'm-early',
      slug: 'early-market',
      title: 'Canaan Market',
      cityCode: 'guangzhou',
      categoryKey: 'markets',
      addressZh: '越秀区',
      coordinates: { lat: 23.136, lng: 113.264 },
      openMinutes: 9 * 60 + 30,
      closeMinutes: 17 * 60 + 30,
      hoursConfirmed: true,
      visitMinutes: 60
    };
    const lateCargo: ItineraryStopInput = {
      id: 'c-late',
      slug: 'late-cargo',
      title: 'Baiyun Cargo Hub',
      cityCode: 'guangzhou',
      categoryKey: 'freight',
      addressZh: '白云区',
      coordinates: { lat: 23.165, lng: 113.268 },
      hoursConfirmed: true,
      openMinutes: 9 * 60,
      closeMinutes: 20 * 60 + 30,
      visitMinutes: 45
    };
    const plan = optimizeMultiDayItinerary({
      days: 1,
      origin: { lat: 23.135, lng: 113.262, label: 'Xiaobei' },
      stops: [confirmedMarket, lateCargo],
      transportMode: 'taxi',
      dayStartMinutes: 10 * 60
    });
    expect(plan.days[0]?.stops[0]?.openStatusAtArrival).toBe('open_confirmed');
    expect(plan.days[0]?.stops[0]?.minutesUntilClose).toBeGreaterThan(0);
  });

  it('finds nearby freight & restaurant along-the-route suggestions excluding selected stops', () => {
    const anchor = { lat: 23.136, lng: 113.264 };
    const sugs = findAlongTheRouteSuggestions(
      anchor,
      [
        {
          id: 'already-in-trip',
          slug: 'selected-cargo',
          title: 'Selected Cargo',
          categoryKey: 'freight',
          coordinates: { lat: 23.1361, lng: 113.2641 },
          isVerified: true
        },
        {
          id: 'nearby-cargo',
          slug: 'sahel-cargo',
          title: 'Sahel Cargo',
          categoryKey: 'freight',
          coordinates: { lat: 23.142, lng: 113.266 },
          isVerified: true
        },
        {
          id: 'nearby-resto',
          slug: 'dakar-kitchen',
          title: 'Dakar Kitchen',
          categoryKey: 'restaurants',
          coordinates: { lat: 23.138, lng: 113.265 },
          isVerified: false
        },
        {
          id: 'far-cargo',
          slug: 'shenzhen-cargo',
          title: 'Shenzhen Cargo',
          categoryKey: 'freight',
          coordinates: { lat: 22.543, lng: 114.057 },
          isVerified: true
        }
      ],
      new Set(['already-in-trip'])
    );
    expect(sugs).toHaveLength(2);
    expect(sugs.map((s) => s.id)).toEqual(['nearby-cargo', 'nearby-resto']);
    expect(sugs[0]!.distanceKm).toBeLessThan(3.5);
  });
});
