import { submitRequestSharingConsentSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';
import { notifyAdminCriticalEvent } from '@/lib/booking-email';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const rawObj =
        body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const parsed = submitRequestSharingConsentSchema.parse({
        ...rawObj,
        requestId: rawObj.requestId ?? id
      });
      const result = await repos.requests.recordConsent(id, parsed);

      // If Hybrid Auto-Router detected ambiguity, immediately notify Admin via Resend email
      const routingAmbiguity = (result as { routingAmbiguityReason?: string | null }).routingAmbiguityReason;
      if (routingAmbiguity) {
        void notifyAdminCriticalEvent({
          category: 'Nouveau Devis B2B',
          title: `Manual assignment needed · ${result.referenceCode}`,
          details: [
            `Request: ${result.referenceCode}`,
            `Reason: ${routingAmbiguity}`,
            `Action: Review suggested partners in Admin Panel /requests`
          ],
          adminPath: '/requests',
          idempotencyKey: `adm-ambig-${result.id}`
        });
      }

      return {
        status: 200,
        body: result
      };
    }
  });
}
