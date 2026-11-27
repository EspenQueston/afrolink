'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';

export function MobileBottomNav({ locale }: { locale: SupportedLocale }) {
  const pathname = usePathname() ?? `/${locale}`;
  const tabs = [
    { href: `/${locale}`, label: locale === 'en' ? 'Explore' : 'Explorer', icon: '◎' },
    { href: `/${locale}/guides`, label: 'Guides', icon: '▤' },
    { href: `/${locale}/request`, label: locale === 'en' ? 'Request' : 'Devis', icon: '✦', accent: true },
    { href: `/${locale}/saved`, label: locale === 'en' ? 'Saved' : 'Favoris', icon: '♡' },
    { href: `/${locale}/account`, label: locale === 'en' ? 'Account' : 'Compte', icon: '●' }
  ];

  return (
    <nav
      aria-label={locale === 'en' ? 'Mobile quick navigation' : 'Navigation rapide mobile'}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const active =
            tab.href === `/${locale}`
              ? pathname === `/${locale}` || pathname === `/${locale}/`
              : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex flex-col items-center justify-center rounded-xl py-1 text-[10px] font-semibold transition ${
                  tab.accent
                    ? 'bg-emerald-900 text-amber-300 shadow-sm'
                    : active
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span aria-hidden="true" className="text-sm leading-none">
                  {tab.icon}
                </span>
                <span className="mt-0.5 truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
