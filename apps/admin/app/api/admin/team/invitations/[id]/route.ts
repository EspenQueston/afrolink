import crypto from 'node:crypto';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { adminErrorResponse, adminJsonResponse, getAdminRequestContext } from '@/lib/admin-api';

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { requestId, actor } = await getAdminRequestContext(request);
  try {
    if (!actor || !actor.staffRoles.includes('admin')) {
      throw new DomainError('FORBIDDEN', 403, 'Admin role required to revoke team invitations.');
    }
    const { id } = await context.params;
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const inv = store.staffInvitations.get(id);
    if (!inv) {
      return adminJsonResponse(
        { error: 'NOT_FOUND', message: 'Invitation not found.' },
        404,
        { 'X-Request-Id': requestId }
      );
    }
    const nowIso = new Date().toISOString();
    inv.status = 'revoked';
    inv.updatedAt = nowIso;
    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.userId,
      actorRole: actor.staffRoles[0] ?? 'admin',
      action: 'team.invitation_revoked',
      resourceType: 'staff_invitation',
      resourceId: inv.id,
      requestId,
      ipTruncated: null,
      beforeRedacted: { status: 'pending' },
      afterRedacted: { status: 'revoked', email: inv.email },
      createdAt: nowIso
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse({ ok: true, id: inv.id, status: 'revoked' }, 200, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
