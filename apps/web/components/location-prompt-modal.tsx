'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { useUserLocation } from '@/components/user-location-provider';

const CHOICE_STORAGE_KEY = 'afrolink_loc_choice_v1';
const CHOICE_COOKIE_NAME = 'afl_loc_pref';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readSavedChoice(): string | null {
  try {
    const ls = window.localStorage.getItem(CHOICE_STORAGE_KEY);
    if (ls) return ls;
  } catch {
    // ignore
  }
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${CHOICE_COOKIE_NAME}=([^;]*)`));
    return match ? decodeURIComponent(match[1] ?? '') : null;
  } catch {
    return null;
  }
}

function writeSavedChoice(choice: 'disabled' | null): void {
  try {
    if (choice) {
      window.localStorage.setItem(CHOICE_STORAGE_KEY, choice);
    } else {
      window.localStorage.removeItem(CHOICE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  try {
    if (choice) {
      document.cookie = `${CHOICE_COOKIE_NAME}=${encodeURIComponent(choice)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
    } else {
      document.cookie = `${CHOICE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
  } catch {
    // ignore
  }
}

/**
 * Location prompt popup on Web & PWA (desktop & mobile):
 * - Appears once on first visit when no location or previous choice is stored.
 * - Remembers the user's decision (GPS enabled, city chosen, or declined) persistently
 *   in localStorage + cookie across reloads and sessions.
 * - Strictly single-shot foreground geolocation (never watchPosition).
 */
export function LocationPromptModal({ locale }: { locale: PublicLocale }) {
  const isEn = locale === 'en';
  const pathname = usePathname();
  const { location, hydrated, status, errorMessage, locateMe, setPresetCity } = useUserLocation();
  const [open, setOpen] = useState(false);
  const [locationOffDetected, setLocationOffDetected] = useState(false);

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

  // Automatically close and clear any previous "disabled" choice once user sets a location
  useEffect(() => {
    if (location) {
      setOpen(false);
      writeSavedChoice(null);
    }
  }, [location]);

  // First-enter auto popup ONLY if the user has never chosen a location or declined before
  useEffect(() => {
    if (!hydrated || location || isAuthOrLegalRoute) return;
    if (readSavedChoice() === 'disabled') return;

    const timer = window.setTimeout(() => {
      setOpen(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [hydrated, location, isAuthOrLegalRoute]);

  const handleDismiss = useCallback(() => {
    writeSavedChoice('disabled');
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
