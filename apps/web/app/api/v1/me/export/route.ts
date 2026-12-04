import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

/**
 * GET /api/v1/me/export
 * PIPL / GDPR self-service personal data export scoped strictly to the authenticated user.
 */
export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const bundle = await repos.account.exportMyData();
    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="afrolink-my-data-${dateStamp}.json"`,
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId
      }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
