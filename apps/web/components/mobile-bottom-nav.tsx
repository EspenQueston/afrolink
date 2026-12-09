'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon, type IconName } from '@afrolink/ui-web';
import { PwaOfflineBanner } from './pwa-offline-banner';

/**
 * Mobile-first PWA bottom tab bar mirroring AfroLink native mobile app 1:1:
 * Home · Guides · Raised floating emerald "+" Quote button · Saved · Me.
 */
export function MobileBottomNav({
  locale,
  isAuthenticated = false
}: {
  locale: SupportedLocale;
  isAuthenticated?: boolean;
}) {
  const isEn = locale === 'en';
  const isZh = locale === 'zh-CN';
  const homeHref = `/${locale}`;
  const appHome = `/${locale}/app`;
  const pathname = usePathname() ?? homeHref;
  const accountHref = isAuthenticated ? `/${locale}/account` : `/${locale}/auth/sign-in`;
  const accountLabel = isZh
    ? isAuthenticated
      ? '我的'
      : '登录'
    : isAuthenticated
      ? isEn
        ? 'Me'
        : 'Moi'
      : isEn
        ? 'Sign in'
        : 'Moi';

  const tabs: Array<{ href: string; label: string; icon: IconName; centre?: boolean }> = [
    { href: homeHref, label: isZh ? '首页' : isEn ? 'Home' : 'Accueil', icon: 'compass' },
    { href: `/${locale}/guides`, label: isZh ? '指南' : 'Guides', icon: 'book' },
    { href: `/${locale}/request`, label: isZh ? '报价' : isEn ? 'Quote' : 'Devis', icon: 'plus', centre: true },
    { href: `/${locale}/saved`, label: isZh ? '收藏' : isEn ? 'Saved' : 'Favoris', icon: 'heart' },
    { href: accountHref, label: accountLabel, icon: 'user' }
  ];

  return (
    <>
      <PwaOfflineBanner locale={locale} />
      <nav
        aria-label={isEn ? 'Mobile quick navigation' : 'Navigation rapide mobile'}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E7DC] bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-1.5 backdrop-blur-md dark:border-[#223D32] dark:bg-[#0B1D16]/95 md:hidden"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5 items-end gap-1">
          {tabs.map((tab) => {
            const active =
              tab.href === homeHref
                ? pathname === homeHref ||
                  pathname === appHome ||
                  pathname.startsWith(`/${locale}/places/`) ||
                  pathname.startsWith(`/${locale}/categories/`)
                : tab.href === accountHref
                  ? pathname.startsWith(`/${locale}/account`) ||
                    pathname.startsWith(`/${locale}/auth/`) ||
                    pathname.startsWith(`/${locale}/partner`)
                  : pathname.startsWith(tab.href);

            if (tab.centre) {
              return (
                <li key={tab.href} className="flex flex-col items-center">
                  <Link
                    href={tab.href}
                    className="flex flex-col items-center justify-center"
                    aria-label={tab.label}
                  >
                    <span
                      className={`-mt-6 flex h-12 w-12 items-center justify-center rounded-full border-4 border-white bg-[#064E3B] text-white shadow-lg transition active:scale-95 dark:border-[#0B1D16] ${
                        active ? 'ring-2 ring-[#F59E0B]' : ''
                      }`}
                    >
                      <Icon name="plus" className="h-6 w-6" />
                    </span>
                    <span
                      className={`mt-1 text-[10px] font-extrabold ${
                        active
                          ? 'text-[#064E3B] dark:text-[#34D399]'
                          : 'text-[#5F6E66] dark:text-[#8FA49A]'
                      }`}
                    >
                      {tab.label}
                    </span>
                  </Link>
                </li>
              );
            }

            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  className={`flex flex-col items-center justify-center rounded-xl py-1 text-[10px] transition active:scale-95 ${
                    active
                      ? 'font-extrabold text-[#064E3B] dark:text-[#34D399]'
                      : 'font-semibold text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-[#F3F6F1]'
                  }`}
                >
                  <Icon name={tab.icon} className="h-5 w-5" />
                  <span className="mt-0.5 truncate">{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
