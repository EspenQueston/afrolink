'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

const DISMISS_KEY = 'afl_install_banner_dismissed_at';
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000; // comes back after 3 days

function readDismissedAt(): number {
  try {
    return Number(window.localStorage.getItem(DISMISS_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/**
 * Slim "get the app" prompt at the top of the mobile web app. Mobile-first product:
 * the native app is the main experience, the web app is the entry point.
 */
export function AppInstallBanner({ locale }: { locale: PublicLocale }) {
  const t = getMarketingDictionary(locale).banner;
  // Hidden on the server render and until we know it was not dismissed recently.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(Date.now() - readDismissedAt() > SNOOZE_MS);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage blocked (private mode): the banner simply shows again next visit.
    }
  };

  return (
    <div
      role="region"
      aria-label={t.text}
      className="flex items-center gap-2.5 border-b border-[#FDE68A] bg-[#FFFBEB] px-3 py-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/afrolink-app-icon.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg" />
      <p className="min-w-0 flex-1 text-xs font-medium leading-snug text-[#78350F]">{t.text}</p>
      <Link
        href={`/${locale}/download`}
        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full bg-[#064E3B] px-3.5 text-xs font-bold text-white"
      >
        <Icon name="download" className="h-3.5 w-3.5" />
        {t.cta}
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t.dismiss}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#92400E] hover:bg-[#FEF3C7]"
      >
        <Icon name="x" className="h-4 w-4" />
      </button>
    </div>
  );
}
