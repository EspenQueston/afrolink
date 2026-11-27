import { analyticsEventInputSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    allowAnonymous: true,
    handler: async ({ body, repos }) => {
      const parsed = analyticsEventInputSchema.parse(body);
      const saved = await repos.analytics.recordEvent({
        name: parsed.name,
        listingId: parsed.listingId,
        properties: parsed.properties
      });
      return {
        status: 201,
        body: {
          accepted: true,
          id: saved.id,
          contactEventId: saved.contactEventId,
          event: saved
        }
      };
    }
  });
}
