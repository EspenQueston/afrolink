import React from 'react';
import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { AppShell } from '@/components/app-shell';
import { SiteShell } from '@/components/site-shell';
import { SwRegistrar } from '@/components/sw-registrar';
import {
  isLocaleHomePath,
  parseViewMode,
  PATH_HEADER,
  resolveViewMode,
  VIEW_COOKIE,
  VIEW_HEADER
} from '@/lib/device';
import '../globals.css';

export async function generateStaticParams() {
  return PUBLIC_LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#064E3B',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover'
};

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
    appleWebApp: { capable: true, title: dict.common.appName, statusBarStyle: 'black-translucent' },
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages: {
        fr: `${baseUrl}/fr`,
        en: `${baseUrl}/en`
      }
    }
  };
}

/**
 * Mobile-first: phones get the app experience (AppShell), desktops and tablets the
 * information website (SiteShell). middleware.ts resolves the choice per request
 * (user agent, ?view= override, afl_view cookie) and forwards it in x-afl-view.
 */
export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const view =
    parseViewMode(headerStore.get(VIEW_HEADER)) ??
    resolveViewMode({
      userAgent: headerStore.get('user-agent'),
      cookieValue: cookieStore.get(VIEW_COOKIE)?.value
    });

  return (
    <html lang={locale}>
      <body
        className={`min-h-screen antialiased text-[#0F172A] ${view === 'app' ? 'bg-[#E9ECE9]' : 'bg-white'}`}
        data-view={view}
      >
        <SwRegistrar />
        {view === 'app' ? (
          <AppShell locale={locale}>{children}</AppShell>
        ) : (
          <SiteShell locale={locale} fullBleed={isLocaleHomePath(headerStore.get(PATH_HEADER))}>
            {children}
          </SiteShell>
        )}
      </body>
    </html>
  );
}
