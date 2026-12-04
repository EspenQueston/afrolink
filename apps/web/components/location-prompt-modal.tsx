'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { useUserLocation } from '@/components/user-location-provider';

const DISMISS_STORAGE_KEY = 'afrolink_loc_prompt_dismissed_at';
/** Re-prompt after 7 minutes of active browsing/scrolling without enabling location. */
export const LOCATION_REPROMPT_MS = 7 * 60 * 1000;

/**
 * Automatic location prompt popup on Web (desktop & mobile):
 * 1. Appears automatically on first visit when no location is active or browser location is off.
 * 2. If dismissed without enabling location, re-appears automatically after 7 minutes of scrolling.
 * Strictly single-shot foreground geolocation (never watchPosition).
 */
export function LocationPromptModal({ locale }: { locale: PublicLocale }) {
  const isEn = locale === 'en';
  const pathname = usePathname();
  const { location, hydrated, status, errorMessage, locateMe, setPresetCity } = useUserLocation();
  const [open, setOpen] = useState(false);
  const [locationOffDetected, setLocationOffDetected] = useState(false);
  const scrolledSinceDismissRef = useRef(false);
  const dismissedAtRef = useRef<number | null>(null);

  const isAuthOrLegalRoute = Boolean(
    pathname?.includes('/auth/') || pathname?.includes('/legal/') || pathname?.includes('/consent')
  );

  // Check browser geolocation permission state (detects when location is turned off / denied)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    void navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((perm) => {
        if (!active) return;
        const sync = () => {
          if (!active) return;
          setLocationOffDetected(perm.state === 'denied' || perm.state === 'prompt');
        };
        sync();
        perm.onchange = sync;
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Automatically close once user has an active location
  useEffect(() => {
    if (location) {
      setOpen(false);
      dismissedAtRef.current = null;
      scrolledSinceDismissRef.current = false;
      try {
        window.sessionStorage.removeItem(DISMISS_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, [location]);

  // First-enter auto popup when location is unset/off
  useEffect(() => {
    if (!hydrated || location || isAuthOrLegalRoute) return;

    let storedDismiss: number | null = null;
    try {
      const raw = window.sessionStorage.getItem(DISMISS_STORAGE_KEY);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) storedDismiss = parsed;
      }
    } catch {
      // ignore
    }

    dismissedAtRef.current = storedDismiss;

    // First entry (never dismissed in this session) OR 7+ min already elapsed since last dismiss
    if (!storedDismiss || Date.now() - storedDismiss >= LOCATION_REPROMPT_MS) {
      const timer = window.setTimeout(() => {
        setOpen(true);
      }, 650);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [hydrated, location, isAuthOrLegalRoute]);

  // 7-minute scrolling re-prompt monitor when user dismissed without enabling location
  useEffect(() => {
    if (!hydrated || location || open || isAuthOrLegalRoute) return;

    const checkAndReopen = () => {
      const dismissedAt = dismissedAtRef.current;
      if (!dismissedAt) return;
      if (Date.now() - dismissedAt >= LOCATION_REPROMPT_MS && scrolledSinceDismissRef.current) {
        scrolledSinceDismissRef.current = false;
        setOpen(true);
      }
    };

    const onScroll = () => {
      scrolledSinceDismissRef.current = true;
      checkAndReopen();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    const interval = window.setInterval(checkAndReopen, 15_000);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearInterval(interval);
    };
  }, [hydrated, location, open, isAuthOrLegalRoute]);

  const handleDismiss = useCallback(() => {
    const now = Date.now();
    dismissedAtRef.current = now;
    scrolledSinceDismissRef.current = false;
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, String(now));
    } catch {
      // ignore
    }
    setOpen(false);
  }, []);

  if (!open || location) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Enable your location' : 'Activer votre localisation'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1F17]/60 p-3 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="afl-animate-in w-full max-w-sm space-y-4 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-5 shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#064E3B] text-[#F59E0B] shadow-sm">
              <Icon name="pin" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#0B1F17] dark:text-white sm:text-base">
                {isEn ? 'Your current location' : 'Votre localisation actuelle'}
              </h2>
              <p className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                {locationOffDetected && status === 'denied'
                  ? isEn
                    ? 'Location is currently off.'
                    : 'Votre position GPS est désactivée.'
                  : isEn
                    ? 'See exact distance to all markets, hotels & services.'
                    : 'Affichez la distance exacte vers chaque marché, hôtel et lieu.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={isEn ? 'Close' : 'Fermer'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3F5EE] text-[#0B1F17] transition hover:bg-[#E2E7DC] dark:bg-[#12271F] dark:text-white"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={status === 'locating'}
          onClick={() => {
            void locateMe(locale).then((res) => {
              if (res) setOpen(false);
            });
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] disabled:opacity-60 sm:text-sm"
        >
          <Icon name="compass" className="h-4 w-4 text-[#F59E0B]" />
          <span>
            {status === 'locating'
              ? isEn
                ? 'Detecting GPS…'
                : 'Détection GPS…'
              : isEn
                ? 'Use my current GPS'
                : 'Activer ma position GPS'}
          </span>
        </button>

        {errorMessage ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {errorMessage}
          </p>
        ) : null}

        <div className="space-y-2 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Or start from a Guangdong city' : 'Ou choisir une ville du Guangdong'}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {GUANGDONG_CITIES.map((city) => (
              <button
                key={city.code}
                type="button"
                onClick={() => {
                  setPresetCity(city.code);
                  setOpen(false);
                }}
                className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/80 px-2 py-2 text-center text-[11px] font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              >
                {city.name}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="w-full py-1 text-center text-xs font-bold text-[#5F6E66] transition hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white"
        >
          {isEn ? 'Later' : 'Plus tard'}
        </button>
      </div>
    </div>
  );
}
