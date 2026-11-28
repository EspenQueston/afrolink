import { partnerAssignmentStatusUpdateSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = partnerAssignmentStatusUpdateSchema.parse(body);
      const result = await repos.partners.updateAssignmentStatus(id, parsed);
      return { status: 200, body: result };
    }
  });
}
