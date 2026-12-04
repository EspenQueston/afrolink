import { NextResponse } from 'next/server';
import { DomainError } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';
import {
  listUserDeviceTokens,
  removeUserDeviceToken,
  upsertUserDeviceToken
} from '@/lib/device-tokens-store';

const registerTokenSchema = z.object({
  platform: z.enum(['ios', 'android', 'web']),
  pushToken: z.string().trim().min(12).max(512)
});

const removeTokenSchema = z.object({
  pushToken: z.string().trim().min(12).max(512)
});

export async function GET(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    const items = await listUserDeviceTokens(actor);
    return NextResponse.json({ items }, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ actor, body }) => {
      if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
      const parsed = registerTokenSchema.parse(body);
      const token = await upsertUserDeviceToken(actor, parsed);
      return { status: 201, body: { deviceToken: token, ...token } };
    }
  });
}

export async function DELETE(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ actor, body }) => {
      if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
      const parsed = removeTokenSchema.parse(body);
      const result = await removeUserDeviceToken(actor, parsed.pushToken);
      return { status: 200, body: result };
    }
  });
}
