import { NextResponse } from 'next/server';
import { resolvePublicLocale } from '@afrolink/i18n';
import { deleteFavoriteSchema, upsertFavoriteSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

const deleteFavoriteQuerySchema = deleteFavoriteSchema;

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const url = new URL(request.url);
    const collectionName = url.searchParams.get('collectionName') ?? undefined;
    const locale = resolvePublicLocale(url.searchParams.get('locale'));
    const items = repos.account.listFavorites(collectionName, locale);
    return NextResponse.json(
      { items, favorites: items },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const parsed = upsertFavoriteSchema.parse(body);
      const favorite = repos.account.upsertFavorite(parsed);
      return { status: 201, body: { favorite, ...favorite } };
    }
  });
}

export async function DELETE(request: Request) {
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const url = new URL(request.url);
      const fromQuery = url.searchParams.get('listingId');
      const rawObj =
        body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const parsed = deleteFavoriteQuerySchema.parse({
        listingId: fromQuery ?? rawObj.listingId
      });
      const result = repos.account.removeFavorite(parsed.listingId);
      return { status: 200, body: result };
    }
  });
}
