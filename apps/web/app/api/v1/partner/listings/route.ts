import { NextResponse } from 'next/server';
import { partnerListingUpdateSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const orgId = url.searchParams.get('organizationId') ?? undefined;
    const data = await repos.partners.listPartnerListings(orgId);
    return NextResponse.json(data, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function PATCH(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = partnerListingUpdateSchema.parse(body);
      const updated = await repos.partners.updatePartnerListing(parsed);
      return { status: 200, body: { listing: updated, ...updated } };
    }
  });
}
