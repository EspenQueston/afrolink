import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ repos }) => {
      const result = await repos.partners.declineAssignment(id);
      return { status: 200, body: result };
    }
  });
}
