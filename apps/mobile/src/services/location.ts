import * as Location from 'expo-location';
import { GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import {
  approximateDistanceMeters,
  formatCoordinatePair,
  type GeoPoint
} from '@afrolink/utils';

export interface MobileUserLocation {
  lat: number;
  lng: number;
  accuracyMeters?: number | null;
  label: string;
  source: 'gps' | 'preset';
  updatedAt: string;
}

function resolveLabel(point: GeoPoint, locale: 'fr' | 'en'): string {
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

/**
 * Single-shot foreground GPS detection (privacy compliant — never continuous tracking).
 */
export async function detectMobileCurrentLocation(
  locale: 'fr' | 'en' = 'fr'
): Promise<{ ok: true; location: MobileUserLocation } | { ok: false; message: string }> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        message:
          locale === 'en'
            ? 'Location permission denied. Enable GPS in Settings.'
            : 'Accès GPS refusé. Autorisez la localisation dans les réglages.'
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
