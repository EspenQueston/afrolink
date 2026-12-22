'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { PublicLocale } from '@afrolink/i18n';
import { refreshWebSession } from '@/lib/auth-client';

const MIN_REFRESH_INTERVAL_MS = 15 * 60 * 1000; // 15 min throttle on tab focus
const PERIODIC_REFRESH_MS = 30 * 60 * 1000; // 30 min background keep-alive

/**
 * Silent Web/PWA Session Keep-Alive & Instant Revocation Guard.
 * Mounted only when a user is signed in:
 * - Slides the session silently on tab focus / periodic interval (no sudden 7-day logout).
 * - If the session was revoked or the account was blocked by Admin, redirects immediately.
 */
export function WebSessionKeepAlive({ locale }: { locale: PublicLocale }) {
  const router = useRouter();
  const pathname = usePathname();
  const lastRefreshAt = useRef<number>(Date.now());

  useEffect(() => {
    let active = true;

    const run = async (force = false) => {
      if (!active) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (!force && now - lastRefreshAt.current < MIN_REFRESH_INTERVAL_MS) return;
      lastRefreshAt.current = now;

      const ok = await refreshWebSession();
      if (!active) return;
      if (!ok) {
        const next = pathname && !pathname.includes('/auth/') ? `?next=${encodeURIComponent(pathname)}` : '';
        router.replace(`/${locale}/auth/sign-in${next}`);
        router.refresh();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void run(false);
      }
    };

    const timer = window.setInterval(() => {
      void run(true);
    }, PERIODIC_REFRESH_MS);

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [locale, pathname, router]);

  return null;
}
