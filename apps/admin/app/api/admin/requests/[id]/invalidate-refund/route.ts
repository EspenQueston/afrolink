import { adminInvalidateRefundSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, idempotencyKey, repos }) => {
      const parsed = adminInvalidateRefundSchema.parse(body);
      const result = await repos.requests.adminInvalidateAndRefund(id, parsed, idempotencyKey);
      return { status: 200, body: result };
    },
    { requiredPermission: 'sales:manage_credits' }
  );
}
