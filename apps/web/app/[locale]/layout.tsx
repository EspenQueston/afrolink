import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';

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
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-6">
            <Link
              href={`/${locale}`}
              className="text-xl font-extrabold tracking-tight text-emerald-900"
            >
              {dict.common.appName}
            </Link>
            <nav aria-label="Navigation principale" className="hidden items-center gap-5 text-sm font-medium text-slate-700 md:flex">
              <Link href={`/${locale}`} className="hover:text-emerald-800">
                {dict.nav.explore}
              </Link>
              <Link href={`/${locale}?city=guangzhou`} className="hover:text-emerald-800">
                Guangzhou
              </Link>
              <Link href={`/${locale}?city=foshan`} className="hover:text-emerald-800">
                Foshan
              </Link>
              <Link href={`/${locale}/request`} className="hover:text-emerald-800">
                {dict.nav.requests}
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={`/${otherLocale}`}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold uppercase text-slate-700 hover:bg-slate-100"
            >
              {otherLocale.toUpperCase()}
            </Link>
            <Link
              href={`/${locale}/request`}
              className="rounded-lg bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              {dict.requests.ctaTitle}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-4 sm:flex-row">
          <p>{dict.common.corridorTagline}</p>
          <p>
            Aucun encaissement transactionnel · Consentement explicite PIPL · Max 2 partenaires par demande
          </p>
        </div>
      </footer>
    </div>
  );
}
