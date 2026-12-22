import { NextResponse } from 'next/server';
import {
  hydrateActor,
  listUserSessions,
  parseDeviceLabel,
  registerSession,
  resolveRequestActor
} from '@afrolink/auth';
import { authRoute, requireActor } from '@/lib/auth-api';

/** GET /api/v1/auth/sessions — returns all active connected devices for the signed-in user. */
export const GET = authRoute(
  async (request) => {
    const actor = requireActor(await hydrateActor(await resolveRequestActor(request)));
    const currentSid = actor.sid ?? `legacy-${actor.userId.slice(0, 8)}`;

    let sessions = listUserSessions(actor.userId, currentSid);
    // Ensure the currently active device is always represented even after a dev server restart.
    if (!sessions.some((s) => s.sid === currentSid)) {
      const device = parseDeviceLabel(request);
      registerSession({
        sid: currentSid,
        userId: actor.userId,
        clientType: device.clientType,
        deviceLabel: device.deviceLabel,
        ipHint: device.ipHint,
        expSeconds: actor.exp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 3600
      });
      sessions = listUserSessions(actor.userId, currentSid);
    }

    return NextResponse.json({
      currentSessionId: currentSid,
      sessions
    });
  },
  { idempotent: false }
);
