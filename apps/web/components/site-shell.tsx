'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { BackToTopButton } from '@/components/back-to-top-button';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { SiteHeader, type ShellViewer } from '@/components/site-header';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { appHomePath, downloadPath } from '@/lib/app-links';

/**
 * Unified AfroLink responsive web shell:
 * consistent header, content container, Profitex-inspired dark architectural footer
 * (strictly 5 AfroLink brand colors), floating back-to-top, and mobile bottom tabs.
 *
 * Uses `usePathname()` so `fullBleed` and `isAuthRoute` always match the live route
 * on BOTH initial SSR and client-side `<Link>` navigations (preventing stale layout jumps).
 */
export function SiteShell({
  locale,
  children,
  viewer = null,
  adminUrl = 'http://localhost:3101',
  fullBleed,
  isAuthRoute
}: {
  locale: PublicLocale;
  children: React.ReactNode;
  viewer?: ShellViewer | null;
  adminUrl?: string;
  fullBleed?: boolean;
  isAuthRoute?: boolean;
}) {
  const pathname = usePathname() ?? '';
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);
  const isEn = locale === 'en';

  const resolvedAuthRoute =
    typeof isAuthRoute === 'boolean'
      ? isAuthRoute
      : /^\/(fr|en)\/auth(\/|$)/.test(pathname);

  const resolvedFullBleed =
    typeof fullBleed === 'boolean'
      ? fullBleed
      : /^\/(fr|en)\/?$/.test(pathname) || /^\/(fr|en)\/about\/?$/.test(pathname);

  const isMessagesRoute = /^\/(fr|en)\/messages(\/|$)/.test(pathname);
  const isPartnerStudioRoute = /^\/(fr|en)\/partner\/?$/.test(pathname);
  const hideFooterChrome = isMessagesRoute || isPartnerStudioRoute;

  if (resolvedAuthRoute) {
    return (
      <div id="top" className="afl-auth-bg flex min-h-screen flex-col">
        <div
          aria-hidden="true"
          className="afl-auth-orb-1 pointer-events-none fixed -left-24 -top-24 h-80 w-80 rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="afl-auth-orb-2 pointer-events-none fixed -bottom-24 -right-24 h-96 w-96 rounded-full blur-3xl"
        />

        {/* Minimal Auth Top Bar: Back to Home arrow + Theme Switcher ONLY */}
        <header className="relative z-20 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href={`/${locale}`}
            aria-label={isEn ? 'Back to home' : "Retour à l'accueil"}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#064E3B]/20 bg-white/80 px-3.5 text-sm font-bold text-[#064E3B] shadow-sm backdrop-blur-md transition hover:bg-white dark:border-emerald-400/25 dark:bg-[#072017]/75 dark:text-emerald-200 dark:hover:bg-[#0A2D21]"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M12.5 4.5 7 10l5.5 5.5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{isEn ? 'Home' : 'Accueil'}</span>
          </Link>

          <ThemeSwitcher locale={locale} variant="compact" />
        </header>

        <main className="relative z-10 flex flex-1 items-center justify-center px-3 pb-8 pt-2 sm:px-6 sm:pb-12">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-white dark:bg-[#07140F]">
      <SiteHeader locale={locale} viewer={viewer} adminUrl={adminUrl} />

      <main className="flex-1 bg-[#F3F5EE] dark:bg-[#07140F]">
        {resolvedFullBleed ? (
          children
        ) : isMessagesRoute ? (
          <div className="mx-auto w-full max-w-6xl px-1.5 pb-[74px] pt-1.5 md:px-6 md:py-3">{children}</div>
        ) : isPartnerStudioRoute ? (
          <div className="mx-auto w-full max-w-[1440px] px-2 pb-[82px] pt-2 md:px-5 md:py-4">{children}</div>
        ) : (
          <div className="mx-auto w-full max-w-6xl px-2 py-3 sm:px-6 sm:py-6">{children}</div>
        )}
      </main>

      {/* Architectural Dark Footer — hidden on /messages and /partner Studio for clean full-height workspace */}
      {hideFooterChrome ? null : (
      <footer className="afl-footer-aurora relative overflow-hidden border-t border-white/10 pb-20 text-white/80 md:pb-0">
        {/* Subtle perspective grid floor */}
        <div
          aria-hidden="true"
          className="afl-footer-grid pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-70"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
          {/* Asymmetric 2-region layout: brand block + 3 glassmorphic link cards reflecting full Guangdong scope */}
          <div className="grid gap-8 md:grid-cols-[0.95fr_1.45fr] md:items-start md:gap-10">
            {/* Left: Brand identity + live Guangdong scope */}
            <div className="max-w-sm space-y-4">
              <Link href={`/${locale}`} className="inline-flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/afrolink-app-icon.png"
                  alt=""
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-xl ring-1 ring-white/15"
                />
                <span className="text-2xl font-black tracking-tight text-white">
                  Afro<span className="text-[#F59E0B]">Link</span>
                </span>
              </Link>
              <p className="text-sm leading-relaxed text-white/75">
                {isEn
                  ? 'Verified B2B trade directory, live GPS distances, and masked-contact quotes across all 6 Guangdong Province hubs.'
                  : 'Annuaire B2B vérifié, distances GPS en temps réel et devis qualifiés sur les 6 pôles de la province du Guangdong.'}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-bold">
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[#F59E0B]">
                  {isEn ? '6 Cities' : '6 Villes'}
                </span>
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-white/85">
                  {isEn ? '159+ Markets' : '159+ Marchés'}
                </span>
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-white/85">
                  {isEn ? 'Max 2 KYB Partners' : 'Max 2 Partenaires KYB'}
                </span>
              </div>
            </div>

            {/* Right: 3 rounded glassmorphic link cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F59E0B]">
                  Guangdong
                </p>
                <ul className="mt-3.5 space-y-2 text-sm text-white/85">
                  <li>
                    <Link href={`/${locale}/guangzhou`} className="transition hover:text-[#F59E0B]">
                      Guangzhou
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/foshan`} className="transition hover:text-[#F59E0B]">
                      Foshan
                    </Link>
                  </li>
                  <li>
                    <Link href={`${appHomePath(locale)}?city=shenzhen`} className="transition hover:text-[#F59E0B]">
                      Shenzhen
                    </Link>
                  </li>
                  <li>
                    <Link href={`${appHomePath(locale)}?city=dongguan`} className="transition hover:text-[#F59E0B]">
                      Dongguan
                    </Link>
                  </li>
                  <li>
                    <Link href={`${appHomePath(locale)}?city=zhongshan`} className="transition hover:text-[#F59E0B]">
                      Zhongshan
                    </Link>
                  </li>
                  <li>
                    <Link href={`${appHomePath(locale)}?city=zhaoqing`} className="transition hover:text-[#F59E0B]">
                      Zhaoqing
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F59E0B]">
                  {isEn ? 'Directory' : 'Annuaire'}
                </p>
                <ul className="mt-3.5 space-y-2 text-sm text-white/85">
                  <li>
                    <Link href={appHomePath(locale)} className="transition hover:text-[#F59E0B]">
                      {dict.nav.explore}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/categories/markets`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Wholesale Markets' : 'Marchés de gros'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/categories/freight`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Freight & Cargo' : 'Fret & Cargo'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/categories/hotels`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Hotels & Apartments' : 'Hôtels & Apparts'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/guides`} className="transition hover:text-[#F59E0B]">
                      {m.nav.guides}
                    </Link>
                  </li>
                  <li>
                    <Link href={downloadPath(locale)} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Android APK' : 'App Android'}
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="col-span-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:col-span-1 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F59E0B]">
                  {isEn ? 'B2B & Account' : 'Devis & Compte'}
                </p>
                <ul className="mt-3.5 space-y-2 text-sm text-white/85">
                  <li>
                    <Link href={`/${locale}/request`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Request a quote' : 'Demander un devis'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/partner`} className="transition hover:text-[#F59E0B]">
                      {m.nav.partners}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/saved`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Saved & Trips' : 'Favoris & Parcours'}
                    </Link>
                  </li>
                  {viewer ? (
                    <li>
                      <Link href={`/${locale}/account`} className="transition hover:text-[#F59E0B]">
                        {dict.nav.account}
                      </Link>
                    </li>
                  ) : (
                    <li>
                      <Link href={`/${locale}/auth/sign-in`} className="transition hover:text-[#F59E0B]">
                        {dict.nav.signIn}
                      </Link>
                    </li>
                  )}
                  <li>
                    <Link href={`/${locale}/about`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'About AfroLink' : 'À propos d’AfroLink'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/legal/privacy`} className="transition hover:text-[#F59E0B]">
                      {isEn ? 'Privacy & PIPL' : 'Confidentialité'}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/legal/mentions`} className="transition hover:text-[#F59E0B]">
                      {dict.legal.mentionsTitle}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Hairline bottom bar */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 py-5 text-xs text-white/60">
            <span>
              © {new Date().getFullYear()} AfroLink ·{' '}
              {isEn
                ? 'Guangdong Province, China · Africa–China B2B Directory'
                : 'Province du Guangdong, Chine · Annuaire B2B Afrique–Chine'}
            </span>
            <div className="flex items-center gap-4">
              <ThemeSwitcher locale={locale} variant="compact" tone="darkFooter" />
              <a
                href="#top"
                className="inline-flex items-center gap-1 font-semibold text-white/75 transition hover:text-[#F59E0B]"
              >
                <span>{isEn ? 'Back to top' : 'Haut de page'}</span>
                <span aria-hidden="true">↑</span>
              </a>
            </div>
          </div>
        </div>

        {/* Oversized cropped outlined signature watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-0 -mb-3 select-none overflow-hidden text-center"
        >
          <span className="afl-footer-watermark block whitespace-nowrap text-[16vw] font-black uppercase sm:text-[13vw] lg:text-[152px]">
            AFROLINK
          </span>
        </div>
      </footer>
      )}

      {hideFooterChrome ? null : (
        <BackToTopButton label={isEn ? 'Back to top' : 'Remonter en haut de la page'} />
      )}
      <MobileBottomNav locale={locale} isAuthenticated={Boolean(viewer)} />
    </div>
  );
}
