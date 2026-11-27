import { createReportSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const parsed = createReportSchema.parse(body);
      const report = repos.trust.submitReport(parsed);
      return { status: 201, body: report };
    }
  });
}
