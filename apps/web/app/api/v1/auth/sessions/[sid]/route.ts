import { NextResponse } from 'next/server';
import { hydrateActor, resolveRequestActor, revokeSessionById } from '@afrolink/auth';
import { getMemoryStore, persistMemoryStoreToDisk } from '@afrolink/database';
import { authRoute, requireActor, signedOutResponse } from '@/lib/auth-api';

/** DELETE /api/v1/auth/sessions/[sid] — revokes a single connected device session immediately. */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ sid: string }> }
) {
  const { sid } = await context.params;
  const handler = authRoute(async (req) => {
    const actor = requireActor(await hydrateActor(await resolveRequestActor(req)));
    const trimmedSid = sid.trim();
    const isCurrent = Boolean(actor.sid && actor.sid === trimmedSid);
    const revoked = revokeSessionById(actor.userId, trimmedSid);

    if (revoked) {
      try {
        const store = getMemoryStore();
        store.notifications.unshift({
          id: globalThis.crypto.randomUUID(),
          recipientUserId: actor.userId,
          notificationType: 'security_sessions_revoked',
          payload: { scope: 'single_device', sessionId: trimmedSid.slice(0, 8) },
          readAt: null,
          createdAt: new Date().toISOString()
        });
        persistMemoryStoreToDisk();
      } catch {
        // non-blocking
      }
    }

    if (isCurrent) {
      return signedOutResponse({ revoked: true, isCurrent: true, sid: trimmedSid });
    }
    return NextResponse.json({ revoked, isCurrent: false, sid: trimmedSid });
  });
  return handler(request);
}
