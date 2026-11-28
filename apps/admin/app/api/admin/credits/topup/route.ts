import { adminCreditTopupSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, idempotencyKey, repos }) => {
      const parsed = adminCreditTopupSchema.parse(body);
      const result = await repos.partners.adminTopupWallet(parsed, idempotencyKey);
      return { status: 200, body: result };
    },
    { requiredPermission: 'sales:manage_credits' }
  );
}
