import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const orgId = url.searchParams.get('organizationId') ?? undefined;
    const metrics = await repos.partners.getMetrics(orgId);
    return NextResponse.json(metrics, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
