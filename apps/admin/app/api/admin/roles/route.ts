import { forgetActorDirectory } from '@afrolink/auth';
import { adminRoleGrantSchema } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { requestId, repos } = await getAdminRequestContext(request);
  try {
    const data = await repos.audit.listStaffRoles();
    return adminJsonResponse(data, 200, { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminRoleGrantSchema.parse(body);
      const res = await repos.audit.adminManageRole(parsed);
      // Immediately clear cached role/block state so revocations & offboarding take effect now.
      forgetActorDirectory(parsed.userId);
      return { status: 200, body: res };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}
