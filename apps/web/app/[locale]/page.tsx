import React from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { getListingMedia } from '@afrolink/config/media';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, getMarketingDictionary, resolvePublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, TrustLevel } from '@afrolink/schemas';
import { categoryToIcon, Icon, ListingSummaryCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { appHomePath, downloadPath, webBaseUrl } from '@/lib/app-links';

const CATEGORY_KEYS: InitialCategoryKey[] = [
  'markets',
  'freight',
  'sourcing',
  'interpreters',
  'hotels',
  'offices',
  'restaurants',
  'business_services'
];

/**
 * Information website home (desktop and tablet). Phones are sent to the app view by
 * middleware.ts. Goal of the page: explain AfroLink and get the visitor to install the app.
 */
export default async function InformationHomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const featured = (await repos.catalog.searchListings({ limit: 6, sortBy: 'recently_checked' }, locale)).items;

  const installUrl = `${webBaseUrl()}${downloadPath(locale)}`;
  const qrSvg = await QRCode.toString(installUrl, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#064E3B', light: '#FFFFFF' }
  });

  const DownloadCta = ({ dark = false }: { dark?: boolean }) => (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href={downloadPath(locale)}
        className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition ${
          dark ? 'bg-[#F59E0B] text-[#0B1F17] hover:bg-[#FBBF24]' : 'bg-[#064E3B] text-white hover:bg-[#047857]'
        }`}
      >
        <Icon name="download" className="h-4 w-4" />
        {m.hero.primaryCta}
      </Link>
      <Link
        href={appHomePath(locale)}
        className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
          dark
            ? 'border-white/30 text-white hover:border-white'
            : 'border-[#CBD5D1] text-[#0B1F17] hover:border-[#064E3B] hover:text-[#064E3B]'
        }`}
      >
        {m.nav.openWebApp}
      </Link>
    </div>
  );

  const QrCard = ({ dark = false }: { dark?: boolean }) => (
    <div
      className={`flex items-center gap-4 rounded-2xl p-4 ${
        dark ? 'bg-white/10 text-white' : 'border border-[#E2E7DC] bg-white text-[#0B1F17]'
      }`}
    >
      <div
        className="afl-keep-light h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white p-1"
        role="img"
        aria-label={m.hero.scanToInstall}
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
      <p className={`text-sm font-medium leading-snug ${dark ? 'text-emerald-50' : 'text-slate-600'}`}>
        {m.hero.scanToInstall}
      </p>
    </div>
  );

  return (
    <>
      {/* Hero */}
      <section className="overflow-hidden bg-gradient-to-b from-[#ECFDF5] to-[#F3F5EE]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#047857]">{m.hero.eyebrow}</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-[#0B1F17] sm:text-5xl">
              {m.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">{m.hero.subtitle}</p>
            <ul className="mt-6 space-y-2">
              {m.hero.points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm font-medium text-slate-700">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <DownloadCta />
            </div>
            <div className="mt-6 max-w-sm">
              <QrCard />
            </div>
          </div>

          {/* Phone preview built from the live catalogue */}
          <div className="relative mx-auto w-full max-w-[320px]">
            <div className="rounded-[2.5rem] border-[10px] border-[#0B1F17] bg-[#F3F5EE] shadow-2xl">
              <div className="rounded-t-[1.8rem] bg-[#064E3B] px-4 pb-3 pt-5 text-white">
                <p className="text-sm font-extrabold">
                  {dict.common.appName} <span className="font-semibold text-emerald-200">· GZ ↔ FS</span>
                </p>
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-400">
                  <Icon name="search" className="h-3.5 w-3.5" />
                  Canaan, Baiyun, Lecong…
                </div>
              </div>
              <div className="space-y-2.5 p-3">
                {featured.slice(0, 3).map((item) => {
                  const media = getListingMedia(item.categoryKey);
                  return (
                    <div key={item.id} className="overflow-hidden rounded-xl border border-[#E2E7DC] bg-white">
                      <div
                        className="h-16 bg-cover bg-center"
                        style={{ backgroundImage: `url(${media.imageUrl})`, backgroundColor: '#0B1F17' }}
                        role="img"
                        aria-label={locale === 'en' ? media.altEn : media.altFr}
                      />
                      <div className="space-y-1 p-2">
                        <div className="flex flex-wrap gap-1">
                          <TrustBadge trustLevel={item.trustLevel} locale={locale} compact />
                          {item.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
                        </div>
                        <p className="line-clamp-1 text-xs font-bold text-[#0B1F17]">{item.title}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-b-[1.8rem] border-t border-[#E2E7DC] bg-white px-2 py-2 text-[#5F6E66]">
                {(['compass', 'book', 'plus', 'heart', 'user'] as const).map((name) => (
                  <span key={name} className="flex justify-center">
                    <Icon name={name} className={`h-4 w-4 ${name === 'compass' ? 'text-[#064E3B]' : ''}`} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why */}
      <section id="why" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight">{m.problem.title}</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {m.problem.items.map((item, i) => (
              <div key={item.title} className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#064E3B] text-white">
                  <Icon name={(['clock', 'check', 'phone'] as const)[i] ?? 'check'} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="bg-[#F3F5EE]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight">{m.howItWorks.title}</h2>
          <p className="mt-2 text-slate-600">{m.howItWorks.subtitle}</p>
          <ol className="mt-8 grid gap-5 md:grid-cols-4">
            {m.howItWorks.steps.map((step, i) => (
              <li key={step.title} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-[#E2E7DC]">
                <span className="text-sm font-black text-[#F59E0B]">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">{m.services.title}</h2>
              <p className="mt-2 text-slate-600">{m.services.subtitle}</p>
            </div>
            <Link href={appHomePath(locale)} className="text-sm font-bold text-[#047857] hover:underline">
              {m.services.exploreCta} →
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {CATEGORY_KEYS.map((key) => {
              const media = getListingMedia(key);
              return (
                <Link
                  key={key}
                  href={`${appHomePath(locale)}?category=${key}`}
                  className="group overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white transition hover:shadow-md"
                >
                  <div
                    className="h-28 bg-cover bg-center transition group-hover:scale-[1.02]"
                    style={{ backgroundImage: `url(${media.imageUrl})`, backgroundColor: '#0B1F17' }}
                    role="img"
                    aria-label={locale === 'en' ? media.altEn : media.altFr}
                  />
                  <div className="flex items-center gap-2 p-3">
                    <Icon name={categoryToIcon(key)} className="h-4 w-4 shrink-0 text-[#047857]" />
                    <span className="text-sm font-semibold leading-tight">{dict.categories[key]}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured listings (live catalogue) */}
      <section id="featured" className="bg-[#F3F5EE]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">{m.featured.title}</h2>
              <p className="mt-2 text-slate-600">{m.featured.subtitle}</p>
            </div>
            <Link href={appHomePath(locale)} className="text-sm font-bold text-[#047857] hover:underline">
              {m.featured.seeAll} →
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <ListingSummaryCard key={item.id} listing={item} locale={locale} href={`/${locale}/places/${item.slug}`} />
            ))}
          </div>
        </div>
      </section>

      {/* Trust model */}
      <section id="trust" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight">{m.trust.title}</h2>
          <p className="mt-2 text-slate-600">{m.trust.subtitle}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {m.trust.levels.map((level) => (
              <div key={level.key} className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-5">
                <TrustBadge trustLevel={level.key as TrustLevel} locale={locale} compact />
                <h3 className="mt-3 text-sm font-bold">{level.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{level.text}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-slate-600">
            <SponsoredBadge locale={locale} />
            {m.trust.sponsoredNote}
          </p>
        </div>
      </section>

      {/* Partners */}
      <section id="partners" className="bg-[#064E3B] text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">{m.partners.title}</h2>
            <p className="mt-3 text-emerald-100">{m.partners.subtitle}</p>
            <Link
              href={`/${locale}/partner`}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-sm font-bold text-[#0B1F17] hover:bg-[#FBBF24]"
            >
              <Icon name="briefcase" className="h-4 w-4" />
              {m.partners.cta}
            </Link>
          </div>
          <ul className="space-y-3">
            {m.partners.items.map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-xl bg-white/10 p-4 text-sm leading-relaxed">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* About */}
      <section id="about" className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">{m.about.title}</h2>
            {m.about.paragraphs.map((p) => (
              <p key={p.slice(0, 24)} className="mt-4 leading-relaxed text-slate-600">
                {p}
              </p>
            ))}
          </div>
          <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">{m.about.notTitle}</h3>
            <ul className="mt-4 space-y-2">
              {m.about.notItems.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                  <Icon name="x" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-[#F3F5EE]">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight">{m.faq.title}</h2>
          <div className="mt-8 divide-y divide-[#E2E7DC] rounded-2xl border border-[#E2E7DC] bg-white">
            {m.faq.items.map((item) => (
              <details key={item.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {item.q}
                  <Icon name="plus" className="h-4 w-4 shrink-0 text-[#047857] transition group-open:rotate-45" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section id="download" className="bg-[#0B1F17] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 sm:px-6 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">{m.finalCta.title}</h2>
            <p className="mt-3 text-slate-300">{m.finalCta.subtitle}</p>
            <div className="mt-6">
              <DownloadCta dark />
            </div>
          </div>
          <QrCard dark />
        </div>
      </section>
    </>
  );
}
