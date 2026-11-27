import { requestFeedbackSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const parsed = requestFeedbackSchema.parse(body);
      const feedback = repos.requests.submitFeedback(id, parsed);
      return {
        status: 201,
        body: { feedback, ...feedback }
      };
    }
  });
}
