import React from 'react';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { TripDetailInteractive } from '@/components/trip-detail-interactive';

export default async function TripOwnerDetailPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = resolvePublicLocale(rawLocale);

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const allListings: Awaited<ReturnType<typeof repos.catalog.searchListings>>['items'] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const res = await repos.catalog.searchListings({ limit: 100, cursor }, locale);
    allListings.push(...res.items);
    if (!res.nextCursor || res.items.length === 0) break;
    cursor = res.nextCursor;
  }

  return (
    <section className="mx-auto w-full max-w-4xl min-w-0 space-y-4 overflow-x-hidden">
      <TripDetailInteractive locale={locale} tripId={id} listings={allListings} />
    </section>
  );
}
