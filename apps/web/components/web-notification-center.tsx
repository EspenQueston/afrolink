'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

interface PlatformAnnouncement {
  id: string;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  audience: 'all' | 'buyers' | 'partners';
  ctaHref: string | null;
  createdAt: string;
}

interface PromptState {
  dismissCount: number;
  nextAskAt: number;
  resolved?: 'granted' | 'denied';
}

const PROMPT_STORAGE_KEY = 'afrolink_web_push_prompt_v1';
const SEEN_ANN_STORAGE_KEY = 'afrolink_seen_announcements_v1';
export const NOTIFICATIONS_CHANGED_EVENT = 'afrolink:notifications-changed';

// Engagement-Gated Exponential Backoff:
// E(t) = 0.45 * min(t_active / 12, 1) + 0.25 * min(scrollPct / 30, 1) + 0.30 * min(clicks, 1)
const ENGAGEMENT_THRESHOLD = 0.7;
const BASE_BACKOFF_MS = 24 * 60 * 60 * 1000; // 24h
const MAX_BACKOFF_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function computeBackoffMs(dismissCount: number): number {
  const exp = Math.max(0, dismissCount - 1);
  return Math.min(BASE_BACKOFF_MS * Math.pow(2, exp), MAX_BACKOFF_MS);
}

function readPromptState(): PromptState {
  try {
    const raw = localStorage.getItem(PROMPT_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PromptState;
  } catch {
    // ignore
  }
  return { dismissCount: 0, nextAskAt: 0 };
}

function writePromptState(state: PromptState): void {
  try {
    localStorage.setItem(PROMPT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

export async function subscribeBrowserNotifications(locale: string): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission === 'granted' || permission === 'denied') {
    writePromptState({
      ...readPromptState(),
      resolved: permission,
      nextAskAt: Number.MAX_SAFE_INTEGER
    });
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  }

  if (permission === 'granted') {
    // Fire confirmation & backend registration asynchronously so UI closes in 0ms
    try {
      new Notification('AfroLink', {
        body:
          locale === 'en'
            ? 'Notifications enabled! You will receive live updates & account alerts.'
            : 'Notifications activées ! Vous recevrez les nouveautés et alertes de votre compte.'
      });
    } catch {
      // Mobile browsers may require ServiceWorkerRegistration.showNotification
    }

    void (async () => {
      let endpoint = `browser-local://${window.location.origin}/${Date.now()}`;
      let p256dh: string | undefined;
      let auth: string | undefined;
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if ('serviceWorker' in navigator && vapidKey) {
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidKey)
          });
          const json = sub.toJSON();
          if (json.endpoint) endpoint = json.endpoint;
          p256dh = json.keys?.p256dh;
          auth = json.keys?.auth;
        } catch {
          // Keep browser-local fallback
        }
      }
      await fetch('/api/v1/notifications/web-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ endpoint, p256dh, auth, locale })
      }).catch(() => {});
    })();
  }

  return permission;
}

export function WebNotificationCenter({ locale }: { locale: PublicLocale }) {
  const pathname = usePathname();
  const isEn = locale === 'en';
  const isAuthPage = pathname?.includes('/auth/') ?? false;
  const isUpdatesPage = pathname?.includes('/updates') ?? false;

  const [announcement, setAnnouncement] = useState<PlatformAnnouncement | null>(null);
  const [recentCount, setRecentCount] = useState(0);
  const [showPrompt, setShowPrompt] = useState(false);

  const activeSecondsRef = useRef(0);
  const maxScrollPctRef = useRef(0);
  const clickCountRef = useRef(0);
  const stoppedRef = useRef(false);

  // 1. On-entry Platform Updates ("Nouveautés") fetch — runs once per session
  useEffect(() => {
    if (isAuthPage) return;
    let cancelled = false;
    void fetch('/api/v1/announcements', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items?: PlatformAnnouncement[] } | null) => {
        if (cancelled || !data?.items?.length) return;
        let seen: string[] = [];
        try {
          seen = JSON.parse(localStorage.getItem(SEEN_ANN_STORAGE_KEY) || '[]') as string[];
        } catch {
          seen = [];
        }
        const unseen = data.items.find((a) => !seen.includes(a.id));
        if (unseen) {
          setAnnouncement(unseen);
          setRecentCount(data.items.length);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthPage]);

  const dismissAnnouncement = () => {
    if (!announcement) return;
    try {
      const seen = JSON.parse(localStorage.getItem(SEEN_ANN_STORAGE_KEY) || '[]') as string[];
      if (!seen.includes(announcement.id)) {
        seen.push(announcement.id);
        localStorage.setItem(SEEN_ANN_STORAGE_KEY, JSON.stringify(seen.slice(-30)));
      }
    } catch {
      // ignore
    }
    setAnnouncement(null);
  };

  // 2. Engagement-Gated Exponential Backoff Trigger — stops permanently once triggered or resolved
  useEffect(() => {
    if (isAuthPage || typeof window === 'undefined' || !('Notification' in window)) return;
    const state = readPromptState();
    if (
      Notification.permission !== 'default' ||
      state.resolved === 'granted' ||
      state.resolved === 'denied' ||
      Date.now() < state.nextAskAt
    ) {
      stoppedRef.current = true;
      setShowPrompt(false);
      return;
    }

    stoppedRef.current = false;

    const cleanup = () => {
      stoppedRef.current = true;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', onClick);
      window.clearInterval(interval);
    };

    const evaluateScore = () => {
      if (stoppedRef.current) return;
      if (Notification.permission !== 'default') {
        cleanup();
        setShowPrompt(false);
        return;
      }
      const timeTerm = 0.45 * Math.min(activeSecondsRef.current / 12, 1);
      const scrollTerm = 0.25 * Math.min(maxScrollPctRef.current / 30, 1);
      const clickTerm = 0.3 * Math.min(clickCountRef.current, 1);
      if (timeTerm + scrollTerm + clickTerm >= ENGAGEMENT_THRESHOLD) {
        cleanup();
        setShowPrompt(true);
      }
    };

    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.round((window.scrollY / scrollable) * 100));
      if (pct > maxScrollPctRef.current) {
        maxScrollPctRef.current = pct;
        evaluateScore();
      }
    };

    const onClick = () => {
      clickCountRef.current += 1;
      evaluateScore();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', onClick, { passive: true });
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSecondsRef.current += 1;
        evaluateScore();
      }
    }, 1000);

    const onExternalChange = () => {
      if (Notification.permission !== 'default') {
        cleanup();
        setShowPrompt(false);
      }
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onExternalChange);

    return () => {
      cleanup();
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onExternalChange);
    };
  }, [isAuthPage]);

  const dismissPromptLater = () => {
    stoppedRef.current = true;
    setShowPrompt(false);
    const prev = readPromptState();
    const nextCount = prev.dismissCount + 1;
    writePromptState({
      dismissCount: nextCount,
      nextAskAt: Date.now() + computeBackoffMs(nextCount)
    });
  };

  const activateNotifications = async () => {
    stoppedRef.current = true;
    setShowPrompt(false); // Instant 0ms close!
    await subscribeBrowserNotifications(locale);
  };

  const showUpdatesToast = Boolean(announcement) && !isUpdatesPage;
  if (isAuthPage || (!showUpdatesToast && !showPrompt)) return null;

  return (
    <div className="pointer-events-none fixed bottom-20 left-3 right-3 z-50 mx-auto flex max-w-sm flex-col gap-2.5 sm:bottom-5 sm:left-auto sm:right-5">
      {/* 1. Stacked On-Entry "Nouveautés" Card — redirects to dedicated /[locale]/updates page */}
      {showUpdatesToast && announcement ? (
        <div
          role="status"
          className="pointer-events-auto rounded-2xl border border-[#064E3B]/25 bg-white p-3.5 shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#064E3B] text-[#F59E0B]">
              <Icon name="bell" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href={`/${locale}/updates`}
                  onClick={dismissAnnouncement}
                  className="rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] hover:bg-[#064E3B]/20 dark:text-[#34D399]"
                >
                  {isEn
                    ? `What’s New${recentCount > 1 ? ` (${recentCount})` : ''}`
                    : `Nouveautés${recentCount > 1 ? ` (${recentCount})` : ''}`}
                </Link>
                <button
                  type="button"
                  onClick={dismissAnnouncement}
                  aria-label="Fermer"
                  className="text-xs font-bold text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]"
                >
                  ✕
                </button>
              </div>
              <Link
                href={`/${locale}/updates`}
                onClick={dismissAnnouncement}
                className="block space-y-0.5"
              >
                <p className="text-xs font-black text-[#0B1F17] hover:text-[#064E3B] dark:text-white dark:hover:text-[#34D399]">
                  {isEn ? announcement.titleEn : announcement.titleFr}
                </p>
                <p className="line-clamp-2 text-[11px] leading-snug text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn ? announcement.bodyEn : announcement.bodyFr}
                </p>
                <span className="inline-block pt-0.5 text-[11px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  {isEn ? 'See all updates →' : 'Voir toutes les nouveautés →'}
                </span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. Stacked Smart Web Notification Activation Card — never overlaps card 1 */}
      {showPrompt ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={isEn ? 'Enable notifications' : 'Activer les notifications'}
          className="pointer-events-auto overflow-hidden rounded-2xl border border-[#064E3B]/30 bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]"
        >
          <div className="h-1 w-full bg-[#064E3B]" />
          <div className="space-y-3 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#064E3B] text-[#F59E0B]">
                <Icon name="bell" className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {isEn ? 'Stay updated in real time' : 'Restez informé en temps réel'}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn
                    ? 'Enable notifications for new platform features, quote replies, and account alerts.'
                    : 'Activez les notifications pour suivre les nouveautés, réponses à vos devis et alertes de votre compte.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void activateNotifications()}
                className="flex-1 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
              >
                {isEn ? 'Enable notifications' : 'Activer les notifications'}
              </button>
              <button
                type="button"
                onClick={dismissPromptLater}
                className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs font-bold text-[#5F6E66] hover:bg-[#F3F5EE] dark:border-[#223D32] dark:text-[#8FA49A]"
              >
                {isEn ? 'Later' : 'Plus tard'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
