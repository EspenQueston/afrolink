import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { webBaseUrl } from '@/lib/app-links';
import { createPartnerQrToken } from '@/lib/partner-qr';

/**
 * GET /api/v1/partner/qr/[slug]
 * Issues a 30-day HMAC-signed on-site Partner QR check-in code (SVG + URL)
 * so visiting buyers scanning at the counter unlock verified-interaction reviews (§5.8).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { actor, repos, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      return NextResponse.json(
        { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        { status: 401, headers: { 'X-Request-Id': requestId } }
      );
    }

    const isAuthorized = actor.orgMemberships.length > 0 || actor.staffRoles.length > 0;
    if (!isAuthorized) {
      return NextResponse.json(
        { code: 'FORBIDDEN', message: 'Partner organization membership or staff role required.' },
        { status: 403, headers: { 'X-Request-Id': requestId } }
      );
    }

    const { slug } = await context.params;
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale'));

    const listing = await repos.catalog.getBySlug(slug, locale);
    if (!listing) {
      return NextResponse.json(
        { code: 'NOT_FOUND', message: 'Listing not found.' },
        { status: 404, headers: { 'X-Request-Id': requestId } }
      );
    }

    const { token, expiresAt } = createPartnerQrToken(listing.slug, listing.id);
    const checkInUrl = `${webBaseUrl()}/${locale}/places/${listing.slug}/review?qr=${encodeURIComponent(token)}`;
    const qrSvg = await QRCode.toString(checkInUrl, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#064E3B', light: '#FFFFFF' }
    });

    return NextResponse.json(
      {
        listingId: listing.id,
        slug: listing.slug,
        title: listing.title,
        checkInUrl,
        token,
        expiresAt,
        qrSvg
      },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
