import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';
import { AFROLINK_PLANS, listPartnersCrm } from '@/lib/admin-commercial-store';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const actor = await repos.auth.requireStaffPermission('sales:manage_pipeline');
    const items = await listPartnersCrm(actor);
    return adminJsonResponse({ items, plans: AFROLINK_PLANS }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
