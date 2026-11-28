import { NextResponse } from 'next/server';
import { updateTripSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { id } = await context.params;
    const trip = await repos.account.getTrip(id);
    return NextResponse.json(
      { trip, ...trip },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = updateTripSchema.parse(body);
      const trip = await repos.account.updateTrip(id, parsed);
      return { status: 200, body: { trip, ...trip } };
    }
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleIdempotentMutation(request, {
    handler: async ({ repos }) => {
      const res = await repos.account.deleteTrip(id);
      return { status: 200, body: res };
    }
  });
}
