import { NextResponse } from 'next/server';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim();
    const locale = resolvePublicLocale(url.searchParams.get('locale'));
    const rawLimit = url.searchParams.get('limit');
    const rawCity = url.searchParams.get('city');

    if (q.length > 120) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', code: 'VALIDATION_ERROR', message: 'Query too long.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    if (rawCity && rawCity !== 'guangzhou' && rawCity !== 'foshan') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', code: 'VALIDATION_ERROR', message: 'Invalid city filter.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    let limit = 8;
    if (rawLimit !== null && rawLimit !== '') {
      const parsedLimit = Number(rawLimit);
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 20) {
        return NextResponse.json(
          {
            error: 'VALIDATION_ERROR',
            code: 'VALIDATION_ERROR',
            message: 'limit must be an integer between 1 and 20.'
          },
          { status: 400, headers: { 'X-Request-Id': requestId } }
        );
      }
      limit = parsedLimit;
    }

    const result = await repos.catalog.autocomplete(q, locale, limit);
    return NextResponse.json(result, { status: 200, headers: { 'X-Request-Id': requestId } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
