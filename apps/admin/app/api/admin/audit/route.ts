import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '50', 10);
    const page = await repos.audit.listAuditLogs({
      resourceType: url.searchParams.get('resourceType') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
      limit: Number.isFinite(limitParam) && limitParam >= 1 ? limitParam : 50
    });
    return adminJsonResponse(page, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
