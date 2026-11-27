import { transitionRequestSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const parsed = transitionRequestSchema.parse(body);
      const detail = repos.requests.transitionStatus(id, parsed);
      return {
        status: 200,
        body: { item: detail, request: detail, ...detail }
      };
    }
  });
}
