import { adminModerationDecisionSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    ({ body, repos }) => {
      const parsed = adminModerationDecisionSchema.parse(body);
      const result = repos.trust.adminDecideModeration(parsed);
      return { status: 200, body: result };
    },
    { requiredPermission: 'moderation:act' }
  );
}
