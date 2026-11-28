import { NextResponse } from 'next/server';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale'));
    const bundle = await repos.account.getOfflineTripBundle(id, locale);
    return NextResponse.json(bundle, {
      status: 200,
      headers: {
        'X-Request-Id': requestId,
        'Cache-Control': 'private, max-age=300'
      }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
