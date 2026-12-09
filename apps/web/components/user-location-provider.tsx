'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GUANGDONG_CITIES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import {
  approximateDistanceMeters,
  formatCoordinatePair,
  type GeoPoint
} from '@afrolink/utils';

export interface UserLocationState {
  lat: number;
  lng: number;
  accuracyMeters?: number | null;
  label: string;
  source: 'gps' | 'preset';
  updatedAt: string;
}

export type LocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'error';

interface UserLocationContextValue {
  location: UserLocationState | null;
  hydrated: boolean;
  status: LocationStatus;
  errorMessage: string | null;
  locateMe: (locale?: string) => Promise<UserLocationState | null>;
  setPresetCity: (cityCode: GuangdongCityKey) => void;
  clearLocation: () => void;
  distanceTo: (point: GeoPoint | null | undefined) => number | null;
}

const STORAGE_KEY = 'afrolink_user_location_v1';

const UserLocationContext = createContext<UserLocationContextValue>({
  location: null,
  hydrated: false,
  status: 'idle',
  errorMessage: null,
  locateMe: async () => null,
  setPresetCity: () => {},
  clearLocation: () => {},
  distanceTo: () => null
});

function resolveLocationLabel(point: GeoPoint, locale: 'fr' | 'en'): string {
  let nearestName: string | null = null;
  let nearestDist = Infinity;
  for (const city of GUANGDONG_CITIES) {
    const d = approximateDistanceMeters(point, city.center);
    if (d < nearestDist) {
      nearestDist = d;
      nearestName = city.name;
    }
  }
  if (nearestName && nearestDist <= 65_000) {
    return `${locale === 'en' ? 'Near' : 'Près de'} ${nearestName}`;
  }
  return formatCoordinatePair(point);
}

export function UserLocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<UserLocationState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserLocationState>;
        if (
          typeof parsed.lat === 'number' &&
          typeof parsed.lng === 'number' &&
          Number.isFinite(parsed.lat) &&
          Number.isFinite(parsed.lng) &&
          typeof parsed.label === 'string'
        ) {
          setLocation({
            lat: parsed.lat,
            lng: parsed.lng,
            accuracyMeters: typeof parsed.accuracyMeters === 'number' ? parsed.accuracyMeters : null,
            label: parsed.label,
            source: parsed.source === 'preset' ? 'preset' : 'gps',
            updatedAt: parsed.updatedAt ?? new Date().toISOString()
          });
          setStatus('ready');
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = useCallback((next: UserLocationState | null) => {
    setLocation(next);
    try {
      if (next) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Non-blocking storage error
    }
  }, []);

  const locateMe = useCallback(
    async (locale: string = 'fr'): Promise<UserLocationState | null> => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setStatus('error');
        setErrorMessage(
          locale === 'en'
            ? 'Geolocation is not supported by this browser.'
            : 'La géolocalisation n’est pas supportée par ce navigateur.'
        );
        return null;
      }

      setStatus('locating');
      setErrorMessage(null);

      // Single-shot foreground geolocation only (privacy compliant — never continuous tracking).
      return new Promise<UserLocationState | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const point: GeoPoint = {
              lat: Number(pos.coords.latitude.toFixed(6)),
              lng: Number(pos.coords.longitude.toFixed(6))
            };
            const next: UserLocationState = {
              lat: point.lat,
              lng: point.lng,
              accuracyMeters: Number.isFinite(pos.coords.accuracy)
                ? Math.round(pos.coords.accuracy)
                : null,
              label: resolveLocationLabel(point, locale === 'en' ? 'en' : 'fr'),
              source: 'gps',
              updatedAt: new Date().toISOString()
            };
            persist(next);
            setStatus('ready');
            setErrorMessage(null);
            resolve(next);
          },
          (err) => {
            if (err.code === err.PERMISSION_DENIED) {
              setStatus('denied');
              setErrorMessage(
                locale === 'en'
                  ? 'Location permission denied. Allow GPS or choose a Guangdong hub below.'
                  : 'Accès GPS refusé. Autorisez la position ou choisissez une ville du Guangdong.'
              );
            } else {
              setStatus('error');
              setErrorMessage(
                locale === 'en'
                  ? 'Unable to determine GPS position right now.'
                  : 'Impossible de détecter votre position GPS pour le moment.'
              );
            }
            resolve(null);
          },
          {
            enableHighAccuracy: true,
            timeout: 10_000,
            maximumAge: 60_000
          }
        );
      });
    },
    [persist]
  );

  const setPresetCity = useCallback(
    (cityCode: GuangdongCityKey) => {
      const city = GUANGDONG_CITIES.find((c) => c.code === cityCode);
      if (!city) return;
      const next: UserLocationState = {
        lat: city.center.lat,
        lng: city.center.lng,
        accuracyMeters: null,
        label: `${city.name} (${city.zhName})`,
        source: 'preset',
        updatedAt: new Date().toISOString()
      };
      persist(next);
      setStatus('ready');
      setErrorMessage(null);
    },
    [persist]
  );

  const clearLocation = useCallback(() => {
    persist(null);
    setStatus('idle');
    setErrorMessage(null);
  }, [persist]);

  const distanceTo = useCallback(
    (point: GeoPoint | null | undefined): number | null => {
      if (!location || !point) return null;
      if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return null;
      return approximateDistanceMeters({ lat: location.lat, lng: location.lng }, point);
    },
    [location]
  );

  const value = useMemo<UserLocationContextValue>(
    () => ({
      location,
      hydrated,
      status,
      errorMessage,
      locateMe,
      setPresetCity,
      clearLocation,
      distanceTo
    }),
    [location, hydrated, status, errorMessage, locateMe, setPresetCity, clearLocation, distanceTo]
  );

  return <UserLocationContext.Provider value={value}>{children}</UserLocationContext.Provider>;
}

export function useUserLocation() {
  return useContext(UserLocationContext);
}
