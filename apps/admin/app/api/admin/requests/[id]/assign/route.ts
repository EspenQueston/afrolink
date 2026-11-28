import { adminAssignRequestSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminAssignRequestSchema.parse(body);
      const result = await repos.requests.adminAssignRequest(id, parsed);
      return { status: 201, body: result };
    },
    { requiredPermission: 'sales:manage_pipeline' }
  );
}
