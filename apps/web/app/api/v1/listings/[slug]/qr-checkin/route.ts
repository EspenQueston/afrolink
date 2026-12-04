import { NextResponse } from 'next/server';
import { z } from 'zod';
import { DomainError } from '@afrolink/database';
import { handleIdempotentMutation } from '@/lib/api-helpers';
import { verifyPartnerQrToken } from '@/lib/partner-qr';

const qrCheckinSchema = z.object({
  token: z.string().trim().min(16).max(512)
});

/**
 * POST /api/v1/listings/[slug]/qr-checkin
 * Verifies a scanned on-site Partner QR token and logs a traceable `partner_qr_scan`
 * interaction so the authenticated member can publish a verified review (§5.8).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = qrCheckinSchema.parse(body);
      const check = verifyPartnerQrToken(parsed.token, slug);
      if (!check.valid) {
        throw new DomainError('VALIDATION_ERROR', 400, check.reason);
      }

      const listing = await repos.catalog.getBySlug(slug, 'fr');
      if (!listing || listing.id !== check.payload.listingId) {
        throw new DomainError('NOT_FOUND', 404, 'Listing not found for this QR code.');
      }

      const recorded = await repos.analytics.recordEvent({
        name: 'contact_action_clicked',
        listingId: listing.id,
        properties: {
          channel: 'partner_qr_scan',
          eventSource: 'onsite_partner_qr',
          listingSlug: listing.slug
        }
      });

      return {
        status: 201,
        body: {
          verified: true,
          interactionType: 'partner_qr_scan',
          contactEventId: recorded.contactEventId,
          listingId: listing.id,
          listingSlug: listing.slug,
          verifiedAt: new Date().toISOString()
        }
      };
    }
  });
}

export async function GET() {
  return NextResponse.json({ message: 'Use POST with a signed Partner QR token.' }, { status: 405 });
}
