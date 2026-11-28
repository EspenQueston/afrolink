import { NextResponse } from 'next/server';
import { createSourcingTripSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const items = await repos.account.listTrips();
    return NextResponse.json(
      { items, trips: items },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = createSourcingTripSchema.parse(body);
      const trip = await repos.account.createTrip(parsed);
      return { status: 201, body: { trip, ...trip } };
    }
  });
}
