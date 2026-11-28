import { NextResponse } from 'next/server';
import { markNotificationReadSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const data = await repos.notifications.listMyNotifications();
    return NextResponse.json(data, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function PATCH(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = markNotificationReadSchema.parse(body);
      const res = await repos.notifications.markRead(parsed);
      return { status: 200, body: res };
    }
  });
}
