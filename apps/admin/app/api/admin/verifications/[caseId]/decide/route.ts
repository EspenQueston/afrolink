import { recordVerificationDecisionSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function POST(
  request: Request,
  context: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const rawObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const parsed = recordVerificationDecisionSchema.parse({
        ...rawObj,
        caseId: rawObj.caseId ?? caseId
      });
      const result = await repos.trust.adminDecideVerification(caseId, parsed);
      return { status: 200, body: result };
    },
    { requiredPermission: 'verification:review' }
  );
}
