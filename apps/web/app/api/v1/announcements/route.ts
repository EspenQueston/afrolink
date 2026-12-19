import { NextResponse } from 'next/server';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const audienceParam = url.searchParams.get('audience');
  const audience =
    audienceParam === 'buyers' || audienceParam === 'partners' ? audienceParam : 'all';
  const mode = url.searchParams.get('mode');
  const daysParam = url.searchParams.get('days');
  const categoryParam = url.searchParams.get('category') ?? 'all';

  const repos = createDataAccess({ actor: null, mode: resolveExecutionMode() });

  if (mode === 'feed') {
    const parsedDays = daysParam ? Number(daysParam) : 7;
    const feed = await repos.announcements.listFeed({
      days: Number.isFinite(parsedDays) ? Math.min(30, Math.max(1, parsedDays)) : 7,
      category: categoryParam,
      audience
    });
    return NextResponse.json(feed, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' }
    });
  }

  const items = await repos.announcements.listActive(audience);
  return NextResponse.json(
    { items, activeWindowDays: 7, maxFilterDays: 30 },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
