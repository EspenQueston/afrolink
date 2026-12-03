import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { SavedTripsInteractive } from '@/components/saved-trips-interactive';

export default async function SavedAndTripsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const actor = rawToken ? await verifySignedSessionCookie(rawToken) : null;

  if (!actor || actor.isBlocked || actor.recoveryOnly) {
    redirect(`/${locale}/auth/sign-in`);
  }

  let favorites;
  let trips;
  try {
    const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
    favorites = await repos.account.listFavorites(undefined, locale);
    trips = await repos.account.listTrips();
  } catch {
    redirect(`/${locale}/auth/sign-in`);
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
      <h1 className="text-lg font-extrabold text-[#0B1F17] sm:text-xl">{dict.nav.saved}</h1>

      <SavedTripsInteractive
        locale={locale}
        initialFavorites={favorites}
        initialTrips={trips}
      />
    </section>
  );
}
