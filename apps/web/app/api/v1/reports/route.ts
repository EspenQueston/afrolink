import { createReportSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';
import { notifyAdminCriticalEvent } from '@/lib/booking-email';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos, idempotencyKey }) => {
      const parsed = createReportSchema.parse(body);
      const report = await repos.trust.submitReport(parsed);
      void notifyAdminCriticalEvent({
        category: 'Abus & Modération',
        title: `Signalement ${parsed.entityType} (${parsed.category})`,
        details: [
          `Cible : ${parsed.entityId}`,
          `Motif : ${parsed.description.slice(0, 180)}`
        ],
        adminPath: '/moderation',
        idempotencyKey: `adm-rep-${idempotencyKey}`
      });
      return { status: 201, body: report };
    }
  });
}
