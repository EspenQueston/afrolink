import crypto from 'node:crypto';
import {
  getAdminDeviceLimit,
  listActiveAdminSessions,
  listAllActiveAdminSessions,
  revokeAllUserSessions,
  revokeSessionById
} from '@afrolink/auth';
import { getMemoryStore, persistMemoryStoreToDisk, syncMemoryStoreFromDisk } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const updateAccountSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  preferredChannel: z.enum(['whatsapp', 'wechat', 'phone', 'email']).optional()
});

const revokeSchema = z.object({
  sessionId: z.string().trim().min(1).max(160).optional(),
  everywhere: z.boolean().optional(),
  targetUserId: z.string().trim().min(1).max(120).optional()
});

/**
 * GET /api/admin/account
 * - Every staff member sees their own profile & active Admin devices (quota: 2 for staff, 3 for admin).
 * - Administrators (`admin`) ALSO receive `teamDevices` listing ALL connected devices across the entire team.
 */
export async function GET(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'UNAUTHORIZED', code: 'SESSION_REVOKED' }, 401, {
        'X-Request-Id': ctx.requestId
      });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const profile = store.profiles.get(ctx.actor.userId);
    const currentSid = ctx.actor.sid ?? null;
    const isAdmin = ctx.actor.staffRoles.includes('admin');
    const maxDevices = getAdminDeviceLimit(ctx.actor.staffRoles);
    const sessions = listActiveAdminSessions(ctx.actor.userId, currentSid);

    let teamDevices:
      | Array<{
          userId: string;
          email: string;
          displayName: string;
          roles: string[];
          maxDevices: number;
          sessions: Array<{
            sid: string;
            deviceLabel: string;
            clientType: string;
            ipHint: string | null;
            lastSeenAt: string;
            createdAt: string;
            isCurrent: boolean;
          }>;
        }>
      | undefined;

    if (isAdmin) {
      const allAdminSessions = listAllActiveAdminSessions(currentSid);
      const grouped = new Map<
        string,
        {
          userId: string;
          email: string;
          displayName: string;
          roles: string[];
          maxDevices: number;
          sessions: Array<{
            sid: string;
            deviceLabel: string;
            clientType: string;
            ipHint: string | null;
            lastSeenAt: string;
            createdAt: string;
            isCurrent: boolean;
          }>;
        }
      >();

      for (const s of allAdminSessions) {
        const p = store.profiles.get(s.userId);
        const roleSet = store.staffRolesByUser.get(s.userId);
        const roles =
          roleSet && roleSet.size > 0
            ? Array.from(roleSet)
            : s.roleLabel
              ? s.roleLabel.split(',').map((r) => r.trim()).filter(Boolean)
              : s.userId === ctx.actor.userId
                ? [...ctx.actor.staffRoles]
                : ['staff'];
        let group = grouped.get(s.userId);
        if (!group) {
          group = {
            userId: s.userId,
            email: p?.email ?? s.email ?? 'staff@afrolink.app',
            displayName: p?.displayName ?? s.displayName ?? s.email?.split('@')[0] ?? 'Staff',
            roles,
            maxDevices: getAdminDeviceLimit(roles),
            sessions: []
          };
          grouped.set(s.userId, group);
        }
        group.sessions.push({
          sid: s.sid,
          deviceLabel: s.deviceLabel,
          clientType: s.clientType,
          ipHint: s.ipHint,
          lastSeenAt: s.lastSeenAt,
          createdAt: s.createdAt,
          isCurrent: s.isCurrent
        });
      }

      teamDevices = Array.from(grouped.values()).sort((a, b) => {
        if (a.userId === ctx.actor!.userId) return -1;
        if (b.userId === ctx.actor!.userId) return 1;
        return b.sessions.length - a.sessions.length;
      });
    }

    return adminJsonResponse(
      {
        account: {
          userId: ctx.actor.userId,
          email: profile?.email ?? ctx.actor.email ?? 'admin@afrolink.app',
          displayName: profile?.displayName ?? 'AfroLink Admin',
          phoneE164: profile?.phoneE164 ?? '',
          preferredChannel: profile?.preferredChannel ?? 'email',
          aal: ctx.actor.aal,
          staffRoles: ctx.actor.staffRoles,
          isAdmin,
          maxDevices,
          createdAt: profile?.createdAt ?? null
        },
        currentSessionId: currentSid,
        sessions,
        ...(isAdmin ? { teamDevices } : {})
      },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/** PATCH /api/admin/account — updates the signed-in admin's display name & contact info. */
export async function PATCH(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'UNAUTHORIZED' }, 401, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = updateAccountSchema.parse(await parseAdminJsonBody(request));
    const nowIso = new Date().toISOString();

    let profile = store.profiles.get(ctx.actor.userId);
    const prevName = profile?.displayName ?? null;
    if (!profile) {
      profile = {
        id: ctx.actor.userId,
        email: ctx.actor.email ?? 'admin@afrolink.app',
        displayName: parsed.displayName,
        preferredLocale: 'en',
        countryCode: null,
        avatarUrl: null,
        phoneE164: parsed.phoneE164 ?? null,
        preferredChannel: parsed.preferredChannel ?? 'email',
        notificationPreferences: { transactional: true },
        isBlocked: false,
        deletionRequestedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      store.profiles.set(ctx.actor.userId, profile);
    } else {
      profile.displayName = parsed.displayName;
      if (parsed.phoneE164 !== undefined) profile.phoneE164 = parsed.phoneE164 || null;
      if (parsed.preferredChannel) profile.preferredChannel = parsed.preferredChannel;
      profile.updatedAt = nowIso;
    }

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'admin',
      action: 'account.profile_updated',
      resourceType: 'admin_profile',
      resourceId: ctx.actor.userId,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: { displayName: prevName },
      afterRedacted: { displayName: profile.displayName },
      createdAt: nowIso
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse({ ok: true, displayName: profile.displayName }, 200, {
      'X-Request-Id': ctx.requestId
    });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/**
 * DELETE /api/admin/account
 * - Revokes own device(s), OR (Admin-only) revokes any team member's specific/all device(s).
 */
export async function DELETE(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'UNAUTHORIZED' }, 401, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = revokeSchema.parse(await parseAdminJsonBody(request));

    const isAdmin = ctx.actor.staffRoles.includes('admin');
    const targetUserId = parsed.targetUserId ?? ctx.actor.userId;

    if (targetUserId !== ctx.actor.userId && !isAdmin) {
      return adminJsonResponse(
        { error: 'FORBIDDEN', message: 'Only administrators can disconnect other team members’ devices.' },
        403,
        { 'X-Request-Id': ctx.requestId }
      );
    }

    let revokedCount = 0;
    if (parsed.everywhere) {
      revokedCount = revokeAllUserSessions(targetUserId);
    } else if (parsed.sessionId) {
      revokedCount = revokeSessionById(targetUserId, parsed.sessionId) ? 1 : 0;
    }

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'admin',
      action:
        targetUserId === ctx.actor.userId
          ? 'auth.session_revoked'
          : 'auth.admin_revoked_staff_session',
      resourceType: 'admin_session',
      resourceId: parsed.everywhere ? `all:${targetUserId}` : parsed.sessionId ?? 'current',
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: {
        targetUserId,
        scope: parsed.everywhere ? 'all_devices' : 'single_device',
        revokedCount
      },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse(
      { ok: true, revokedCount, targetUserId },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
