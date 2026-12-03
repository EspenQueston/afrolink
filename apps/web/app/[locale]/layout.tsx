import React from 'react';
import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import type { ShellViewer } from '@/components/site-header';
import { SiteShell } from '@/components/site-shell';
import { SwRegistrar } from '@/components/sw-registrar';
import { isLocaleHomePath, PATH_HEADER } from '@/lib/device';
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
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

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

async function resolveShellViewer(): Promise<ShellViewer | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;
    const verified = await verifySignedSessionCookie(rawToken);
    if (!verified || verified.isBlocked || verified.recoveryOnly) return null;
    const hydrated = await hydrateActor(verified);
    if (!hydrated || hydrated.isBlocked || hydrated.recoveryOnly) return null;

    const email = hydrated.email ?? '';
    let displayName = email.split('@')[0] || 'AfroLink';
    try {
      const repos = createDataAccess({ mode: resolveExecutionMode(), actor: hydrated });
      const profile = await repos.account.getProfile();
      if (profile.displayName?.trim()) {
        displayName = profile.displayName.trim();
      }
    } catch {
      // Keep email fallback if profile table lookup is unavailable in this mode.
    }

    return {
      userId: hydrated.userId,
      email,
      displayName,
      isStaff: hydrated.staffRoles.length > 0
    };
  } catch {
    return null;
  }
}

/**
 * Unified responsive web layout: phone, tablet, and desktop render the exact same
 * AfroLink SiteShell with server-verified authentication controls and full navigation.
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
  const [headerStore, viewer] = await Promise.all([headers(), resolveShellViewer()]);
  const adminUrl = (process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3101').replace(/\/+$/, '');

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-white antialiased text-[#0B1F17]" data-view="unified">
        <SwRegistrar />
        <SiteShell
          locale={locale}
          viewer={viewer}
          adminUrl={adminUrl}
          fullBleed={isLocaleHomePath(headerStore.get(PATH_HEADER))}
        >
          {children}
        </SiteShell>
      </body>
    </html>
  );
}
