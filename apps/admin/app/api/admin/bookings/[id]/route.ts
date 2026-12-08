import { z } from 'zod';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

const statusPatchSchema = z
  .object({
    status: z.enum(['new', 'contacted', 'confirmed', 'cancelled'])
  })
  .strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const { id } = await context.params;
    const raw = (await request.json()) as unknown;
    const parsed = statusPatchSchema.parse(raw);
    const updated = await repos.bookings.adminUpdateBookingStatus(id, parsed.status);
    return adminJsonResponse({ booking: updated }, 200, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
