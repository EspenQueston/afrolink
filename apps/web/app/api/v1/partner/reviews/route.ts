import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const data = await repos.partners.listOwnReviews();
    return NextResponse.json(data, {
      status: 200,
      headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
