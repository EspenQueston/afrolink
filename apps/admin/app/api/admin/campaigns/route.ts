import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';
import {
  createCampaign,
  listCampaigns,
  updateCampaignStatus
} from '@/lib/admin-commercial-store';

const createCampaignSchema = z.object({
  organizationId: z.string().min(1),
  name: z.string().trim().min(3).max(140),
  budgetUsd: z.number().min(0).max(100000),
  startsAt: z.string().min(8),
  endsAt: z.string().min(8),
  slotKey: z.enum(['search_top_card', 'city_banner', 'guide_sponsor']).default('search_top_card'),
  targetCityCode: z.enum(['guangzhou', 'foshan']).default('guangzhou'),
  listingId: z.string().nullable().optional(),
  maxImpressions: z.number().int().positive().nullable().optional()
});

const patchCampaignSchema = z.object({
  campaignId: z.string().min(1),
  status: z.enum(['draft', 'active', 'paused', 'ended'])
});

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const actor = await repos.auth.requireStaffPermission('sales:manage_pipeline');
    const items = await listCampaigns(actor);
    return adminJsonResponse({ items }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ actor, body }) => {
      const parsed = createCampaignSchema.parse(body);
      const campaign = await createCampaign(actor!, parsed);
      return { status: 201, body: { campaign } };
    },
    { requiredPermission: 'sales:manage_pipeline' }
  );
}

export async function PATCH(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ actor, body }) => {
      const parsed = patchCampaignSchema.parse(body);
      const updated = await updateCampaignStatus(actor!, parsed.campaignId, parsed.status);
      return { status: 200, body: { campaign: updated } };
    },
    { requiredPermission: 'sales:manage_pipeline' }
  );
}
