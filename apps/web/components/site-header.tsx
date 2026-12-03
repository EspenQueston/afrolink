'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { NotificationsBell } from '@/components/notifications-bell';
import { appHomePath, downloadPath } from '@/lib/app-links';
import { authRequest } from '@/lib/auth-client';

export interface ShellViewer {
  userId: string;
  email: string;
  displayName: string;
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
          guides: 'Guides',
          quotes: 'Quotes',
          saved: 'Saved',
          partners: 'Partners',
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
          guides: 'Guides',
          quotes: 'Devis',
          saved: 'Favoris',
          partners: 'Partenaires',
          signedInAs: 'Connecté en tant que',
          webAppShort: 'Version web',
          downloadShort: 'Télécharger'
        };

  const navItems = [
    { href: webAppHref, label: labels.explore, active: isWebApp },
    { href: `/${locale}/guides`, label: labels.guides, active: Boolean(pathname?.startsWith(`/${locale}/guides`)) },
    { href: `/${locale}/request`, label: labels.quotes, active: Boolean(pathname?.startsWith(`/${locale}/request`)) },
    { href: `/${locale}/saved`, label: labels.saved, active: Boolean(pathname?.startsWith(`/${locale}/saved`)) },
    { href: `/${locale}/partner`, label: labels.partners, active: Boolean(pathname?.startsWith(`/${locale}/partner`)) }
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

  const initials = viewer ? initialsFrom(viewer.displayName, viewer.email) : '';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E7DC] bg-white/95 backdrop-blur-md">
      {/* Primary bar: identical visual identity on desktop & phone */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link
          href={home}
          onClick={() => setMenuOpen(false)}
          className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight text-[#0B1F17]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/afrolink-logo.png"
            alt={dict.common.appName}
            width={132}
            height={45}
            className="h-8 w-auto sm:h-10"
          />
        </Link>

        {/* Desktop primary navigation */}
        <nav aria-label={labels.menu} className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                item.active
                  ? 'bg-[#ECFDF5] text-[#064E3B]'
                  : 'text-[#5F6E66] hover:bg-[#F3F5EE] hover:text-[#0B1F17]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right-hand controls: Auth + Web App / Download + Language (uniform across desktop & mobile) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Desktop secondary actions */}
          {isHome ? (
            <Link
              href={webAppHref}
              className="hidden items-center rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] lg:inline-flex"
            >
              {m.nav.openWebApp}
            </Link>
          ) : null}

          <Link
            href={downloadPath(locale)}
            className="hidden items-center gap-1.5 rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs font-semibold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] xl:inline-flex"
          >
            <Icon name="download" className="h-3.5 w-3.5 text-[#064E3B]" />
            {labels.downloadShort}
          </Link>

          <Link
            href={localeSwitchHref}
            hrefLang={otherLocale}
            className="hidden rounded-lg border border-[#E2E7DC] px-2.5 py-2 text-[11px] font-bold uppercase text-[#0B1F17] transition hover:border-[#064E3B] lg:inline-flex"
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
                  className="hidden items-center rounded-lg bg-[#FEF3C7] px-2.5 py-2 text-xs font-bold text-[#92400E] ring-1 ring-[#F59E0B]/40 transition hover:bg-[#FDE68A] lg:inline-flex"
                >
                  {labels.admin}
                </a>
              ) : null}
              <Link
                href={`/${locale}/account`}
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2 py-1.5 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] sm:px-2.5"
                title={viewer.email}
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[10px] font-extrabold text-white">
                  {initials}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{viewer.displayName}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="hidden rounded-lg border border-[#E2E7DC] px-3 py-2 text-xs font-semibold text-[#5F6E66] transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 lg:inline-flex"
              >
                {signingOut ? labels.signingOut : labels.signOut}
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/${locale}/auth/sign-in`}
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center rounded-lg border border-[#064E3B]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#064E3B] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] sm:px-3 sm:py-2"
              >
                {labels.signIn}
              </Link>
              <Link
                href={`/${locale}/auth/sign-up`}
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center rounded-lg bg-[#064E3B] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#053F30] sm:px-3.5 sm:py-2"
              >
                <span className="sm:hidden">{labels.signUp}</span>
                <span className="hidden sm:inline">{labels.createAccount}</span>
              </Link>
            </>
          )}

          {/* Mobile & tablet menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? labels.closeMenu : labels.menu}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white text-[#0B1F17] transition hover:border-[#064E3B] lg:hidden"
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

      {/* Mobile & tablet compact action strip: guarantees "Ouvrir la version web", "Télécharger l'app", and FR/EN are always visible on phone */}
      <div className="border-t border-[#E2E7DC] bg-[#F3F5EE]/90 lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-1.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={webAppHref}
              onClick={() => setMenuOpen(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                isWebApp
                  ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B]'
                  : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] hover:text-[#064E3B]'
              }`}
            >
              <Icon name="compass" className="h-3.5 w-3.5 text-[#064E3B]" />
              <span className="truncate">{m.nav.openWebApp}</span>
            </Link>
            <Link
              href={downloadPath(locale)}
              onClick={() => setMenuOpen(false)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#064E3B] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#053F30]"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              <span>{labels.downloadShort}</span>
            </Link>
          </div>
          <Link
            href={localeSwitchHref}
            hrefLang={otherLocale}
            className="inline-flex shrink-0 items-center rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[11px] font-bold uppercase text-[#0B1F17] transition hover:border-[#064E3B]"
          >
            {otherLocale.toUpperCase()}
          </Link>
        </div>
      </div>

      {/* Responsive mobile & tablet drawer */}
      {menuOpen ? (
        <div className="border-t border-[#E2E7DC] bg-white px-4 py-4 shadow-lg lg:hidden">
          <div className="mx-auto max-w-6xl space-y-4">
            <nav aria-label={labels.menu} className="grid grid-cols-2 gap-2">
              <Link
                href={home}
                onClick={() => setMenuOpen(false)}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                  isHome ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B]' : 'border-[#E2E7DC] text-[#0B1F17]'
                }`}
              >
                {labels.home}
              </Link>
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
                    item.active ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B]' : 'border-[#E2E7DC] text-[#0B1F17]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3">
              {viewer ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-extrabold text-white">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5F6E66]">
                        {labels.signedInAs}
                      </p>
                      <p className="truncate text-sm font-bold text-[#0B1F17]">{viewer.displayName}</p>
                      <p className="truncate text-xs text-[#5F6E66]">{viewer.email}</p>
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
                      className="inline-flex items-center justify-center rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                    >
                      {signingOut ? labels.signingOut : labels.signOut}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href={`/${locale}/auth/sign-in`}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#064E3B] bg-white px-3 py-2.5 text-xs font-bold text-[#064E3B]"
                  >
                    {labels.signIn}
                  </Link>
                  <Link
                    href={`/${locale}/auth/sign-up`}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#064E3B] px-3 py-2.5 text-xs font-bold text-white"
                  >
                    {labels.createAccount}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
