import { NextResponse } from 'next/server';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import {
  estimateFreightQuote,
  estimateInterpreterCost,
  estimateSourcingCost
} from '@afrolink/domain';
import { directBookingRequestSchema } from '@afrolink/schemas';
import { generateTrackingReference } from '@afrolink/utils';
import { notifyAdminOfBooking } from '@/lib/booking-email';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8_192;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const adminEmailBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean } {
  const now = Date.now();
  if (rateBuckets.size > 5_000) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const cur = rateBuckets.get(key);
  if (!cur || cur.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (cur.count >= maxRequests) return { allowed: false };
  cur.count += 1;
  return { allowed: true };
}

function allowAdminEmailBurst(listingId: string): boolean {
  const now = Date.now();
  const key = `email:${listingId}`;
  const cur = adminEmailBuckets.get(key);
  if (!cur || cur.resetAt <= now) {
    adminEmailBuckets.set(key, { count: 1, resetAt: now + 600_000 });
    return true;
  }
  if (cur.count >= 5) return false;
  cur.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  // Prefer trusted edge/proxy headers over client-spoofable x-forwarded-for
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysUtcIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`direct-booking:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { code: 'RATE_LIMITED', message: 'Trop de demandes. Réessayez dans une minute.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { code: 'PAYLOAD_TOO_LARGE', message: 'Payload exceeds limit.' },
      { status: 413, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { code: 'INVALID_JSON', message: 'Invalid JSON payload.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const parsed = directBookingRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid booking input.',
        issues: parsed.error.issues
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const input = parsed.data;
  const today = todayUtcIso();

  if (input.bookingType === 'hotel') {
    if (input.checkIn < today) {
      return NextResponse.json(
        { code: 'INVALID_DATE', message: 'Check-in date cannot be in the past.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const nights = Math.round(
      (Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86_400_000
    );
    if (!Number.isFinite(nights) || nights < 1 || nights > 60) {
      return NextResponse.json(
        { code: 'INVALID_STAY', message: 'Stay duration must be between 1 and 60 nights.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  } else if (input.bookingType === 'restaurant') {
    const maxDate = addDaysUtcIso(31);
    if (input.reservationDate < today || input.reservationDate > maxDate) {
      return NextResponse.json(
        {
          code: 'INVALID_DATE',
          message: 'Restaurant reservation date must be within the next 30 days (1 month max).'
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  } else if (input.bookingType === 'interpreter') {
    if (input.startDate < today) {
      return NextResponse.json(
        { code: 'INVALID_DATE', message: 'Start date cannot be in the past.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  } else if (input.bookingType === 'office') {
    if (input.visitDate < today) {
      return NextResponse.json(
        { code: 'INVALID_DATE', message: 'Visit date cannot be in the past.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(input.listingSlug, 'fr');
  if (!listing) {
    return NextResponse.json(
      { code: 'NOT_FOUND', message: 'Establishment not found.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const referenceCode = generateTrackingReference('BK');
  const listingName = listing.commonName ?? listing.title;

  // Zero-Trust Server-Side Pricing: never trust client-supplied cost estimates.
  // Recalculate authoritative estimates from the official listing profile in DB.
  let sanitizedInput = input;
  let serverCalculatedSummary: string | null = null;

  if (input.bookingType === 'hotel' && listing.accommodationProfile) {
    const matchedUnit = listing.accommodationProfile.units.find((u) => u.id === input.unitId);
    const nights = Math.max(
      1,
      Math.round((Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86_400_000)
    );
    if (matchedUnit) {
      const serverTotalCny = matchedUnit.pricePerNightCny * nights * input.roomCount;
      serverCalculatedSummary = `${matchedUnit.nameFr} · ${nights}n × ${input.roomCount} · ¥${serverTotalCny}`;
    } else {
      serverCalculatedSummary = input.unitName;
    }
  } else if (input.bookingType === 'interpreter') {
    if (listing.interpreterProfile) {
      const est = estimateInterpreterCost({
        profile: listing.interpreterProfile,
        days: input.days,
        targetCity: input.targetCity,
        missionKey: input.missionType
      });
      sanitizedInput = { ...input, estimatedCostCny: est.totalCny };
      serverCalculatedSummary = `${input.languagePair} · ${input.targetCity} · ${input.days}j (${input.missionType}) · ~¥${est.totalCny}`;
    } else {
      sanitizedInput = { ...input, estimatedCostCny: undefined };
      serverCalculatedSummary = `${input.languagePair} · ${input.targetCity} · ${input.days}j (${input.missionType})`;
    }
  } else if (input.bookingType === 'sourcing') {
    if (listing.sourcingProfile) {
      const safeOrderUsd = Math.max(
        listing.sourcingProfile.minOrderUsd,
        Math.min(5_000_000, input.estimatedBudgetUsd ?? listing.sourcingProfile.minOrderUsd)
      );
      const est = estimateSourcingCost({
        profile: listing.sourcingProfile,
        orderValueUsd: safeOrderUsd,
        includeQcInspection: input.serviceType === 'qc_inspection',
        includeContainerLoading: input.serviceType === 'container_loading'
      });
      sanitizedInput = { ...input, estimatedBudgetUsd: safeOrderUsd };
      serverCalculatedSummary = `${input.productCategory} · ${input.serviceType} · Commande $${safeOrderUsd} (Frais $${est.estimatedTotalMinUsd}–$${est.estimatedTotalMaxUsd})`;
    } else {
      serverCalculatedSummary = `${input.productCategory} · ${input.serviceType}`;
    }
  } else if (input.bookingType === 'freight') {
    let serverUsd: number | undefined;
    if (listing.freightProfile) {
      const destLower = input.destinationCountry.toLowerCase();
      const matchedCorridor = listing.freightProfile.corridors.find(
        (c) =>
          c.countryNameFr.toLowerCase() === destLower ||
          c.countryNameEn.toLowerCase() === destLower ||
          c.countryCode.toLowerCase() === destLower
      );
      const numMatch = input.volumeOrWeight.match(/[\d.]+/);
      const qty = numMatch ? Math.max(0.5, Math.min(1000, Number(numMatch[0]) || 1)) : 1;
      if (matchedCorridor) {
        const q = estimateFreightQuote({
          corridor: matchedCorridor,
          mode: input.shippingMode,
          volumeCbm: input.shippingMode === 'sea_lcl' ? qty : 1,
          weightKg: input.shippingMode === 'sea_lcl' ? 10 : qty,
          minVolumeCbm: listing.freightProfile.minVolumeCbm,
          minWeightKg: listing.freightProfile.minWeightKg,
          docFeeUsd: listing.freightProfile.docFeeUsd
        });
        serverUsd = q.estimatedTotalUsd;
      }
    }
    sanitizedInput = { ...input, estimatedCostUsd: serverUsd };
    serverCalculatedSummary = `${input.destinationCountry} · ${input.shippingMode.toUpperCase()} · ${input.volumeOrWeight} (${input.goodsType})${serverUsd ? ` · ~$${serverUsd}` : ''}`;
  } else if (input.bookingType === 'office') {
    serverCalculatedSummary = `${input.visitType} · ${input.teamSize} pers. · ${input.visitDate}${input.notes ? ` · ${input.notes}` : ''}`;
  }

  const emailResult = allowAdminEmailBurst(listing.id)
    ? await notifyAdminOfBooking({
        referenceCode,
        listingName,
        input: sanitizedInput
      })
    : { to: 'throttled@afrolink.internal', status: 'logged_no_provider' as const };

  const b2bSummaryLabel = serverCalculatedSummary;

  const stored = await repos.bookings.createDirectBooking({
    referenceCode,
    bookingType: input.bookingType,
    listingId: listing.id,
    listingSlug: listing.slug,
    listingName,
    guestName: input.guestName,
    phoneOrWhatsapp: input.phoneOrWhatsapp,
    unitId: input.bookingType === 'hotel' ? input.unitId : null,
    unitName: b2bSummaryLabel,
    roomCount:
      input.bookingType === 'hotel'
        ? input.roomCount
        : input.bookingType === 'interpreter'
          ? input.days
          : input.bookingType === 'office'
            ? input.teamSize
            : null,
    checkIn:
      input.bookingType === 'hotel'
        ? input.checkIn
        : input.bookingType === 'interpreter'
          ? input.startDate
          : input.bookingType === 'office'
            ? input.visitDate
            : null,
    checkOut: input.bookingType === 'hotel' ? input.checkOut : null,
    reservationDate: input.bookingType === 'restaurant' ? input.reservationDate : null,
    reservationTime: input.bookingType === 'restaurant' ? input.reservationTime : null,
    partySize: input.bookingType === 'restaurant' ? input.partySize : null,
    adminEmailTo: emailResult.to,
    adminEmailStatus: emailResult.status
  });

  return NextResponse.json(
    {
      ok: true,
      id: stored.id,
      referenceCode,
      bookingType: input.bookingType,
      listingName,
      contacts: listing.contacts,
      adminEmailStatus: emailResult.status,
      receivedAt: stored.createdAt
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
