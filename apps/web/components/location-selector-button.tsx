'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { formatCoordinatePair } from '@afrolink/utils';
import { useUserLocation } from '@/components/user-location-provider';

/**
 * Interactive Current-Location selector button & popover.
 * Lets users detect their real GPS position (single-shot) or choose a Guangdong anchor
 * so distances to every market, hotel, freight forwarder, and restaurant calculate live.
 */
export function LocationSelectorButton({
  locale,
  compact = false,
  align = 'right'
}: {
  locale: PublicLocale;
  compact?: boolean;
  align?: 'left' | 'right';
}) {
  const isEn = locale === 'en';
  const { location, status, errorMessage, locateMe, setPresetCity, clearLocation } = useUserLocation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const shortActiveLabel =
    status === 'locating'
      ? isEn
        ? 'GPS…'
        : 'GPS…'
      : location
        ? location.label.replace(/\s*\([^)]*\)/g, '').replace(/^Près de |^Near /, '')
        : isEn
          ? 'Location'
          : 'Position';

  return (
    <div ref={rootRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={isEn ? 'Current location' : 'Ma localisation actuelle'}
        title={location ? location.label : isEn ? 'Current location' : 'Ma localisation actuelle'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition ${
          compact ? 'h-9 w-9 sm:h-auto sm:w-auto sm:px-2.5 sm:py-1.5' : 'px-3 py-2'
        } ${
          location
            ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-[#34D399] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
            : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]'
        }`}
      >
        <Icon
          name="pin"
          className={`h-3.5 w-3.5 shrink-0 ${
            location ? 'text-[#F59E0B]' : 'text-[#064E3B] dark:text-[#34D399]'
          }`}
        />
        <span className={`${compact ? 'hidden max-w-[78px] truncate sm:inline' : 'max-w-[120px] truncate'}`}>
          {shortActiveLabel}
        </span>
        <span className={`${compact ? 'hidden text-[10px] opacity-65 sm:inline' : 'text-[10px] opacity-65'}`}>
          {open ? '▴' : '▾'}
        </span>
      </button>

      {open ? (
        <>
          {/* Mobile backdrop so closing by tapping outside feels natural */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 bg-[#0B1F17]/40 backdrop-blur-[1px] sm:hidden"
          />
          <div
            className={`fixed inset-x-3 top-16 z-40 mx-auto max-w-sm space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119] sm:absolute sm:inset-x-auto sm:top-11 sm:mx-0 sm:w-72 sm:max-w-none sm:p-3.5 ${
              align === 'right' ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-[#0B1F17] dark:text-white">
                {isEn ? 'Current location' : 'Ma localisation actuelle'}
              </p>
              <div className="flex items-center gap-2">
                {location ? (
                  <button
                    type="button"
                    onClick={() => {
                      clearLocation();
                      setOpen(false);
                    }}
                    className="text-[11px] font-bold text-[#5F6E66] hover:text-red-600 dark:text-[#8FA49A]"
                  >
                    {isEn ? 'Clear' : 'Effacer'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={isEn ? 'Close' : 'Fermer'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#12271F] dark:text-white sm:hidden"
                >
                  <Icon name="x" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {location ? (
              <div className="rounded-xl border border-[#064E3B]/25 bg-[#ECFDF5]/70 px-3 py-2 text-[11px] dark:border-emerald-800 dark:bg-emerald-950/40">
                <p className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  {location.source === 'gps' ? 'GPS' : isEn ? 'Reference hub' : 'Point de repère'} ·{' '}
                  {location.label}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[#4B5B53] dark:text-[#C2D1C9]">
                  {formatCoordinatePair({ lat: location.lat, lng: location.lng })}
                  {location.accuracyMeters ? ` (±${location.accuracyMeters} m)` : ''}
                </p>
              </div>
            ) : null}

            <button
              type="button"
              disabled={status === 'locating'}
              onClick={() => {
                void locateMe(locale).then((res) => {
                  if (res) setOpen(false);
                });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-60"
            >
              <Icon name="compass" className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>
                {status === 'locating'
                  ? isEn
                    ? 'Detecting GPS…'
                    : 'Détection GPS…'
                  : isEn
                    ? 'Use my current GPS'
                    : 'Utiliser ma position GPS'}
              </span>
            </button>

            {errorMessage ? (
              <p className="rounded-xl bg-red-50 px-2.5 py-2 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {errorMessage}
              </p>
            ) : null}

            <div className="space-y-1.5 border-t border-[#E2E7DC] pt-2.5 dark:border-[#223D32]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Or measure from a Guangdong hub' : 'Ou mesurer depuis une ville'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {GUANGDONG_CITIES.map((city) => (
                  <button
                    key={city.code}
                    type="button"
                    onClick={() => {
                      setPresetCity(city.code);
                      setOpen(false);
                    }}
                    className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-1.5 text-left text-[11px] font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
                  >
                    {city.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
