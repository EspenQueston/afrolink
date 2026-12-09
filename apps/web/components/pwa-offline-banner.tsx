'use client';

import React, { useEffect, useState } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';

/**
 * Mirrors MobileOfflineBanner from the native app:
 * Hidden when online; shows a concise amber indicator when offline so users know
 * cached listings/addresses remain readable while live inquiries require network.
 */
export function PwaOfflineBanner({ locale }: { locale: SupportedLocale }) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setOffline(!window.navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  if (!offline) return null;

  const isEn = locale === 'en';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-[#F59E0B] px-3 py-1.5 text-[11px] font-extrabold text-[#0B1F17] shadow-md"
    >
      <span className="h-2 w-2 rounded-full bg-[#064E3B]" />
      <span>
        {isEn
          ? 'Offline mode · Saved places & Chinese addresses stay available (cached data may be outdated).'
          : 'Mode hors ligne · Adresses chinoises & favoris en cache disponibles (données susceptibles de varier).'}
      </span>
    </div>
  );
}
