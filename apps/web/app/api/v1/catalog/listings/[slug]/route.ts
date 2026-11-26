import { NextResponse } from 'next/server';
import { getPilotListingBySlug } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const locale = resolvePublicLocale(url.searchParams.get('locale'));

  const item = getPilotListingBySlug(slug, locale);
  if (!item) {
    return NextResponse.json({ error: 'LISTING_NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({ item });
}
