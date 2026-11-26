import React from 'react';
import { designTokens } from '@afrolink/config';
import { formatLocalizedDate, getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary, TrustLevel } from '@afrolink/schemas';

export function TrustBadge({
  trustLevel,
  locale = 'fr'
}: {
  trustLevel: TrustLevel;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  const palette = designTokens.colors.trust[trustLevel];
  return (
    <span
      style={{
        backgroundColor: palette.bg,
        color: palette.fg,
        borderColor: palette.border
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {dict.trust[trustLevel]}
    </span>
  );
}

export function SponsoredBadge({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border } = designTokens.colors.sponsored;
  return (
    <span
      style={{ backgroundColor: bg, color: fg, borderColor: border }}
      className="inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider"
    >
      {dict.common.sponsoredLabel}
    </span>
  );
}

export function DriverAddressCard({
  addressZh,
  addressTranslated,
  nearestMetroOrLandmark,
  locale = 'fr'
}: {
  addressZh: string;
  addressTranslated: string;
  nearestMetroOrLandmark?: string | null;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  return (
    <section
      aria-label={dict.common.showToDriver}
      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {dict.common.showToDriver}
      </p>
      <p lang="zh-CN" className="mt-1 text-xl font-bold tracking-wide text-slate-900">
        {addressZh}
      </p>
      <p className="mt-1.5 text-sm text-slate-700">{addressTranslated}</p>
      {nearestMetroOrLandmark ? (
        <p className="mt-1 text-xs font-medium text-emerald-800">{nearestMetroOrLandmark}</p>
      ) : null}
    </section>
  );
}

export function ListingSummaryCard({
  listing,
  locale = 'fr',
  href
}: {
  listing: ListingPublicSummary;
  locale?: SupportedLocale;
  href: string;
}) {
  const dict = getDictionary(locale);
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-700">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
          {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">
          <a
            href={href}
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {listing.title}
          </a>
        </h3>

        <p className="mt-1 text-xs font-medium text-slate-500">
          {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {listing.districtName}
        </p>

        <p className="mt-2 line-clamp-3 text-sm text-slate-700">{listing.summary}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {listing.servicesTags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>Langues : {listing.spokenLanguages.join(', ').toUpperCase()}</span>
        {listing.lastCheckedAt ? (
          <span>
            {dict.common.lastCheckedPrefix}{' '}
            {formatLocalizedDate(listing.lastCheckedAt, locale)}
          </span>
        ) : null}
      </div>
    </article>
  );
}
