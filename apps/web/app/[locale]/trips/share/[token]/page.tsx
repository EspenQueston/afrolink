import React from 'react';
import { notFound } from 'next/navigation';
import { createDataAccess, isDomainError, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { DriverAddressCard } from '@afrolink/ui-web';

export default async function SharedSourcingTripPage({
  params
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale: rawLocale, token } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });

  let trip;
  try {
    trip = await repos.account.getSharedTripByToken(token, locale);
  } catch (err) {
    if (isDomainError(err) && err.httpStatus === 404) {
      notFound();
    }
    throw err;
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
          {locale === 'en' ? 'Read-only shared Sourcing Trip' : 'Parcours partagé en lecture seule'}
        </span>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900">{trip.title}</h1>
        {trip.startDate ? (
          <p className="mt-1 text-xs text-slate-500">
            {trip.startDate}
            {trip.endDate ? ` → ${trip.endDate}` : ''}
          </p>
        ) : null}
      </div>

      <ol className="space-y-4">
        {trip.items.map((stage, idx) => (
          <li
            key={stage.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-bold uppercase text-emerald-800">
              {locale === 'en' ? `Stop ${idx + 1}` : `Étape ${idx + 1}`}
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              {stage.title ?? stage.listingId}
            </h2>
            {stage.addressZh ? (
              <div className="mt-3">
                <DriverAddressCard
                  addressZh={stage.addressZh}
                  addressTranslated={stage.addressTranslated ?? stage.addressZh}
                  locale={locale}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
