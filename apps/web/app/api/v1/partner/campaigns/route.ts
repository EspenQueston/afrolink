import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

const submitCampaignSchema = z.object({
  listingId: z.string().min(3).max(120),
  name: z.string().trim().min(3).max(120),
  slotKey: z.enum(['search_top_card', 'city_banner', 'guide_sponsor']).default('search_top_card'),
  durationDays: z.number().int().min(3).max(90).default(14),
  budgetUsd: z.number().min(0).max(25_000).default(15),
  bidCpcUsd: z.number().min(0.05).max(10).default(0.12),
  usesPlanSlot: z.boolean().default(false),
  paymentMethod: z.enum(['plan_included', 'wechat_pay', 'alipay']).default('wechat_pay'),
  paymentProofUrl: z.string().trim().max(500).nullable().optional()
});

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const data = await repos.partners.listPartnerCampaigns();
    return NextResponse.json(data, {
      status: 200,
      headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = submitCampaignSchema.parse(body);
      const campaign = await repos.partners.submitPartnerCampaign(parsed);
      return {
        status: 201,
        body: { ok: true, item: campaign }
      };
    }
  });
}
