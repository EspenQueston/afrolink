import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DomainError } from '@afrolink/database';
import { generateTrackingReference } from '@afrolink/utils';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

const contactInquirySchema = z.object({
  senderName: z.string().trim().min(2).max(120),
  contactChannel: z.enum(['whatsapp', 'wechat', 'email', 'phone']),
  contactValue: z.string().trim().min(3).max(160),
  message: z.string().trim().min(8).max(1500),
  preferredDate: z.string().trim().max(40).optional()
});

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
 * Records a structured direct inquiry for a place, creates a tracked contact event
 * (granting eligible verified-review interaction for signed-in users), and returns a reference.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  return handleIdempotentMutation(request, {
    allowAnonymous: true,
    handler: async ({ body, repos }) => {
      const parsed = contactInquirySchema.parse(body);
      const listing = await repos.catalog.getBySlug(slug, 'fr');
      if (!listing) {
        throw new DomainError('LISTING_NOT_FOUND', 404, 'Listing not found.');
      }

      const trackingRef = generateTrackingReference('AFL');
      const inquiryId = crypto.randomUUID();
      const recorded = await repos.analytics.recordEvent({
        name: 'contact_action_clicked',
        listingId: listing.id,
        properties: {
          channel: parsed.contactChannel,
          eventSource: 'direct_inquiry_form',
          trackingRef,
          inquiryId,
          hasPreferredDate: Boolean(parsed.preferredDate)
        }
      });

      return {
        status: 201,
        body: {
          accepted: true,
          inquiryId,
          trackingRef,
          contactEventId: recorded.contactEventId,
          listingId: listing.id,
          listingSlug: listing.slug,
          channel: parsed.contactChannel,
          createdAt: new Date().toISOString()
        }
      };
    }
  });
}
