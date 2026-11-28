import { NextResponse } from 'next/server';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { slug } = await context.params;
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale'));
    const guide = await repos.content.getPublishedGuideBySlug(slug, locale);
    if (!guide) {
      return NextResponse.json(
        { error: 'NOT_FOUND', code: 'NOT_FOUND', message: 'Guide not found.' },
        { status: 404, headers: { 'X-Request-Id': requestId } }
      );
    }
    return NextResponse.json(
      { item: guide, guide, ...guide },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
