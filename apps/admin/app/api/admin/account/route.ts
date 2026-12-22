import crypto from 'node:crypto';
import {
  listUserSessions,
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
  sessionId: z.string().trim().min(1).max(120).optional(),
  everywhere: z.boolean().optional()
});

/** GET /api/admin/account — returns the signed-in admin's profile, RBAC roles, MFA state & active sessions. */
export async function GET(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const profile = store.profiles.get(ctx.actor.userId);
    const currentSid = ctx.actor.sid ?? `admin-${ctx.actor.userId.slice(0, 8)}`;
    const sessions = listUserSessions(ctx.actor.userId, currentSid);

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
          createdAt: profile?.createdAt ?? null
        },
        currentSessionId: currentSid,
        sessions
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
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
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

    return adminJsonResponse({ ok: true, displayName: profile.displayName }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/** DELETE /api/admin/account — revokes a specific admin session or all sessions. */
export async function DELETE(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = revokeSchema.parse(await parseAdminJsonBody(request));

    if (parsed.everywhere) {
      revokeAllUserSessions(ctx.actor.userId);
    } else if (parsed.sessionId) {
      revokeSessionById(ctx.actor.userId, parsed.sessionId);
    }

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'admin',
      action: 'auth.session_revoked',
      resourceType: 'admin_session',
      resourceId: parsed.everywhere ? 'all' : parsed.sessionId ?? 'current',
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: { scope: parsed.everywhere ? 'all_devices' : 'single_device' },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse({ revoked: true }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
