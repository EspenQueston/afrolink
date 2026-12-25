'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { LocationSelectorButton } from '@/components/location-selector-button';
import { NotificationsBell } from '@/components/notifications-bell';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { appHomePath, downloadPath } from '@/lib/app-links';
import { authRequest } from '@/lib/auth-client';

export interface ShellViewer {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  isStaff: boolean;
}

function initialsFrom(name: string, email: string): string {
  const source = (name || email || 'AF').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function switchLocalePath(pathname: string | null, current: PublicLocale, next: PublicLocale): string {
  if (!pathname) return `/${next}`;
  const prefix = `/${current}`;
  if (pathname === prefix || pathname === `${prefix}/`) return `/${next}`;
  if (pathname.startsWith(`${prefix}/`)) return `/${next}${pathname.slice(prefix.length)}`;
  return `/${next}`;
}

/**
 * Unified responsive AfroLink header used identically on desktop, tablet, and mobile:
 * brand identity, navigation, web-app entry ("Ouvrir la version web"), app download,
 * language switch, and live server-backed authentication controls.
 */
export function SiteHeader({
  locale,
  viewer,
  adminUrl
}: {
  locale: PublicLocale;
  viewer: ShellViewer | null;
  adminUrl: string;
}) {
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const otherLocale: PublicLocale = locale === 'fr' ? 'en' : 'fr';
  const home = `/${locale}`;
  const webAppHref = appHomePath(locale);
  const isHome = pathname === home || pathname === `${home}/`;
  const isWebApp = Boolean(pathname?.startsWith(webAppHref) || pathname?.startsWith(`/${locale}/places/`));
  const localeSwitchHref = switchLocalePath(pathname, locale, otherLocale);

  const labels =
    locale === 'en'
      ? {
          signIn: 'Sign in',
          signUp: 'Sign up',
          createAccount: 'Create account',
          account: 'My account',
          signOut: 'Sign out',
          signingOut: 'Signing out…',
          admin: 'Back-Office',
          menu: 'Navigation menu',
          closeMenu: 'Close menu',
          home: 'Home',
          explore: 'Explore',
          planner: 'Planner',
          guides: 'Guides',
          quotes: 'Quotes',
          saved: 'Saved',
          partners: 'Partners',
          about: 'About',
          signedInAs: 'Signed in as',
          webAppShort: 'Web app',
          downloadShort: 'Get app'
        }
      : {
          signIn: 'Connexion',
          signUp: 'S’inscrire',
          createAccount: 'Créer un compte',
          account: 'Mon compte',
          signOut: 'Déconnexion',
          signingOut: 'Déconnexion…',
          admin: 'Back-Office',
          menu: 'Menu de navigation',
          closeMenu: 'Fermer le menu',
          home: 'Accueil',
          explore: 'Explorer',
          planner: 'Itinéraire',
          guides: 'Guides',
          quotes: 'Devis',
          saved: 'Favoris',
          partners: 'Partenaires',
          about: 'À propos',
          signedInAs: 'Connecté en tant que',
          webAppShort: 'Version web',
          downloadShort: 'Télécharger'
        };

  const navItems = [
    { href: home, label: labels.home, active: isHome },
    { href: webAppHref, label: labels.explore, active: isWebApp },
    { href: `/${locale}/planner`, label: labels.planner, active: Boolean(pathname?.startsWith(`/${locale}/planner`)) },
    { href: `/${locale}/guides`, label: labels.guides, active: Boolean(pathname?.startsWith(`/${locale}/guides`)) },
    { href: `/${locale}/request`, label: labels.quotes, active: Boolean(pathname?.startsWith(`/${locale}/request`)) },
    { href: `/${locale}/partner`, label: labels.partners, active: Boolean(pathname?.startsWith(`/${locale}/partner`)) },
    { href: `/${locale}/about`, label: labels.about, active: Boolean(pathname?.startsWith(`/${locale}/about`)) }
  ];

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await authRequest('/api/v1/auth/sign-out', { method: 'POST', body: {} });
      setMenuOpen(false);
      router.replace(home);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const isEn = locale === 'en';
  const initials = viewer ? initialsFrom(viewer.displayName, viewer.email) : '';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E7DC] bg-white/95 backdrop-blur-md dark:border-[#223D32] dark:bg-[#0B1D16]/95">
      {/* Primary bar: identical visual identity on desktop & phone */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link
          href={home}
          onClick={() => setMenuOpen(false)}
          aria-label={dict.common.appName}
          className="flex shrink-0 items-center gap-2 sm:gap-2.5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/afrolink-app-icon.png"
            alt=""
            width={36}
            height={36}
            className="h-8 w-8 rounded-xl ring-1 ring-[#064E3B]/15 dark:ring-white/15 sm:h-9 sm:w-9"
          />
          <span className="text-xl font-black tracking-tight text-[#064E3B] dark:text-white sm:text-2xl">
            Afro<span className="text-[#F59E0B]">Link</span>
          </span>
        </Link>

        {/* Desktop primary navigation — subtle separation from left brand logo */}
        <nav aria-label={labels.menu} className="hidden items-center gap-0.5 lg:ml-7 lg:flex xl:ml-9 xl:gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-semibold transition xl:px-2.5 ${
                item.active
                  ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                  : 'text-[#5F6E66] hover:bg-[#F3F5EE] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:bg-[#12271F] dark:hover:text-[#F3F6F1]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right-hand controls: Location + Auth + Theme + Web App / Download + Language */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Current Location GPS selector (Desktop bar + compact on Mobile bar!) */}
          <LocationSelectorButton locale={locale} compact />

          {/* Desktop single-icon 1-click theme toggle (Light ↔ Dark) */}
          <div className="hidden lg:inline-flex">
            <ThemeSwitcher locale={locale} variant="icon" />
          </div>

          {/* Desktop secondary actions */}
          <Link
            href={downloadPath(locale)}
            className={`hidden whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-2 text-xs font-semibold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1] dark:hover:border-[#34D399] dark:hover:text-[#34D399] ${
              viewer ? '2xl:inline-flex' : 'xl:inline-flex'
            }`}
          >
            <Icon name="download" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
            {labels.downloadShort}
          </Link>

          <Link
            href={localeSwitchHref}
            hrefLang={otherLocale}
            className="hidden rounded-lg border border-[#E2E7DC] px-2 py-2 text-[11px] font-bold uppercase text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#F3F6F1] dark:hover:border-[#34D399] lg:inline-flex"
          >
            {otherLocale.toUpperCase()}
          </Link>

          {/* Live Auth Controls — visible on BOTH desktop & phone */}
          {viewer ? (
            <>
              <NotificationsBell locale={locale} />
              {viewer.isStaff ? (
                <a
                  href={adminUrl}
                  className="hidden whitespace-nowrap items-center rounded-lg bg-[#FEF3C7] px-2.5 py-2 text-xs font-bold text-[#92400E] ring-1 ring-[#F59E0B]/40 transition hover:bg-[#FDE68A] xl:inline-flex"
                >
                  {labels.admin}
                </a>
              ) : null}
              {/* Avatar-only Account button with hover tooltip */}
              <div className="group relative inline-flex">
                <Link
                  href={`/${locale}/account`}
                  onClick={() => setMenuOpen(false)}
                  aria-label={isEn ? 'My account' : 'Aller sur mon compte'}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[11px] font-extrabold text-white ring-2 ring-[#E2E7DC] transition hover:ring-[#064E3B] dark:ring-[#223D32] dark:hover:ring-[#34D399] ${
                    viewer.avatarUrl ? 'bg-transparent' : 'bg-[#064E3B]'
                  }`}
                >
                  {viewer.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={viewer.avatarUrl}
                      alt={viewer.displayName}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    initials
                  )}
                </Link>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-lg bg-[#0B1F17] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 dark:border dark:border-[#223D32] dark:bg-[#12271F]"
                >
                  {isEn ? 'My account' : 'Aller sur mon compte'}
                </span>
              </div>

              {/* Icon-only Sign-Out button with hover tooltip */}
              <div className="group relative hidden lg:inline-flex">
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  aria-label={labels.signOut}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white text-[#5F6E66] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9] dark:hover:border-red-500/40 dark:hover:text-red-400"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-lg bg-[#0B1F17] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 dark:border dark:border-[#223D32] dark:bg-[#12271F]"
                >
                  {signingOut ? labels.signingOut : labels.signOut}
                </span>
              </div>
            </>
          ) : (
            /* Icon-only Sign-In button with hover tooltip */
            <div className="group relative inline-flex">
              <Link
                href={`/${locale}/auth/sign-in`}
                onClick={() => setMenuOpen(false)}
                aria-label={isEn ? 'Sign in' : 'Connectez-vous'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#064E3B] text-white transition hover:bg-[#053F30]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
              </Link>
              <span
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-lg bg-[#0B1F17] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 dark:border dark:border-[#223D32] dark:bg-[#12271F]"
              >
                {isEn ? 'Sign in' : 'Connectez-vous'}
              </span>
            </div>
          )}

          {/* Mobile & tablet menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? labels.closeMenu : labels.menu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1] lg:hidden"
          >
            {menuOpen ? (
              <Icon name="x" className="h-4 w-4" />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Responsive mobile & tablet top-right menu drawer (includes Web App, Download, Theme & Language controls) */}
      {menuOpen ? (
        <div className="border-t border-[#E2E7DC] bg-white px-4 py-4 shadow-xl dark:border-[#223D32] dark:bg-[#0B1D16] lg:hidden">
          <div className="mx-auto max-w-6xl space-y-3.5">
            {/* Quick action bar moved from mobile header strip into top-right menu */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-2.5 dark:border-[#223D32] dark:bg-[#12271F]">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                {isWebApp ? (
                  <Link
                    href={home}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#0B1D16] dark:text-[#F3F6F1]"
                  >
                    <Icon name="arrowLeft" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
                    <span className="truncate">{labels.home}</span>
                  </Link>
                ) : (
                  <Link
                    href={webAppHref}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#0B1D16] dark:text-[#F3F6F1]"
                  >
                    <Icon name="compass" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
                    <span className="truncate">{m.nav.openWebApp}</span>
                  </Link>
                )}
                <Link
                  href={downloadPath(locale)}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#053F30]"
                >
                  <Icon name="download" className="h-3.5 w-3.5" />
                  <span>{labels.downloadShort}</span>
                </Link>
              </div>
              <div className="flex w-full items-center justify-between gap-2 border-t border-[#E2E7DC]/80 pt-2 dark:border-[#223D32]">
                <ThemeSwitcher locale={locale} variant="compact" />
                <Link
                  href={localeSwitchHref}
                  hrefLang={otherLocale}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7DC] bg-white px-3 py-1.5 text-xs font-bold uppercase text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0B1D16] dark:text-[#F3F6F1]"
                >
                  <span>{otherLocale === 'en' ? 'English (EN)' : 'Français (FR)'}</span>
                </Link>
              </div>
            </div>

            <nav aria-label={labels.menu} className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    item.active
                      ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-[#34D399] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                      : 'border-[#E2E7DC] text-[#0B1F17] hover:border-[#064E3B]/40 dark:border-[#223D32] dark:text-[#F3F6F1]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#223D32] dark:bg-[#12271F]">
              {viewer ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-extrabold text-white">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                        {labels.signedInAs}
                      </p>
                      <p className="truncate text-sm font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
                        {viewer.displayName}
                      </p>
                      <p className="truncate text-xs text-[#5F6E66] dark:text-[#8FA49A]">{viewer.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/${locale}/account`}
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#064E3B] px-3 py-2 text-xs font-bold text-white"
                    >
                      {labels.account}
                    </Link>
                    {viewer.isStaff ? (
                      <a
                        href={adminUrl}
                        className="inline-flex items-center justify-center rounded-lg bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#92400E] ring-1 ring-[#F59E0B]/40"
                      >
                        {labels.admin}
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      disabled={signingOut}
                      className="inline-flex items-center justify-center rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50 dark:border-[#223D32] dark:bg-[#0B1D16]"
                    >
                      {signingOut ? labels.signingOut : labels.signOut}
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  href={`/${locale}/auth/sign-in`}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex w-full items-center justify-center rounded-lg bg-[#064E3B] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#053F30]"
                >
                  {labels.signIn}
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
