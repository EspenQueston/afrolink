import { adminRoleGrantSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminRoleGrantSchema.parse(body);
      const res = await repos.audit.adminManageRole(parsed);
      return { status: 200, body: res };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}
