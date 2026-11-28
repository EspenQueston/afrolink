import { NextResponse } from 'next/server';
import { resolvePublicLocale } from '@afrolink/i18n';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const { token } = await context.params;
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale'));
    const trip = await repos.account.getSharedTripByToken(token, locale);
    return NextResponse.json(
      { trip, ...trip },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
