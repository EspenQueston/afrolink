import type { RequestActor } from '@afrolink/auth';
import { resolveExecutionMode, withRlsSession } from '@afrolink/database';

export type DevicePlatform = 'ios' | 'android' | 'web';

export interface DeviceTokenRecord {
  id: string;
  userId: string;
  platform: DevicePlatform;
  pushToken: string;
  lastActiveAt: string;
}

const g = globalThis as unknown as {
  __afrolinkDeviceTokens?: Map<string, DeviceTokenRecord>;
};

function memoryStore(): Map<string, DeviceTokenRecord> {
  if (!g.__afrolinkDeviceTokens) {
    g.__afrolinkDeviceTokens = new Map<string, DeviceTokenRecord>();
  }
  return g.__afrolinkDeviceTokens;
}

export async function listUserDeviceTokens(actor: RequestActor): Promise<DeviceTokenRecord[]> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (sql) => {
      const rows = await sql`
        SELECT id, user_id, platform, push_token, last_active_at
        FROM public.device_tokens
        WHERE user_id = ${actor.userId}::uuid
        ORDER BY last_active_at DESC
      `;
      return rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        platform: r.platform as DevicePlatform,
        pushToken: String(r.push_token),
        lastActiveAt: new Date(String(r.last_active_at)).toISOString()
      }));
    });
  }

  return Array.from(memoryStore().values()).filter((t) => t.userId === actor.userId);
}

export async function upsertUserDeviceToken(
  actor: RequestActor,
  input: { platform: DevicePlatform; pushToken: string }
): Promise<DeviceTokenRecord> {
  const now = new Date().toISOString();

  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (sql) => {
      const [row] = await sql`
        INSERT INTO public.device_tokens (user_id, platform, push_token, last_active_at)
        VALUES (${actor.userId}::uuid, ${input.platform}, ${input.pushToken}, now())
        ON CONFLICT (push_token)
        DO UPDATE SET
          user_id = EXCLUDED.user_id,
          platform = EXCLUDED.platform,
          last_active_at = now()
        RETURNING id, user_id, platform, push_token, last_active_at
      `;
      return {
        id: String(row!.id),
        userId: String(row!.user_id),
        platform: row!.platform as DevicePlatform,
        pushToken: String(row!.push_token),
        lastActiveAt: new Date(String(row!.last_active_at)).toISOString()
      };
    });
  }

  const existing = memoryStore().get(input.pushToken);
  const record: DeviceTokenRecord = {
    id: existing?.id ?? globalThis.crypto.randomUUID(),
    userId: actor.userId,
    platform: input.platform,
    pushToken: input.pushToken,
    lastActiveAt: now
  };
  memoryStore().set(input.pushToken, record);
  return record;
}

export async function removeUserDeviceToken(
  actor: RequestActor,
  pushToken: string
): Promise<{ removed: boolean }> {
  if (resolveExecutionMode() === 'postgres') {
    return withRlsSession(actor, async (sql) => {
      const rows = await sql`
        DELETE FROM public.device_tokens
        WHERE user_id = ${actor.userId}::uuid AND push_token = ${pushToken}
        RETURNING id
      `;
      return { removed: rows.length > 0 };
    });
  }

  const existing = memoryStore().get(pushToken);
  if (existing && existing.userId === actor.userId) {
    memoryStore().delete(pushToken);
    return { removed: true };
  }
  return { removed: false };
}
