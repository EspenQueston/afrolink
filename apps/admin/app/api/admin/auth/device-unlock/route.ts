import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  isAuthServiceError,
  listActiveAdminSessions,
  resolveAuthMode,
  revokeSessionById,
  supabaseSignIn
} from '@afrolink/auth';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { adminAuthRoute, assertStaff } from '@/lib/admin-auth';
import { verifyStaffPassword } from '@/lib/team-invitations';

const unlockSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
  targetSid: z.string().trim().min(1).max(160),
  note: z.string().trim().max(240).optional()
});

function deterministicDevAdminId(email: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`afrolink-local-admin:${email.toLowerCase()}`)
    .digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/**
 * POST /api/admin/auth/device-unlock
 * Verified via password re-confirmation when a staff member hits their concurrent device limit:
 * - If caller is `admin` (at 3/3): immediately revokes `targetSid` so they can sign in without lockout.
 * - If caller is non-admin staff (at 2/2, e.g. lost a device): notifies all active Administrators
 *   with verified identity + lost device details so an Admin can disconnect that device in 1 click.
 */
export const POST = adminAuthRoute(async (_request, { body, requestId }) => {
  const input = unlockSchema.parse(body);
  const email = input.email.trim().toLowerCase();

  syncMemoryStoreFromDisk();
  const store = getMemoryStore();

  let verifiedUserId: string | null = null;
  let verifiedRoles: string[] = [];
  let verifiedName = email.split('@')[0] ?? 'Staff';

  // 1. Check invited local Admin Staff credentials first
  const storedCred = store.staffCredentials.get(email);
  if (storedCred) {
    if (!verifyStaffPassword(input.password, storedCred.salt, storedCred.hash)) {
      throw new DomainError('UNAUTHORIZED', 401, 'Invalid email or password.');
    }
    const profile = Array.from(store.profiles.values()).find(
      (p) => p.email.trim().toLowerCase() === email
    );
    const roles = profile ? Array.from(store.staffRolesByUser.get(profile.id) ?? []) : [];
    if (!profile || profile.isBlocked || roles.length === 0) {
      throw new DomainError('FORBIDDEN', 403, 'Staff account is inactive or blocked.');
    }
    verifiedUserId = profile.id;
    verifiedRoles = roles;
    verifiedName = profile.displayName || verifiedName;
  } else if (resolveAuthMode() === 'supabase') {
    try {
      const signed = await supabaseSignIn(email, input.password);
      const dir = await assertStaff(signed.state.userId, signed.state.accessToken);
      verifiedUserId = signed.state.userId;
      verifiedRoles = dir.staffRoles;
      const p = store.profiles.get(verifiedUserId);
      if (p?.displayName) verifiedName = p.displayName;
    } catch (err) {
      const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
      const isDeployed = env === 'production' || env === 'staging';
      const isOffline =
        isAuthServiceError(err) &&
        (err.code === 'AUTH_SERVICE_UNREACHABLE' || err.code === 'DIRECTORY_UNAVAILABLE');
      if (isDeployed || !isOffline) throw err;
      verifiedUserId = deterministicDevAdminId(email);
      verifiedRoles = ['admin'];
    }
  } else {
    throw new DomainError('UNAUTHORIZED', 401, 'Invalid email or password.');
  }

  if (!verifiedUserId) {
    throw new DomainError('UNAUTHORIZED', 401, 'Invalid email or password.');
  }

  const active = listActiveAdminSessions(verifiedUserId);
  const targetSession = active.find((s) => s.sid === input.targetSid);
  if (!targetSession) {
    throw new DomainError('NOT_FOUND', 404, 'Selected device session is no longer active.');
  }

  const nowIso = new Date().toISOString();
  const isAdmin = verifiedRoles.includes('admin');

  if (isAdmin) {
    revokeSessionById(verifiedUserId, input.targetSid);
    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: verifiedUserId,
      actorRole: 'admin',
      action: 'auth.admin_self_unlocked_device',
      resourceType: 'admin_session',
      resourceId: input.targetSid,
      requestId,
      ipTruncated: null,
      beforeRedacted: { deviceLabel: targetSession.deviceLabel },
      afterRedacted: { revoked: true },
      createdAt: nowIso
    });
    persistMemoryStoreToDisk();

    return NextResponse.json({
      ok: true,
      mode: 'revoked_immediately',
      message: `L’appareil « ${targetSession.deviceLabel} » a été déconnecté. Vous pouvez maintenant vous connecter.`
    });
  }

  // Non-admin staff member: notify every active Administrator so they can approve & disconnect the lost device
  const adminUserIds = new Set<string>();
  for (const [uid, roleSet] of store.staffRolesByUser.entries()) {
    if (roleSet.has('admin')) adminUserIds.add(uid);
  }
  if (adminUserIds.size === 0) {
    adminUserIds.add('admin-broadcast');
  }

  for (const adminUid of adminUserIds) {
    store.notifications.unshift({
      id: crypto.randomUUID(),
      recipientUserId: adminUid,
      notificationType: 'admin_device_unlock_request',
      payload: {
        title: `Demande de déconnexion appareil · ${verifiedName}`,
        body: `${verifiedName} (${email}) demande à déconnecter « ${targetSession.deviceLabel} » (${targetSession.ipHint ?? 'Local'}).`,
        requesterUserId: verifiedUserId,
        requesterEmail: email,
        requesterName: verifiedName,
        requesterRole: verifiedRoles.join(', '),
        targetSid: input.targetSid,
        targetDeviceLabel: targetSession.deviceLabel,
        note: input.note ?? null,
        href: '/account'
      },
      readAt: null,
      createdAt: nowIso
    });
  }

  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId: verifiedUserId,
    actorRole: verifiedRoles[0] ?? 'staff',
    action: 'auth.device_unlock_requested',
    resourceType: 'admin_session',
    resourceId: input.targetSid,
    requestId,
    ipTruncated: null,
    beforeRedacted: null,
    afterRedacted: {
      requesterEmail: email,
      targetDeviceLabel: targetSession.deviceLabel,
      note: input.note ?? null
    },
    createdAt: nowIso
  });
  persistMemoryStoreToDisk();

  return NextResponse.json({
    ok: true,
    mode: 'admin_notified',
    message:
      'Mot de passe confirmé ✓ Une demande de déconnexion a été envoyée à votre administrateur. Dès validation, vous pourrez vous connecter ici.'
  });
});
