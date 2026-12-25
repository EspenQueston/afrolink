import crypto from 'node:crypto';
import {
  DomainError,
  getMemoryStore,
  isEmailUsedByRegularOrPartner,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { staffRoleKeySchema, z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';
import { hashInviteToken, sendTeamInvitationEmail } from '@/lib/team-invitations';

const createInvitationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  displayName: z.string().trim().min(2, 'Full name is required (min 2 characters).').max(120),
  roleKey: staffRoleKeySchema,
  accessExpiresAt: z.string().datetime().nullable().optional()
});

function resolveAdminOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_ADMIN_URL?.trim().replace(/\/$/, '');
  if (configured) return configured;
  try {
    return new URL(request.url).origin;
  } catch {
    return 'http://localhost:3101';
  }
}

export async function GET(request: Request) {
  const { requestId, actor } = await getAdminRequestContext(request);
  try {
    if (!actor || !actor.staffRoles.includes('admin')) {
      throw new DomainError('FORBIDDEN', 403, 'Admin role required to view team invitations.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const nowMs = Date.now();
    const items = Array.from(store.staffInvitations.values())
      .map((inv) => ({
        id: inv.id,
        email: inv.email,
        displayName: inv.displayName,
        roleKey: inv.roleKey,
        status:
          inv.status === 'pending' && Date.parse(inv.inviteExpiresAt) <= nowMs
            ? ('expired' as const)
            : inv.status,
        invitedByEmail: inv.invitedByEmail,
        accessExpiresAt: inv.accessExpiresAt,
        inviteExpiresAt: inv.inviteExpiresAt,
        createdAt: inv.createdAt
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return adminJsonResponse({ items }, 200, {
      'X-Request-Id': requestId,
      'Cache-Control': 'no-store'
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, actor, requestId }) => {
      const parsed = createInvitationSchema.parse(body);
      syncMemoryStoreFromDisk();
      const store = getMemoryStore();
      const email = parsed.email.trim().toLowerCase();
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();

      // Rule 1: Must NEVER belong to an existing regular user or partner
      if (isEmailUsedByRegularOrPartner(email)) {
        throw new DomainError(
          'CONFLICT',
          409,
          'This email is already registered as a regular user or partner on the platform and cannot be invited to the Admin Team.'
        );
      }

      // Rule 2: Must not already be an active team member
      for (const profile of store.profiles.values()) {
        if (profile.email.trim().toLowerCase() === email) {
          const roles = store.staffRolesByUser.get(profile.id);
          if (roles && roles.size > 0) {
            throw new DomainError(
              'CONFLICT',
              409,
              'This email is already an active Admin Team member.'
            );
          }
        }
      }

      // Rule 3: Must not already have a pending non-expired invitation
      for (const existing of store.staffInvitations.values()) {
        if (
          existing.email.trim().toLowerCase() === email &&
          existing.status === 'pending' &&
          Date.parse(existing.inviteExpiresAt) > nowMs
        ) {
          throw new DomainError(
            'CONFLICT',
            409,
            'A pending invitation has already been sent to this email address.'
          );
        }
      }

      const rawToken = crypto.randomBytes(32).toString('hex');
      const inviteId = crypto.randomUUID();
      const inviteExpiresAt = new Date(nowMs + 7 * 24 * 3600 * 1000).toISOString();
      const inviteUrl = `${resolveAdminOrigin(request)}/invite/${rawToken}`;
      const inviterEmail = actor.email ?? 'admin@afrolink.io';

      store.staffInvitations.set(inviteId, {
        id: inviteId,
        email,
        displayName: parsed.displayName.trim(),
        roleKey: parsed.roleKey,
        tokenHash: hashInviteToken(rawToken),
        invitedByUserId: actor.userId,
        invitedByEmail: inviterEmail,
        accessExpiresAt: parsed.accessExpiresAt ?? null,
        inviteExpiresAt,
        status: 'pending',
        acceptedUserId: null,
        createdAt: nowIso,
        updatedAt: nowIso
      });

      store.auditLogs.unshift({
        id: crypto.randomUUID(),
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'admin',
        action: 'team.invitation_sent',
        resourceType: 'staff_invitation',
        resourceId: inviteId,
        requestId,
        ipTruncated: null,
        beforeRedacted: null,
        afterRedacted: { email, roleKey: parsed.roleKey, accessExpiresAt: parsed.accessExpiresAt ?? null },
        createdAt: nowIso
      });
      persistMemoryStoreToDisk();

      const delivery = await sendTeamInvitationEmail({
        toEmail: email,
        displayName: parsed.displayName.trim(),
        roleKey: parsed.roleKey,
        invitedByEmail: inviterEmail,
        inviteUrl,
        expiresAtIso: inviteExpiresAt
      });

      return {
        status: 201,
        body: {
          invitation: {
            id: inviteId,
            email,
            displayName: parsed.displayName.trim(),
            roleKey: parsed.roleKey,
            status: 'pending',
            inviteExpiresAt,
            accessExpiresAt: parsed.accessExpiresAt ?? null,
            createdAt: nowIso
          },
          inviteUrl,
          emailDelivered: delivery.delivered,
          deliveryProvider: delivery.provider
        }
      };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}
