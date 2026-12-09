import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import {
  approximateDistanceMeters,
  formatCoordinatePair,
  type GeoPoint
} from '@afrolink/utils';
import { expoSecureSessionStorage } from './secure-storage';

const LOCATION_PREF_STORE_KEY = 'afrolink_mobile_location_pref_v1';

export interface SavedMobileLocationPref {
  choice: 'gps' | 'preset' | 'disabled';
  location?: MobileUserLocation | null;
  updatedAt: string;
}

export async function loadSavedMobileLocationPref(): Promise<SavedMobileLocationPref | null> {
  try {
    const raw = await expoSecureSessionStorage.getItem(LOCATION_PREF_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMobileLocationPref>;
    if (parsed.choice === 'gps' || parsed.choice === 'preset' || parsed.choice === 'disabled') {
      return {
        choice: parsed.choice,
        location: parsed.location ?? null,
        updatedAt: parsed.updatedAt ?? new Date().toISOString()
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveMobileLocationPref(
  pref: SavedMobileLocationPref | null
): Promise<void> {
  try {
    if (!pref) {
      await expoSecureSessionStorage.removeItem(LOCATION_PREF_STORE_KEY);
      return;
    }
    await expoSecureSessionStorage.setItem(LOCATION_PREF_STORE_KEY, JSON.stringify(pref));
  } catch {
    // Non-blocking storage error
  }
}

export async function openDevicePermissionSettings(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Linking.openSettings();
  } catch {
    // ignore if unavailable
  }
}

export interface MobileUserLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number | null;
  label: string;
  source: 'gps' | 'preset';
  updatedAt: string;
}

function resolveLabel(point: GeoPoint, locale: 'fr' | 'en' | 'zh-CN'): string {
  let nearest: string | null = null;
  let nearestDist = Infinity;
  for (const c of GUANGDONG_CITIES) {
    const d = approximateDistanceMeters(point, c.center);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = c.name;
    }
  }
  if (nearest && nearestDist <= 65_000) {
    return `${locale === 'en' ? 'Near' : 'Près de'} ${nearest}`;
  }
  return formatCoordinatePair(point);
}

interface WebGeolocationPosition {
  coords: { latitude: number; longitude: number; accuracy?: number | null };
}
interface WebNavigatorLike {
  geolocation?: {
    getCurrentPosition: (
      success: (pos: WebGeolocationPosition) => void,
      error: () => void,
      options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }
    ) => void;
  };
  permissions?: {
    query: (desc: { name: string }) => Promise<{ state: string }>;
  };
}

function getWebNavigator(): WebNavigatorLike | undefined {
  return (globalThis as { navigator?: WebNavigatorLike }).navigator;
}

/**
 * Single-shot foreground GPS detection (privacy compliant — never continuous tracking).
 */
export async function detectMobileCurrentLocation(
  locale: 'fr' | 'en' | 'zh-CN' = 'fr'
): Promise<
  | { ok: true; location: MobileUserLocation }
  | { ok: false; message: string; canAskAgain?: boolean }
> {
  if (Platform.OS === 'web') {
    const geo = getWebNavigator()?.geolocation;
    if (!geo) {
      return {
        ok: false,
        message:
          locale === 'en'
            ? 'Geolocation is not supported in this browser.'
            : 'La géolocalisation n’est pas disponible sur ce navigateur.'
      };
    }
    return new Promise((resolve) => {
      geo.getCurrentPosition(
        (pos: WebGeolocationPosition) => {
          const point: GeoPoint = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6))
          };
          resolve({
            ok: true,
            location: {
              lat: point.lat,
              lng: point.lng,
              accuracyMeters:
                typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null,
              label: resolveLabel(point, locale),
              source: 'gps',
              updatedAt: new Date().toISOString()
            }
          });
        },
        () => {
          resolve({
            ok: false,
            message:
              locale === 'en'
                ? 'Location permission denied or unavailable. Choose a Guangdong city below.'
                : 'Position GPS refusée ou indisponible. Choisissez une ville du Guangdong ci-dessous.'
          });
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 }
      );
    });
  }
  try {
    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        canAskAgain,
        message:
          locale === 'en'
            ? 'Location permission denied. Enable GPS in your phone settings.'
            : 'Accès GPS refusé. Autorisez la localisation dans les réglages du téléphone.'
      };
    }

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced
    });
    const point: GeoPoint = {
      lat: Number(pos.coords.latitude.toFixed(6)),
      lng: Number(pos.coords.longitude.toFixed(6))
    };
    return {
      ok: true,
      location: {
        lat: point.lat,
        lng: point.lng,
        accuracyMeters:
          typeof pos.coords.accuracy === 'number' ? Math.round(pos.coords.accuracy) : null,
        label: resolveLabel(point, locale),
        source: 'gps',
        updatedAt: new Date().toISOString()
      }
    };
  } catch {
    return {
      ok: false,
      message:
        locale === 'en'
          ? 'Unable to determine GPS position right now.'
          : 'Impossible de détecter votre position GPS actuellement.'
    };
  }
}

export function buildPresetMobileLocation(cityCode: GuangdongCityKey): MobileUserLocation | null {
  const city = GUANGDONG_CITIES.find((c) => c.code === cityCode);
  if (!city) return null;
  return {
    lat: city.center.lat,
    lng: city.center.lng,
    accuracyMeters: null,
    label: `${city.name} (${city.zhName})`,
    source: 'preset',
    updatedAt: new Date().toISOString()
  };
}

/**
 * Checks whether device location services or foreground permission are currently off.
 */
export async function checkMobileLocationOff(): Promise<boolean> {
  if (Platform.OS === 'web') {
    try {
      const perms = getWebNavigator()?.permissions;
      if (!perms) return true;
      const status = await perms.query({ name: 'geolocation' });
      return status.state !== 'granted';
    } catch {
      return true;
    }
  }
  try {
    const [servicesEnabled, perm] = await Promise.all([
      Location.hasServicesEnabledAsync(),
      Location.getForegroundPermissionsAsync()
    ]);
    return !servicesEnabled || perm.status !== 'granted';
  } catch {
    return true;
  }
}

type ScrollListener = () => void;
const scrollListeners = new Set<ScrollListener>();

/** Zero-rerender scroll activity signal used by the 7-minute location re-prompt. */
export function notifyMobileScrollActivity(): void {
  scrollListeners.forEach((fn) => fn());
}

export function subscribeMobileScrollActivity(listener: ScrollListener): () => void {
  scrollListeners.add(listener);
  return () => {
    scrollListeners.delete(listener);
  };
}
