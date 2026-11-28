import React from 'react';
import Link from 'next/link';
import { getDictionary, getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { AppInstallBanner } from '@/components/app-install-banner';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { NotificationsBell } from '@/components/notifications-bell';
import { appHomePath } from '@/lib/app-links';

/**
 * Phone frame: the web app looks and behaves like the AfroLink mobile app
 * (compact top bar, bottom tabs, phone-width column), with a "get the app" banner.
 */
export function AppShell({ locale, children }: { locale: PublicLocale; children: React.ReactNode }) {
  const dict = getDictionary(locale);
  const m = getMarketingDictionary(locale);
  const otherLocale = locale === 'fr' ? 'en' : 'fr';

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-[#F7F2E3] shadow-[0_0_0_1px_#E8E0C9]">
      <header className="sticky top-0 z-30 bg-[#064E3B] text-white">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <Link href={appHomePath(locale)} className="flex items-center gap-2 text-base font-extrabold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/afrolink-app-icon.png" alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-lg ring-1 ring-white/20" />
            <span>
              {dict.common.appName} <span className="font-semibold text-emerald-200">· GZ ↔ FS</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <NotificationsBell locale={locale} />
            <Link
              href={`/${otherLocale}/app`}
              hrefLang={otherLocale}
              className="inline-flex min-h-[36px] items-center rounded-full bg-white/10 px-3 text-[11px] font-bold uppercase"
            >
              {otherLocale.toUpperCase()}
            </Link>
          </div>
        </div>
      </header>

      <AppInstallBanner locale={locale} />

      <main className="flex-1 px-3 pb-24 pt-3">{children}</main>

      <footer className="px-4 pb-24 text-center text-[11px] text-slate-500">
        <Link href={`/${locale}/legal/mentions`} className="hover:text-[#064E3B]">{dict.legal.mentionsTitle}</Link>
        {' · '}
        <Link href={`/${locale}/legal/privacy`} className="hover:text-[#064E3B]">{dict.legal.privacyTitle}</Link>
        {' · '}
        <Link href={`/${locale}?view=site`} className="hover:text-[#064E3B]">{m.viewSwitch.toSite}</Link>
      </footer>

      <MobileBottomNav locale={locale} />
    </div>
  );
}
