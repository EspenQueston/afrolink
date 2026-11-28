import { addTripItemSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = addTripItemSchema.parse(body);
      const res = await repos.account.addTripItem(id, parsed);
      return { status: 201, body: res };
    }
  });
}
