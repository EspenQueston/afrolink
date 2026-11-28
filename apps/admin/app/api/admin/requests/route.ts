import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '20', 10);
    const result = await repos.requests.adminListRequests({
      city: url.searchParams.get('city') ?? undefined,
      requestType: url.searchParams.get('requestType') ?? undefined,
      status: url.searchParams.get('status') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
      limit: Number.isFinite(limitParam) && limitParam >= 1 ? limitParam : 20
    });
    return adminJsonResponse(result, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
