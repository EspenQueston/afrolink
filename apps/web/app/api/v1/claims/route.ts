import { createPartnerClaimSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = createPartnerClaimSchema.parse(body);
      const claim = await repos.partners.submitClaim(parsed);
      return {
        status: 201,
        body: { claim, item: claim, ...claim }
      };
    }
  });
}
