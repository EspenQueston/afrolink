import React from 'react';
import Link from 'next/link';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { SiteHeader, type ShellViewer } from '@/components/site-header';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { appHomePath, downloadPath } from '@/lib/app-links';

/**
 * Unified AfroLink responsive web shell shared across desktop, tablet, and phone:
 * consistent header with authentication controls, web-app entry, footer, and
 * thumb-friendly mobile bottom tabs on compact screens.
 */
export function SiteShell({
  locale,
  children,
  viewer = null,
  adminUrl = 'http://localhost:3101',
  fullBleed = false
}: {
  locale: PublicLocale;
  children: React.ReactNode;
  viewer?: ShellViewer | null;
  adminUrl?: string;
  /** The home page lays out its own full-width sections; other pages get a container. */
  fullBleed?: boolean;
}) {
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);
  const home = `/${locale}`;

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-[#07140F]">
      <SiteHeader locale={locale} viewer={viewer} adminUrl={adminUrl} />

      <main className="flex-1 bg-[#F3F5EE] dark:bg-[#07140F]">
        {fullBleed ? (
          children
        ) : (
          <div className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-6 sm:py-6">{children}</div>
        )}
      </main>

      <footer className="border-t border-[#E2E7DC] bg-[#0B1F17] pb-20 text-slate-300 dark:border-[#223D32] dark:bg-[#040D0A] md:pb-0">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-1">
            <p className="text-base font-extrabold text-white">{dict.common.appName}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{m.footer.tagline}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{m.footer.product}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href={appHomePath(locale)} className="hover:text-white">
                  {m.nav.openWebApp}
                </Link>
              </li>
              <li>
                <Link href={downloadPath(locale)} className="hover:text-white">
                  {m.nav.download}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/guangzhou`} className="hover:text-white">
                  Guangzhou
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/foshan`} className="hover:text-white">
                  Foshan
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/guides`} className="hover:text-white">
                  {m.nav.guides}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/partner`} className="hover:text-white">
                  {m.nav.partners}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
              {locale === 'en' ? 'Account' : 'Compte'}
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {viewer ? (
                <li>
                  <Link href={`/${locale}/account`} className="hover:text-white">
                    {dict.nav.account}
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link href={`/${locale}/auth/sign-in`} className="hover:text-white">
                      {dict.nav.signIn}
                    </Link>
                  </li>
                  <li>
                    <Link href={`/${locale}/auth/sign-up`} className="hover:text-white">
                      {locale === 'en' ? 'Create account' : 'Créer un compte'}
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link href={`${home}#how-it-works`} className="hover:text-white">
                  {m.nav.howItWorks}
                </Link>
              </li>
              <li>
                <Link href={`${home}#faq`} className="hover:text-white">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{m.footer.legal}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href={`/${locale}/legal/mentions`} className="hover:text-white">
                  {dict.legal.mentionsTitle}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/legal/privacy`} className="hover:text-white">
                  {dict.legal.privacyTitle}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/legal/terms`} className="hover:text-white">
                  {dict.legal.termsTitle}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/consent`} className="hover:text-white">
                  {dict.legal.consentTitle}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:px-6">
            <span>
              © {new Date().getFullYear()} AfroLink · Guangzhou &amp; Foshan. {m.footer.rights}
            </span>
            <div className="flex items-center gap-3">
              <ThemeSwitcher locale={locale} variant="labeled" tone="darkFooter" />
              <Link href={appHomePath(locale)} className="hover:text-white">
                {m.nav.openWebApp}
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <MobileBottomNav locale={locale} isAuthenticated={Boolean(viewer)} />
    </div>
  );
}
