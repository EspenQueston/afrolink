import { NextResponse } from 'next/server';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const audienceParam = url.searchParams.get('audience');
  const audience =
    audienceParam === 'buyers' || audienceParam === 'partners' ? audienceParam : 'all';

  const repos = createDataAccess({ actor: null, mode: resolveExecutionMode() });
  const items = await repos.announcements.listActive(audience);
  return NextResponse.json(
    { items },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
