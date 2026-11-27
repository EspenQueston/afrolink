import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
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

  if (!actor || actor.isBlocked) {
    redirect(`/${locale}/auth/sign-in`);
  }

  let favorites;
  let trips;
  try {
    const repos = createRepositories({ mode: resolveExecutionMode(), actor });
    favorites = repos.account.listFavorites(undefined, locale);
    trips = repos.account.listTrips();
  } catch {
    redirect(`/${locale}/auth/sign-in`);
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{dict.nav.saved}</h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Organisez vos lieux favoris par liste thématique et composez un parcours « Sourcing Trip »
          exportable hors connexion.
        </p>
      </div>

      <SavedTripsInteractive
        locale={locale}
        initialFavorites={favorites}
        initialTrips={trips}
      />
    </section>
  );
}
