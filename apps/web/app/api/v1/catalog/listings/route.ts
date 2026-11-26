import { NextResponse } from 'next/server';
import { queryPilotCatalog } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { catalogSearchQuerySchema } from '@afrolink/schemas';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = resolvePublicLocale(url.searchParams.get('locale'));

  const parsed = catalogSearchQuerySchema.safeParse({
    q: url.searchParams.get('q') ?? undefined,
    city: url.searchParams.get('city') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    district: url.searchParams.get('district') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID_QUERY_PARAMETERS', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const items = queryPilotCatalog(parsed.data, locale);
  return NextResponse.json({
    items,
    nextCursor: null
  });
}
