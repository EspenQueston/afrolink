import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get('status') ?? undefined;
    const planCode = url.searchParams.get('planCode') ?? undefined;
    const items = await repos.partnerSubscriptions.adminList({ status, planCode });
    return adminJsonResponse({ items, total: items.length }, 200, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
