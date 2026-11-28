import { reorderTripItemsSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = reorderTripItemsSchema.parse(body);
      const trip = await repos.account.reorderTripItems(id, parsed.itemIds);
      return { status: 200, body: { trip, ...trip } };
    }
  });
}
