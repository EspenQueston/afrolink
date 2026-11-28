import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { AppDownloadButton } from '@/components/app-download-modal';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { NotificationsBell } from '@/components/notifications-bell';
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
      <body className="min-h-screen bg-[#F5F6F4] text-[#0F172A] antialiased">
        <SwRegistrar />
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 border-b border-[#E4E7E4] bg-white/95 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3">
              <div className="flex items-center gap-6">
                <Link
                  href={`/${locale}`}
                  className="flex items-center gap-2 text-base font-extrabold tracking-tight text-[#0F172A] sm:text-lg"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#064E3B] text-xs font-black text-[#F59E0B]">
                    AL
                  </span>
                  <span>{dict.common.appName}</span>
                </Link>
                <nav
                  aria-label="Navigation principale"
                  className="hidden items-center gap-5 text-sm font-medium text-slate-600 md:flex"
                >
                  <Link href={`/${locale}`} className="transition hover:text-[#064E3B]">
                    {dict.nav.explore}
                  </Link>
                  <Link href={`/${locale}/guides`} className="transition hover:text-[#064E3B]">
                    {dict.nav.guides}
                  </Link>
                  <Link href={`/${locale}/saved`} className="transition hover:text-[#064E3B]">
                    {dict.nav.saved}
                  </Link>
                  <Link href={`/${locale}/partner`} className="transition hover:text-[#064E3B]">
                    {dict.nav.partnerPortal}
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <AppDownloadButton locale={locale} />
                <Link
                  href={`/${locale}/mobile-studio`}
                  className="hidden items-center gap-1.5 rounded-lg border border-[#E4E7E4] bg-[#F5F6F4] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#064E3B] hover:text-[#064E3B] md:inline-flex"
                >
                  <Icon name="phone" className="h-3.5 w-3.5 text-[#064E3B]" />
                  <span>Studio</span>
                </Link>
                <NotificationsBell locale={locale} />
                <Link
                  href={`/${otherLocale}`}
                  className="rounded-lg border border-[#E4E7E4] bg-white px-2.5 py-1.5 text-[11px] font-bold uppercase text-slate-700 transition hover:border-[#064E3B]"
                >
                  {otherLocale.toUpperCase()}
                </Link>
                <Link
                  href={`/${locale}/account`}
                  className="hidden rounded-lg border border-[#E4E7E4] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#064E3B] sm:inline-flex"
                >
                  {dict.nav.account}
                </Link>
                <Link
                  href={`/${locale}/request`}
                  className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#047857] sm:px-3.5"
                >
                  {locale === 'en' ? 'Quote' : 'Devis'}
                </Link>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-20 sm:px-5 sm:py-6 md:pb-8">
            {children}
          </main>

          <footer className="mb-14 border-t border-[#E4E7E4] bg-white py-4 text-[11px] text-slate-500 md:mb-0">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-5">
              <span className="font-semibold text-[#0F172A]">AfroLink · Guangzhou & Foshan</span>
              <div className="flex flex-wrap gap-4">
                <Link href={`/${locale}/legal/mentions`} className="hover:text-[#064E3B]">
                  {dict.legal.mentionsTitle}
                </Link>
                <Link href={`/${locale}/legal/privacy`} className="hover:text-[#064E3B]">
                  {dict.legal.privacyTitle}
                </Link>
                <Link href={`/${locale}/legal/terms`} className="hover:text-[#064E3B]">
                  {dict.legal.termsTitle}
                </Link>
                <Link href={`/${locale}/consent`} className="hover:text-[#064E3B]">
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
