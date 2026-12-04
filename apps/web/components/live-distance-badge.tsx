'use client';

import React from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { estimateTravelLabel, formatDistanceLabel, type GeoPoint } from '@afrolink/utils';
import { useUserLocation } from '@/components/user-location-provider';

/**
 * Live distance badge that automatically calculates and displays the exact Haversine
 * distance from the user's current position to any market, hotel, or place.
 */
export function LiveDistanceBadge({
  coords,
  locale,
  showTravelTime = false,
  promptWhenUnset = false,
  className = ''
}: {
  coords: GeoPoint | null | undefined;
  locale: PublicLocale;
  showTravelTime?: boolean;
  promptWhenUnset?: boolean;
  className?: string;
}) {
  const isEn = locale === 'en';
  const { location, status, locateMe, distanceTo } = useUserLocation();
  const meters = distanceTo(coords);

  if (meters === null) {
    if (!promptWhenUnset) return null;
    return (
      <button
        type="button"
        disabled={status === 'locating'}
        onClick={() => void locateMe(locale)}
        className={`inline-flex items-center gap-1 rounded-full border border-[#064E3B]/30 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#34D399]/40 dark:bg-[#064E3B]/35 dark:text-[#34D399] ${className}`}
      >
        <Icon name="pin" className="h-3 w-3 text-[#F59E0B]" />
        <span>
          {status === 'locating'
            ? isEn
              ? 'Locating…'
              : 'Localisation…'
            : isEn
              ? 'Distance from me'
              : 'Ma distance'}
        </span>
      </button>
    );
  }

  const distLabel = formatDistanceLabel(meters, locale);
  const travel = showTravelTime ? estimateTravelLabel(meters, locale) : null;

  return (
    <span
      title={location ? `${location.label}` : undefined}
      className={`inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm ${className}`}
    >
      <Icon name="pin" className="h-2.5 w-2.5 shrink-0 text-[#F59E0B]" />
      <span>{distLabel}</span>
      {travel ? <span className="text-[#F59E0B]">· {travel}</span> : null}
    </span>
  );
}
