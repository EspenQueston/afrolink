import { NextResponse } from 'next/server';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { directBookingRequestSchema } from '@afrolink/schemas';
import { generateTrackingReference } from '@afrolink/utils';
import { notifyAdminOfBooking } from '@/lib/booking-email';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 8_192;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean } {
  const now = Date.now();
  const cur = rateBuckets.get(key);
  if (!cur || cur.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (cur.count >= maxRequests) return { allowed: false };
  cur.count += 1;
  return { allowed: true };
}

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'local';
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

  const emailResult = await notifyAdminOfBooking({
    referenceCode,
    listingName,
    input
  });

  const b2bSummaryLabel =
    input.bookingType === 'hotel'
      ? input.unitName
      : input.bookingType === 'freight'
        ? `${input.destinationCountry} · ${input.shippingMode.toUpperCase()} · ${input.volumeOrWeight} (${input.goodsType})${input.estimatedCostUsd ? ` · ~$${input.estimatedCostUsd}` : ''}`
        : input.bookingType === 'sourcing'
          ? `${input.productCategory} · ${input.serviceType}${input.estimatedBudgetUsd ? ` · Budget $${input.estimatedBudgetUsd}` : ''}`
          : input.bookingType === 'interpreter'
            ? `${input.languagePair} · ${input.targetCity} · ${input.days}j (${input.missionType})${input.estimatedCostCny ? ` · ~¥${input.estimatedCostCny}` : ''}`
            : input.bookingType === 'office'
              ? `${input.visitType} · ${input.teamSize} pers. · ${input.visitDate}${input.notes ? ` · ${input.notes}` : ''}`
              : null;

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
