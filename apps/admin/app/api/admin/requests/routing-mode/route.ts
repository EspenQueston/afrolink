import crypto from 'node:crypto';
import { getMemoryStore, persistMemoryStoreToDisk, syncMemoryStoreFromDisk } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const modeSchema = z.object({
  mode: z.enum(['auto_hybrid', 'manual_only'])
});

/** GET /api/admin/requests/routing-mode — returns current B2B lead routing mode. */
export async function GET(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    return adminJsonResponse(
      { mode: store.leadRoutingMode ?? 'auto_hybrid' },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/** PATCH /api/admin/requests/routing-mode — toggles Auto (Hybrid) vs Manual Only lead assignment. */
export async function PATCH(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'sales')) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = modeSchema.parse(await parseAdminJsonBody(request));
    const prevMode = store.leadRoutingMode ?? 'auto_hybrid';
    store.leadRoutingMode = parsed.mode;

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'admin',
      action: 'routing.mode_changed',
      resourceType: 'routing_config',
      resourceId: 'lead_routing_mode',
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: { mode: prevMode },
      afterRedacted: { mode: parsed.mode },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse({ mode: parsed.mode }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
