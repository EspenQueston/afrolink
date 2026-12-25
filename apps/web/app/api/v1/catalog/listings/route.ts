import { NextResponse } from 'next/server';
import { getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { catalogSearchQuerySchema } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale'));

    const rawLanguages = url.searchParams.getAll('languages');
    const rawTrustLevels = url.searchParams.getAll('trustLevels');

    const parsed = catalogSearchQuerySchema.safeParse({
      q: url.searchParams.get('q') ?? undefined,
      city: url.searchParams.get('city') ?? undefined,
      category: url.searchParams.get('category') ?? undefined,
      district: url.searchParams.get('district') ?? undefined,
      languages:
        rawLanguages.length > 1
          ? rawLanguages
          : rawLanguages.length === 1
            ? rawLanguages[0]
            : undefined,
      trustLevels:
        rawTrustLevels.length > 1
          ? rawTrustLevels
          : rawTrustLevels.length === 1
            ? rawTrustLevels[0]
            : undefined,
      openNow: url.searchParams.get('openNow') ?? undefined,
      maxPriceBand: url.searchParams.get('maxPriceBand') ?? undefined,
      minRating: url.searchParams.get('minRating') ?? undefined,
      lat: url.searchParams.get('lat') ?? undefined,
      lng: url.searchParams.get('lng') ?? undefined,
      radiusMeters: url.searchParams.get('radiusMeters') ?? undefined,
      sortBy: url.searchParams.get('sortBy') ?? undefined,
      cursor: url.searchParams.get('cursor') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          code: 'VALIDATION_ERROR',
          issues: parsed.error.flatten()
        },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const unclaimedOnly =
      url.searchParams.get('unclaimedOnly') === '1' ||
      url.searchParams.get('unclaimedOnly') === 'true';

    const result = await repos.catalog.searchListings(parsed.data, locale);
    if (unclaimedOnly) {
      syncMemoryStoreFromDisk();
      const store = getMemoryStore();
      const filtered = result.items.filter((item) => {
        const stored = store.listings.get(item.id);
        if (!stored) return false;
        // Already claimed listings and public wholesale markets cannot be claimed
        return !stored.organizationId && stored.categoryKey !== 'markets';
      });
      return NextResponse.json(
        { ...result, items: filtered, total: filtered.length },
        { status: 200, headers: { 'X-Request-Id': requestId } }
      );
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { 'X-Request-Id': requestId }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
