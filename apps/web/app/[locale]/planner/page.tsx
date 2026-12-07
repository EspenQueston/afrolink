import React from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { ItineraryPlanner } from '@/components/itinerary-planner';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  return {
    title:
      locale === 'en'
        ? 'Smart Itinerary Planner (1–7 days) | AfroLink'
        : 'Itinéraire intelligent (1–7 jours) | AfroLink'
  };
}

export default async function PlannerPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ route?: string }>;
}) {
  const [{ locale: rawLocale }, { route }] = await Promise.all([params, searchParams]);
  const locale = resolvePublicLocale(rawLocale);
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const actor = rawToken ? await verifySignedSessionCookie(rawToken) : null;

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
  const allListings: Awaited<ReturnType<typeof repos.catalog.searchListings>>['items'] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const res = await repos.catalog.searchListings({ limit: 100, cursor }, locale);
    allListings.push(...res.items);
    if (!res.nextCursor || res.items.length === 0) break;
    cursor = res.nextCursor;
  }

  return (
    <ItineraryPlanner
      locale={locale}
      listings={allListings}
      isAuthenticated={Boolean(actor && !actor.isBlocked)}
      initialRouteId={route ?? null}
    />
  );
}
