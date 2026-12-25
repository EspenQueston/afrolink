import { getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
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
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const url = new URL(request.url);
    const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '50', 10);
    const result = await repos.catalog.adminListListings({
      city: url.searchParams.get('city') ?? undefined,
      category: url.searchParams.get('category') ?? undefined,
      status: url.searchParams.get('status') ?? undefined,
      q: url.searchParams.get('q') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
      limit: Number.isFinite(limitParam) && limitParam >= 1 ? Math.min(limitParam, 200) : 50
    });

    // Attach partner organization info for direct assignment UI
    const enrichedItems = result.items.map((item) => {
      const stored = store.listings.get(item.id);
      const orgId = stored?.organizationId ?? null;
      const org = orgId ? store.organizations.get(orgId) : null;
      return {
        ...item,
        organizationId: orgId,
        organizationName: org?.displayName ?? null
      };
    });

    const partners = Array.from(store.organizations.values())
      .map((o) => ({
        id: o.id,
        displayName: o.displayName,
        legalName: o.legalName,
        cityCode: o.orgType || 'partner',
        trustLevel: o.trustStatus
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return adminJsonResponse(
      { ...result, items: enrichedItems, partners },
      200,
      { 'X-Request-Id': requestId }
    );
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
