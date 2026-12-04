import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';
import {
  AFROLINK_PLANS,
  createSubscription,
  listSubscriptions
} from '@/lib/admin-commercial-store';

const createSubSchema = z.object({
  organizationId: z.string().min(1),
  tier: z.enum(['starter', 'verified', 'growth', 'business']),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  externalInvoiceRef: z.string().trim().max(120).nullable().optional(),
  grantIncludedCredits: z.boolean().default(true)
});

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const actor = await repos.auth.requireStaffPermission('sales:manage_credits');
    const items = await listSubscriptions(actor);
    return adminJsonResponse({ items, plans: AFROLINK_PLANS }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ actor, body, repos, idempotencyKey }) => {
      const parsed = createSubSchema.parse(body);
      const subscription = await createSubscription(actor!, parsed);
      const plan = AFROLINK_PLANS.find((p) => p.tier === parsed.tier);
      let creditTopup: unknown = null;
      if (parsed.grantIncludedCredits && plan && plan.includedMonthlyCredits > 0) {
        creditTopup = await repos.partners.adminTopupWallet(
          {
            organizationId: parsed.organizationId,
            credits: plan.includedMonthlyCredits,
            externalInvoiceRef: parsed.externalInvoiceRef ?? `SUB-${subscription.id.slice(0, 8)}`,
            note: `Plan ${plan.name} monthly included credits`
          },
          `${idempotencyKey}:credits`
        );
      }
      return { status: 201, body: { subscription, creditTopup } };
    },
    { requiredPermission: 'sales:manage_credits' }
  );
}
