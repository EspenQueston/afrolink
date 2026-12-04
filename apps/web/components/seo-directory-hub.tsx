import React from 'react';
import Link from 'next/link';
import { getDictionary, type PublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary, PilotCityCode } from '@afrolink/schemas';
import { categoryToIcon, Icon, ListingSummaryCard } from '@afrolink/ui-web';
import { LiveDistanceBadge } from '@/components/live-distance-badge';
import { appHomePath } from '@/lib/app-links';
import { buildDirectoryJsonLd, SEO_CATEGORY_KEYS, SEO_CITY_CONFIGS } from '@/lib/seo-directory';

interface SeoGuideSummary {
  id: string;
  slug: string;
  cityCode?: string | null;
  title: string;
  excerpt: string;
}

interface SeoDirectoryHubProps {
  locale: PublicLocale;
  baseUrl: string;
  canonicalPath: string;
  eyebrow: string;
  title: string;
  description: string;
  breadcrumbName: string;
  listings: ListingPublicSummary[];
  guides: SeoGuideSummary[];
  activeCity?: PilotCityCode;
  activeCategory?: InitialCategoryKey;
  highlights?: string[];
  appFilterQuery: string;
}

export function SeoDirectoryHub({
  locale,
  baseUrl,
  canonicalPath,
  eyebrow,
  title,
  description,
  breadcrumbName,
  listings,
  guides,
  activeCity,
  activeCategory,
  highlights = [],
  appFilterQuery
}: SeoDirectoryHubProps) {
  const dict = getDictionary(locale);
  const pageUrl = `${baseUrl}${canonicalPath}`;
  const verifiedCount = listings.filter(
    (item) =>
      item.trustLevel === 'identity_checked' ||
      item.trustLevel === 'location_checked' ||
      item.trustLevel === 'performance_observed'
  ).length;
  const jsonLd = buildDirectoryJsonLd({
    baseUrl,
    locale,
    pageUrl,
    pageName: title,
    pageDescription: description,
    breadcrumbName,
    listings
  });

  const isEn = locale === 'en';
  const siblingCity = activeCity ? SEO_CITY_CONFIGS[SEO_CITY_CONFIGS[activeCity].siblingCity] : null;

  return (
    <div className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Link href={`/${locale}`} className="font-semibold hover:text-[#064E3B] dark:hover:text-emerald-300">
          AfroLink
        </Link>
        <span>/</span>
        {activeCategory ? (
          <>
            <Link href={appHomePath(locale)} className="hover:text-[#064E3B] dark:hover:text-emerald-300">
              {isEn ? 'Directory' : 'Annuaire'}
            </Link>
            <span>/</span>
          </>
        ) : null}
        <span className="font-semibold text-[#0B1F17] dark:text-emerald-100">{breadcrumbName}</span>
      </nav>

      {/* Hero Header Card (Style A 3px emerald top accent) */}
      <section className="rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#047857] dark:text-emerald-300">{eyebrow}</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-3xl">
          {title}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          {description}
        </p>

        {/* Stats + Corridor Highlights */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#064E3B] dark:bg-emerald-950/60 dark:text-emerald-200">
            <Icon name="check" className="h-3.5 w-3.5" />
            {listings.length} {isEn ? 'published listings' : 'fiches publiées'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E7DC] bg-[#F7F2E3] px-3 py-1 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#132C22] dark:text-amber-200">
            {verifiedCount} {isEn ? 'verified KYB / field' : 'vérifiées KYB / terrain'}
          </span>
          {highlights.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-[#223D32] dark:bg-[#091812] dark:text-slate-300"
            >
              {chip}
            </span>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={`${appHomePath(locale)}${appFilterQuery}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#047857]"
          >
            <Icon name="sliders" className="h-4 w-4" />
            {isEn ? 'Open directory & filters' : 'Ouvrir l’annuaire & filtres'}
          </Link>
          <Link
            href={`/${locale}/request`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5D1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#294A3D] dark:bg-[#091812] dark:text-slate-100 dark:hover:border-emerald-400"
          >
            <Icon name="plus" className="h-4 w-4" />
            {isEn ? 'Submit a B2B request' : 'Déposer un besoin B2B'}
          </Link>
          {siblingCity ? (
            <Link
              href={`/${locale}/${siblingCity.cityCode}`}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-[#047857] hover:underline dark:text-emerald-300"
            >
              {isEn ? `Explore ${siblingCity.name} →` : `Voir ${siblingCity.name} →`}
            </Link>
          ) : (
            <div className="flex items-center gap-3 text-sm font-semibold text-[#047857] dark:text-emerald-300">
              <Link href={`/${locale}/guangzhou`} className="hover:underline">
                Guangzhou
              </Link>
              <span className="text-slate-400">·</span>
              <Link href={`/${locale}/foshan`} className="hover:underline">
                Foshan
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Cross-Category Navigation Pills */}
      <section aria-label={isEn ? 'Categories' : 'Catégories'} className="flex flex-wrap gap-2">
        {SEO_CATEGORY_KEYS.map((key) => {
          const isActive = activeCategory === key;
          return (
            <Link
              key={key}
              href={`/${locale}/categories/${key}`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-slate-200 dark:hover:border-emerald-400'
              }`}
            >
              <Icon name={categoryToIcon(key)} className="h-3.5 w-3.5" />
              {dict.categories[key]}
            </Link>
          );
        })}
      </section>

      {/* Listings Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#0B1F17] dark:text-white">
            {isEn ? 'Verified directory results' : 'Adresses référencées'}
          </h2>
          <Link
            href={`${appHomePath(locale)}${appFilterQuery}`}
            className="text-xs font-bold text-[#047857] hover:underline dark:text-emerald-300"
          >
            {isEn ? 'Filter by open now / proximity →' : 'Filtrer par ouvert / proximité →'}
          </Link>
        </div>

        {listings.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-6 text-center dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-sm font-semibold text-[#0B1F17] dark:text-white">
              {isEn
                ? 'New verified partners are currently being onboarded for this selection.'
                : 'De nouveaux partenaires vérifiés sont en cours d’intégration sur cette sélection.'}
            </p>
            <Link
              href={`/${locale}/request`}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
            >
              {isEn ? 'Request curated partner matches' : 'Demander une mise en relation ciblée'}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            {listings.map((item) => (
              <div key={item.id} className="relative">
                <ListingSummaryCard
                  listing={item}
                  locale={locale}
                  href={`/${locale}/places/${item.slug}`}
                />
                <div className="pointer-events-none absolute right-2 top-2 z-10">
                  <LiveDistanceBadge coords={item.coordinatesWgs84} locale={locale} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Field Guides */}
      {guides.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#0B1F17] dark:text-white">
              {isEn ? 'Practical field guides' : 'Guides pratiques terrain'}
            </h2>
            <Link
              href={`/${locale}/guides`}
              className="text-xs font-bold text-[#047857] hover:underline dark:text-emerald-300"
            >
              {isEn ? 'All guides →' : 'Tous les guides →'}
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {guides.slice(0, 4).map((guide) => (
              <Link
                key={guide.id}
                href={`/${locale}/guides/${guide.slug}`}
                className="rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 transition hover:shadow-md dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119]"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                  {guide.cityCode ? (guide.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan') : 'Guangzhou · Foshan'}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#0B1F17] dark:text-white">{guide.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {guide.excerpt}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Partner Conversion Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#064E3B] p-5 text-white sm:p-6">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
            {isEn ? 'PARTNER NETWORK' : 'RÉSEAU PARTENAIRES'}
          </p>
          <h2 className="mt-1 text-lg font-extrabold">
            {isEn
              ? 'Operate in Guangzhou or Foshan? Get KYB-verified on AfroLink.'
              : 'Vous opérez à Guangzhou ou Foshan ? Rejoignez l’annuaire vérifié.'}
          </h2>
        </div>
        <Link
          href={`/${locale}/partner`}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#0B1F17] transition hover:bg-[#FBBF24]"
        >
          <Icon name="briefcase" className="h-4 w-4" />
          {isEn ? 'Become a verified partner' : 'Devenir partenaire'}
        </Link>
      </section>
    </div>
  );
}
