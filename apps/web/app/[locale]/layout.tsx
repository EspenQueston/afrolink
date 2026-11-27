import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { SwRegistrar } from '@/components/sw-registrar';
import '../globals.css';

export async function generateStaticParams() {
  return PUBLIC_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';

  return {
    title: `${dict.common.appName} — ${dict.common.corridorTagline}`,
    description: dict.common.corridorTagline,
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages: {
        fr: `${baseUrl}/fr`,
        en: `${baseUrl}/en`
      }
    }
  };
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const otherLocale = locale === 'fr' ? 'en' : 'fr';

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <SwRegistrar />
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3.5">
              <div className="flex items-center gap-5">
                <Link
                  href={`/${locale}`}
                  className="flex items-center gap-2 text-lg font-black tracking-tight text-emerald-950 sm:text-xl"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-900 text-xs font-black text-amber-300">
                    AL
                  </span>
                  <span>{dict.common.appName}</span>
                </Link>
                <nav
                  aria-label="Navigation principale"
                  className="hidden items-center gap-4 text-sm font-semibold text-slate-700 md:flex"
                >
                  <Link href={`/${locale}`} className="hover:text-emerald-800">
                    {dict.nav.explore}
                  </Link>
                  <Link href={`/${locale}/guides`} className="hover:text-emerald-800">
                    {dict.nav.guides}
                  </Link>
                  <Link href={`/${locale}/saved`} className="hover:text-emerald-800">
                    {dict.nav.saved}
                  </Link>
                  <Link href={`/${locale}/request`} className="hover:text-emerald-800">
                    {dict.nav.requests}
                  </Link>
                  <Link href={`/${locale}/partner`} className="hover:text-emerald-800">
                    {dict.nav.partnerPortal}
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <Link
                  href={`/${otherLocale}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700 hover:bg-slate-100 sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  {otherLocale.toUpperCase()}
                </Link>
                <Link
                  href={`/${locale}/account`}
                  className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 sm:inline-flex"
                >
                  {dict.nav.account}
                </Link>
                <Link
                  href={`/${locale}/request`}
                  className="rounded-lg bg-emerald-900 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-800 sm:px-4 sm:py-2 sm:text-xs"
                >
                  {locale === 'en' ? 'Get quote' : 'Devis'}
                </Link>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-20 sm:px-4 sm:py-7 md:pb-8">
            {children}
          </main>

          <footer className="mb-14 border-t border-slate-200 bg-white py-5 text-[11px] text-slate-500 md:mb-0 md:text-xs">
            <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-4 sm:flex-row">
              <p>{dict.common.corridorTagline}</p>
              <div className="flex flex-wrap gap-3 sm:gap-4">
                <Link href={`/${locale}/legal/mentions`} className="hover:text-slate-800">
                  {dict.legal.mentionsTitle}
                </Link>
                <Link href={`/${locale}/legal/privacy`} className="hover:text-slate-800">
                  {dict.legal.privacyTitle}
                </Link>
                <Link href={`/${locale}/legal/terms`} className="hover:text-slate-800">
                  {dict.legal.termsTitle}
                </Link>
                <Link href={`/${locale}/consent`} className="hover:text-slate-800">
                  {dict.legal.consentTitle}
                </Link>
              </div>
            </div>
          </footer>

          <MobileBottomNav locale={locale} />
        </div>
      </body>
    </html>
  );
}
