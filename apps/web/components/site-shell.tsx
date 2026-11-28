import React from 'react';
import Link from 'next/link';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { appHomePath, downloadPath } from '@/lib/app-links';

/**
 * Desktop/tablet frame: the information website. Its job is to explain AfroLink and
 * send visitors to the mobile app (download) or, secondarily, the web version.
 */
export function SiteShell({
  locale,
  children,
  fullBleed = false
}: {
  locale: PublicLocale;
  children: React.ReactNode;
  /** The home page lays out its own full-width sections; other pages get a container. */
  fullBleed?: boolean;
}) {
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);
  const otherLocale = locale === 'fr' ? 'en' : 'fr';
  const home = `/${locale}`;

  const sections = [
    { href: `${home}#how-it-works`, label: m.nav.howItWorks },
    { href: `${home}#services`, label: m.nav.services },
    { href: `${home}#trust`, label: m.nav.features },
    { href: `${home}#partners`, label: m.nav.partners },
    { href: `/${locale}/guides`, label: m.nav.guides },
    { href: `${home}#about`, label: m.nav.about }
  ];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-30 border-b border-[#E4E7E4] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={home} className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#0F172A]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#064E3B] text-xs font-black text-[#F59E0B]">
              AL
            </span>
            <span>{dict.common.appName}</span>
          </Link>

          <nav aria-label={m.nav.features} className="hidden items-center gap-5 text-sm font-medium text-slate-600 lg:flex">
            {sections.map((s) => (
              <Link key={s.href} href={s.href} className="transition hover:text-[#064E3B]">
                {s.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href={appHomePath(locale)}
              className="hidden rounded-lg border border-[#E4E7E4] px-3 py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#064E3B] hover:text-[#064E3B] md:inline-flex"
            >
              {m.nav.openWebApp}
            </Link>
            <Link
              href={`/${otherLocale}`}
              className="rounded-lg border border-[#E4E7E4] px-2.5 py-2 text-[11px] font-bold uppercase text-slate-700 transition hover:border-[#064E3B]"
              hrefLang={otherLocale}
            >
              {otherLocale.toUpperCase()}
            </Link>
            <Link
              href={downloadPath(locale)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#047857]"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              {m.nav.download}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-[#F5F6F4]">
        {fullBleed ? children : <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</div>}
      </main>

      <footer className="border-t border-[#E4E7E4] bg-[#0B1F17] text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-1">
            <p className="text-base font-extrabold text-white">{dict.common.appName}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{m.footer.tagline}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{m.footer.product}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={downloadPath(locale)} className="hover:text-white">{m.nav.download}</Link></li>
              <li><Link href={appHomePath(locale)} className="hover:text-white">{m.nav.openWebApp}</Link></li>
              <li><Link href={`/${locale}/guides`} className="hover:text-white">{m.nav.guides}</Link></li>
              <li><Link href={`/${locale}/partner`} className="hover:text-white">{m.nav.partners}</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{m.footer.company}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={`${home}#about`} className="hover:text-white">{m.nav.about}</Link></li>
              <li><Link href={`${home}#how-it-works`} className="hover:text-white">{m.nav.howItWorks}</Link></li>
              <li><Link href={`${home}#faq`} className="hover:text-white">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">{m.footer.legal}</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={`/${locale}/legal/mentions`} className="hover:text-white">{dict.legal.mentionsTitle}</Link></li>
              <li><Link href={`/${locale}/legal/privacy`} className="hover:text-white">{dict.legal.privacyTitle}</Link></li>
              <li><Link href={`/${locale}/legal/terms`} className="hover:text-white">{dict.legal.termsTitle}</Link></li>
              <li><Link href={`/${locale}/consent`} className="hover:text-white">{dict.legal.consentTitle}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
            <span>© {new Date().getFullYear()} AfroLink · Guangzhou & Foshan. {m.footer.rights}</span>
            <Link href={`${appHomePath(locale)}?view=app`} className="hover:text-white">
              {m.viewSwitch.toApp}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
