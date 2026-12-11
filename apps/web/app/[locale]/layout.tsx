import React from 'react';
import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { parseThemePreference, THEME_COOKIE_NAME, THEME_INIT_SCRIPT } from '@afrolink/config';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { LiquidMetalEnhancer } from '@/components/liquid-metal-enhancer';
import { CardDealEnhancer } from '@/components/card-deal';
import { LocationPromptModal } from '@/components/location-prompt-modal';
import type { ShellViewer } from '@/components/site-header';
import { SiteShell } from '@/components/site-shell';
import { SwRegistrar } from '@/components/sw-registrar';
import { ThemeProvider } from '@/components/theme-provider';
import { UserLocationProvider } from '@/components/user-location-provider';
import { isLocaleHomePath, PATH_HEADER } from '@/lib/device';
import '../globals.css';

export async function generateStaticParams() {
  return PUBLIC_LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#064E3B' },
    { media: '(prefers-color-scheme: dark)', color: '#07140F' }
  ],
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

async function resolveShellViewer(cookieStore: Awaited<ReturnType<typeof cookies>>): Promise<ShellViewer | null> {
  try {
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;
    const verified = await verifySignedSessionCookie(rawToken);
    if (!verified || verified.isBlocked || verified.recoveryOnly) return null;
    const hydrated = await hydrateActor(verified);
    if (!hydrated || hydrated.isBlocked || hydrated.recoveryOnly) return null;

    const email = hydrated.email ?? '';
    let displayName = email.split('@')[0] || 'AfroLink';
    let avatarUrl: string | null = null;
    try {
      const repos = createDataAccess({ mode: resolveExecutionMode(), actor: hydrated });
      const profile = await repos.account.getProfile();
      if (profile.displayName?.trim()) {
        displayName = profile.displayName.trim();
      }
      avatarUrl = profile.avatarUrl ?? null;
    } catch {
      // Keep email fallback if profile table lookup is unavailable in this mode.
    }

    return {
      userId: hydrated.userId,
      email,
      displayName,
      avatarUrl,
      isStaff: hydrated.staffRoles.length > 0
    };
  } catch {
    return null;
  }
}

/**
 * Unified responsive web layout: phone, tablet, and desktop render the exact same
 * AfroLink SiteShell with server-verified authentication controls and Dark / Light / System mode.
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
  const viewer = await resolveShellViewer(cookieStore);
  const themePref = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const nonce = headerStore.get('x-nonce') ?? undefined;
  const adminUrl = (process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3101').replace(/\/+$/, '');

  return (
    <html
      lang={locale}
      className={themePref === 'dark' ? 'dark' : undefined}
      data-theme={themePref === 'dark' ? 'dark' : themePref === 'light' ? 'light' : undefined}
      data-theme-pref={themePref}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body
        className="min-h-screen bg-white text-[#0B1F17] antialiased dark:bg-[#07140F] dark:text-[#F3F6F1]"
        data-view="unified"
      >
        <ThemeProvider initialPreference={themePref}>
          <UserLocationProvider>
            <LiquidMetalEnhancer />
            <CardDealEnhancer />
            <LocationPromptModal locale={locale} />
            <SwRegistrar />
            <SiteShell
              locale={locale}
              viewer={viewer}
              adminUrl={adminUrl}
              isAuthRoute={Boolean(
                headerStore.get(PATH_HEADER) && /^\/(fr|en)\/auth(\/|$)/.test(headerStore.get(PATH_HEADER)!)
              )}
              fullBleed={
                isLocaleHomePath(headerStore.get(PATH_HEADER)) ||
                Boolean(headerStore.get(PATH_HEADER) && /^\/(fr|en)\/about\/?$/.test(headerStore.get(PATH_HEADER)!))
              }
            >
              {children}
            </SiteShell>
          </UserLocationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
