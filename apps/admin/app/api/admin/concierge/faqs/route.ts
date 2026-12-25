import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';
import {
  deleteAdminMessagingFaq,
  listAdminMessagingFaqs,
  normalizeShortcut,
  upsertAdminMessagingFaq
} from '@/lib/admin-faqs';

const faqUpsertSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  shortcut: z.string().trim().min(1).max(40),
  title: z.string().trim().min(2).max(80),
  body: z.string().trim().min(2).max(2000),
  category: z.string().trim().max(32).optional()
});

function hasMessagingAccess(staffRoles: string[] | undefined): boolean {
  return Boolean(staffRoles?.some((r) => r === 'admin' || r === 'sales'));
}

/** GET /api/admin/concierge/faqs — List WhatsApp Business-style FAQ quick replies */
export async function GET(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !hasMessagingAccess(ctx.actor.staffRoles)) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    const items = listAdminMessagingFaqs();
    return adminJsonResponse({ items }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/** POST /api/admin/concierge/faqs — Create or update an FAQ quick reply */
export async function POST(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !hasMessagingAccess(ctx.actor.staffRoles)) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    const parsed = faqUpsertSchema.parse(await parseAdminJsonBody(request));
    if (!normalizeShortcut(parsed.shortcut)) {
      return adminJsonResponse(
        { error: 'INVALID_SHORTCUT', message: 'Shortcut must contain letters or numbers.' },
        400,
        { 'X-Request-Id': ctx.requestId }
      );
    }
    const item = upsertAdminMessagingFaq(parsed);
    return adminJsonResponse({ item, items: listAdminMessagingFaqs() }, 201, {
      'X-Request-Id': ctx.requestId
    });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/** DELETE /api/admin/concierge/faqs?id=... — Remove an FAQ quick reply */
export async function DELETE(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !hasMessagingAccess(ctx.actor.staffRoles)) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    const url = new URL(request.url);
    const id = url.searchParams.get('id')?.trim();
    if (!id) {
      return adminJsonResponse({ error: 'MISSING_ID' }, 400, { 'X-Request-Id': ctx.requestId });
    }
    const deleted = deleteAdminMessagingFaq(id);
    if (!deleted) {
      return adminJsonResponse({ error: 'NOT_FOUND' }, 404, { 'X-Request-Id': ctx.requestId });
    }
    return adminJsonResponse({ ok: true, items: listAdminMessagingFaqs() }, 200, {
      'X-Request-Id': ctx.requestId
    });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
