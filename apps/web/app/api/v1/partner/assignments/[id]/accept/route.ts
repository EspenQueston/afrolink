import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ idempotencyKey, repos }) => {
      const assignment = await repos.partners.acceptAssignment(id, idempotencyKey);
      return { status: 200, body: { assignment, item: assignment, ...assignment } };
    }
  });
}
