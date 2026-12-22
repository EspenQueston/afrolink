import { z } from 'zod';
import { forgetActorDirectory, markUserBlocked, revokeAllUserSessions } from '@afrolink/auth';
import { appLocaleSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

const updateUserSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  countryCode: z.string().trim().max(4).nullable().optional(),
  preferredLocale: appLocaleSchema.optional(),
  isBlocked: z.boolean().optional(),
  revokeSessions: z.boolean().optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = updateUserSchema.parse(body);
      const { revokeSessions, ...profilePatch } = parsed;
      const user = await repos.audit.adminUpdateUser(id, profilePatch);
      if (parsed.isBlocked === true) {
        markUserBlocked(id, true);
      } else if (parsed.isBlocked === false) {
        markUserBlocked(id, false);
      }
      if (revokeSessions) {
        revokeAllUserSessions(id);
      }
      forgetActorDirectory(id);
      return { status: 200, body: { user, item: user, sessionsRevoked: Boolean(revokeSessions || parsed.isBlocked) } };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ repos }) => {
      const res = await repos.audit.adminAnonymizeUser(id);
      markUserBlocked(id, true);
      forgetActorDirectory(id);
      return { status: 200, body: res };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}
