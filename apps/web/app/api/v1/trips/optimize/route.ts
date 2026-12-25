import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  findAlongTheRouteSuggestions,
  optimizeMultiDayItinerary,
  ORIGIN_NODE_ID,
  type ItineraryStopInput,
  type TransportMode
} from '@afrolink/domain';
import { resolvePublicLocale } from '@afrolink/i18n';
import { wgs84ToGcj02 } from '@afrolink/utils';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const MAX_BODY_BYTES = 16_384;

const optimizeRequestSchema = z
  .object({
    listingIds: z
      .array(z.string().trim().min(1).max(80))
      .min(1)
      .max(28)
      .transform((ids) => Array.from(new Set(ids))),
    days: z.number().int().min(1).max(7).default(2),
    transportMode: z.enum(['moto', 'metro', 'taxi', 'car', 'walk']).default('moto'),
    origin: z
      .object({
        lat: z.number().finite().min(-90).max(90),
        lng: z.number().finite().min(-180).max(180),
        label: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .transform((s) => s.replace(/[\u0000-\u001F\u007F<>]/g, ''))
      })
      .strict(),
    dayStartMinutes: z.number().int().min(360).max(840).optional(),
    dayEndMinutes: z.number().int().min(720).max(1380).optional(),
    lunchBreakMinutes: z.number().int().min(0).max(120).optional(),
    bufferPercent: z.number().int().min(0).max(30).optional(),
    locale: z.enum(['fr', 'en']).optional()
  })
  .strict()
  .refine(
    (data) => {
      const start = data.dayStartMinutes ?? 540;
      const end = data.dayEndMinutes ?? 1110;
      return end >= start + 90;
    },
    { message: 'dayEndMinutes must be at least 90 minutes after dayStartMinutes.' }
  );

function parseHmToMinutes(hm: string | null | undefined): number | null {
  if (!hm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  return h * 60 + min;
}

/**
 * Optional Amap (Gaode Maps) live distance/duration matrix fetch when AMAP_WEB_SERVICE_KEY is set.
 * Uses GCJ-02 coordinates natively; gracefully falls back to Guangdong TD model if unset or unreachable.
 */
async function tryFetchAmapTravelMatrix(
  origin: { lat: number; lng: number },
  stops: readonly ItineraryStopInput[],
  mode: TransportMode
): Promise<Record<string, number> | undefined> {
  const key = process.env.AMAP_WEB_SERVICE_KEY?.trim();
  if (!key || stops.length === 0 || stops.length > 12 || mode === 'metro') {
    return undefined;
  }

  const amapType = mode === 'walk' ? '3' : '1'; // 1 = driving with road network, 3 = walking
  const nodes = [
    { id: ORIGIN_NODE_ID, pt: wgs84ToGcj02(origin) },
    ...stops.map((s) => ({ id: s.id, pt: wgs84ToGcj02(s.coordinates) }))
  ];

  const matrix: Record<string, number> = {};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    // Query each destination from all origins in parallel (1 call per node, max 13 calls)
    await Promise.all(
      nodes.map(async (dest) => {
        const originsParam = nodes
          .filter((o) => o.id !== dest.id)
          .map((o) => `${o.pt.lng.toFixed(6)},${o.pt.lat.toFixed(6)}`)
          .join('|');
        const destParam = `${dest.pt.lng.toFixed(6)},${dest.pt.lat.toFixed(6)}`;
        const url = `https://restapi.amap.com/v3/distance?key=${encodeURIComponent(key)}&origins=${encodeURIComponent(originsParam)}&destination=${encodeURIComponent(destParam)}&type=${amapType}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const json = (await res.json()) as {
          status?: string;
          results?: Array<{ origin_id?: string; duration?: string }>;
        };
        if (json.status !== '1' || !Array.isArray(json.results)) return;
        const originNodes = nodes.filter((o) => o.id !== dest.id);
        for (const r of json.results) {
          const idx = Number(r.origin_id) - 1;
          const durSec = Number(r.duration);
          if (originNodes[idx] && Number.isFinite(durSec) && durSec >= 0) {
            matrix[`${originNodes[idx]!.id}->${dest.id}`] = Math.max(3, Math.round(durSec / 60));
          }
        }
      })
    );
    return Object.keys(matrix).length > 0 ? matrix : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds 16 KB limit.' },
        { status: 413, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    }

    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds 16 KB limit.' },
        { status: 413, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    }
    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
        { status: 400, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    }

    const parsedResult = optimizeRequestSchema.safeParse(rawBody);
    if (!parsedResult.success) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: parsedResult.error.issues[0]?.message ?? 'Invalid itinerary parameters.',
          issues: parsedResult.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message
          }))
        },
        { status: 400, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    }
    const parsed = parsedResult.data;
    const locale = resolvePublicLocale(parsed.locale ?? 'fr');

    // Paginate cleanly across all published listings (never miss listings past page 1)
    const byId = new Map<string, Awaited<ReturnType<typeof repos.catalog.searchListings>>['items'][number]>();
    let cursor: string | undefined;
    for (let page = 0; page < 10; page++) {
      const pageRes = await repos.catalog.searchListings({ limit: 100, cursor }, locale);
      for (const item of pageRes.items) {
        byId.set(item.id, item);
      }
      if (!pageRes.nextCursor || pageRes.items.length === 0) break;
      cursor = pageRes.nextCursor;
    }

    const resolvedStops: ItineraryStopInput[] = [];
    for (const id of parsed.listingIds) {
      const item = byId.get(id);
      if (!item) continue;

      let openMin: number | null = null;
      let closeMin: number | null = null;
      let hoursConfirmed = false;
      try {
        const detail = await repos.catalog.getBySlug(item.slug, locale);
        if (detail?.hoursConfirmed && Array.isArray(detail.hours) && detail.hours.length > 0) {
          const firstOpen = detail.hours.find((h) => !h.isClosed && h.opensAt && h.closesAt);
          if (firstOpen) {
            openMin = parseHmToMinutes(firstOpen.opensAt);
            closeMin = parseHmToMinutes(firstOpen.closesAt);
            hoursConfirmed = openMin !== null && closeMin !== null;
          }
        }
      } catch {
        // Keep safe defaults
      }

      resolvedStops.push({
        id: item.id,
        slug: item.slug,
        title: item.commonName ?? item.title,
        cityCode: item.cityCode,
        districtName: item.districtName,
        categoryKey: item.categoryKey,
        addressZh: item.addressZh,
        addressTranslated: item.addressTranslated,
        coordinates: item.coordinatesWgs84,
        openMinutes: openMin,
        closeMinutes: closeMin,
        hoursConfirmed
      });
    }

    if (resolvedStops.length === 0) {
      return NextResponse.json(
        { error: 'NO_VALID_LISTINGS', message: 'Select at least one valid place to optimize.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const travelMatrixMinutes = await tryFetchAmapTravelMatrix(
      parsed.origin,
      resolvedStops,
      parsed.transportMode
    );

    const plan = optimizeMultiDayItinerary({
      days: parsed.days,
      origin: parsed.origin,
      stops: resolvedStops,
      transportMode: parsed.transportMode,
      dayStartMinutes: parsed.dayStartMinutes,
      dayEndMinutes: parsed.dayEndMinutes,
      lunchBreakMinutes: parsed.lunchBreakMinutes,
      bufferPercent: parsed.bufferPercent,
      travelMatrixMinutes
    });

    // Attach Sprint 3 "Along the Route" nearby verified Cargo / Restaurant suggestions to each day
    const selectedSet = new Set(parsed.listingIds);
    const routeCandidates = Array.from(byId.values())
      .filter((l) => l.categoryKey === 'freight' || l.categoryKey === 'restaurants')
      .map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.commonName ?? l.title,
        categoryKey: l.categoryKey,
        districtName: l.districtName,
        coordinates: l.coordinatesWgs84,
        isVerified:
          l.trustLevel === 'identity_checked' ||
          l.trustLevel === 'location_checked' ||
          l.trustLevel === 'performance_observed'
      }));

    for (const day of plan.days) {
      const last = day.stops[day.stops.length - 1];
      if (!last) continue;
      day.alongTheRouteSuggestions = findAlongTheRouteSuggestions(
        last.stop.coordinates,
        routeCandidates,
        selectedSet,
        { maxRadiusKm: 4.0 }
      );
    }

    return NextResponse.json(plan, {
      status: 200,
      headers: {
        'X-Request-Id': requestId,
        'Cache-Control': 'no-store, private'
      }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
