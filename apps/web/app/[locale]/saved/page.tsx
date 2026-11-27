import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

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
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{dict.nav.saved}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Organisez vos lieux favoris par liste thématique et composez un parcours « Sourcing Trip »
          exportable hors connexion.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Favoris ({favorites.length})</h2>
        {favorites.length === 0 ? (
          <p className="text-sm text-slate-500">Aucun lieu enregistré pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {favorites.map((fav) => (
              <li
                key={fav.listingId}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"
              >
                <div>
                  <a
                    href={`/${locale}/places/${fav.slug ?? fav.listingId}`}
                    className="font-semibold text-slate-900 hover:text-emerald-700"
                  >
                    {fav.title ?? fav.slug ?? fav.listingId}
                  </a>
                  <p className="text-xs text-slate-500">{fav.collectionName}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  {fav.cityCode ?? ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">Parcours Sourcing ({trips.length})</h2>
        <ul className="space-y-2">
          {trips.map((trip) => (
            <li key={trip.id} className="rounded-xl border border-slate-200 p-3 text-sm">
              <a
                href={`/${locale}/trips/${trip.id}`}
                className="font-semibold text-slate-900 hover:text-emerald-700"
              >
                {trip.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
