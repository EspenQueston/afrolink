import { submitRequestSharingConsentSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const rawObj =
        body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const parsed = submitRequestSharingConsentSchema.parse({
        ...rawObj,
        requestId: rawObj.requestId ?? id
      });
      const result = await repos.requests.recordConsent(id, parsed);
      return {
        status: 200,
        body: result
      };
    }
  });
}
