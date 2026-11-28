import { adminListingCreateSchema } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '20', 10);
    const result = await repos.catalog.adminListListings({
      city: url.searchParams.get('city') ?? undefined,
      status: url.searchParams.get('status') ?? undefined,
      q: url.searchParams.get('q') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
      limit: Number.isFinite(limitParam) && limitParam >= 1 ? limitParam : 20
    });
    return adminJsonResponse(result, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminListingCreateSchema.parse(body);
      const listing = await repos.catalog.adminCreateListing(parsed);
      return { status: 201, body: { listing, item: listing, ...listing } };
    },
    { requiredPermission: 'catalog:write' }
  );
}
