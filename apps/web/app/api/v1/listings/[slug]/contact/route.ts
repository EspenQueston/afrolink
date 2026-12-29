import { NextResponse } from 'next/server';
import { generateTrackingReference } from '@afrolink/utils';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

/**
 * GET /api/v1/listings/[slug]/contact
 * Returns public contact channels, opening hours and a fresh tracking reference for the place.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { slug } = await context.params;
    const listing = await repos.catalog.getBySlug(slug, 'fr');
    if (!listing) {
      return NextResponse.json(
        { error: 'LISTING_NOT_FOUND', code: 'LISTING_NOT_FOUND', message: 'Listing not found.' },
        { status: 404, headers: { 'X-Request-Id': requestId } }
      );
    }

    return NextResponse.json(
      {
        listingId: listing.id,
        slug: listing.slug,
        trackingRef: generateTrackingReference('AFL'),
        contacts: listing.contacts,
        hours: listing.hours,
        externalMapLinks: listing.externalMapLinks
      },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

/**
 * POST /api/v1/listings/[slug]/contact
 * Decommissioned (410 Gone): the legacy anonymous direct-message form was removed
 * across Web/PWA and Mobile to eliminate spam & LTR/oCPC ranking abuse.
 * All messaging now routes through the authenticated encrypted chat (/api/v1/messages).
 */
export async function POST() {
  return NextResponse.json(
    {
      error: 'LEGACY_CONTACT_FORM_REMOVED',
      code: 'LEGACY_CONTACT_FORM_REMOVED',
      message: 'Use the authenticated encrypted messaging API (/api/v1/messages).'
    },
    { status: 410, headers: { 'Cache-Control': 'no-store' } }
  );
}
