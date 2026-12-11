import { z } from 'zod';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

const patchSchema = z
  .object({
    status: z.enum(['pending', 'active', 'rejected', 'expired']),
    creditsToGrant: z.number().int().min(0).max(5000).optional(),
    durationDays: z.number().int().min(1).max(365).optional()
  })
  .strict();

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const { id: rawId } = await context.params;
    const id = uuidSchema.parse(rawId);
    const raw = (await request.json()) as unknown;
    const parsed = patchSchema.parse(raw);
    const updated = await repos.partnerSubscriptions.adminUpdateStatus(id, parsed);

    const url = process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (url && serviceKey && url.startsWith('https://')) {
      void fetch(`${url}/rest/v1/partner_subscriptions?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          status: updated.status,
          credits_granted: updated.creditsGranted,
          activated_at: updated.activatedAt,
          expires_at: updated.expiresAt,
          updated_at: updated.updatedAt
        })
      }).catch(() => {});
    }

    return adminJsonResponse({ subscription: updated }, 200, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
