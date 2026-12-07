import { describe, expect, it } from 'vitest';
import {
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
});
