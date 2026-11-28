import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { id } = await context.params;
    const detail = await repos.requests.getRequestDetail(id);
    return NextResponse.json(
      { item: detail, request: detail, ...detail },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
