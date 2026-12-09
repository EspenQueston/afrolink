import { Alert, Platform } from 'react-native';
import {
  buildExternalMapLinks,
  EXTERNAL_MAP_APPS,
  getPreferredMapUrl,
  isPreferredMapApp,
  type PreferredMapApp
} from '@afrolink/domain';
import type { GeoPoint } from '@afrolink/utils';
import { openSafeExternalUrl } from './safe-links';
import { expoSecureSessionStorage } from './secure-storage';

const PREFERRED_MAP_KEY = 'afrolink_preferred_map_app';

export async function getStoredMobileMapApp(): Promise<PreferredMapApp | null> {
  const raw = await expoSecureSessionStorage.getItem(PREFERRED_MAP_KEY);
  return isPreferredMapApp(raw) ? raw : null;
}

export async function setStoredMobileMapApp(app: PreferredMapApp): Promise<void> {
  await expoSecureSessionStorage.setItem(PREFERRED_MAP_KEY, app);
}

export function getMapAppShortLabel(app: PreferredMapApp | null): string {
  const id = app ?? (Platform.OS === 'ios' ? 'apple' : 'amap');
  return EXTERNAL_MAP_APPS.find((m) => m.id === id)?.shortLabel ?? 'Amap';
}

export interface AddressMapTarget {
  name: string;
  addressZh: string;
  wgs84?: GeoPoint;
  gcj02?: GeoPoint | null;
}

/**
 * Opens an address in the user's preferred Maps app (Amap, Baidu Maps, Apple Maps, Google Maps).
 * If no default is saved yet (or `forcePicker` is true), shows a native picker and remembers the choice.
 */
export async function openAddressInPreferredMap(
  target: AddressMapTarget,
  locale: 'fr' | 'en' | 'zh-CN' = 'fr',
  options?: { forcePicker?: boolean; onPreferredChange?: (app: PreferredMapApp) => void }
): Promise<void> {
  const fallbackPoint: GeoPoint = target.wgs84 ?? target.gcj02 ?? { lat: 23.1291, lng: 113.2644 };
  const links = buildExternalMapLinks({
    name: target.name,
    addressZh: target.addressZh,
    wgs84: fallbackPoint,
    gcj02: target.gcj02
  });

  const stored = await getStoredMobileMapApp();
  if (stored && !options?.forcePicker) {
    await openSafeExternalUrl(getPreferredMapUrl(links, stored));
    return;
  }

  const isEn = locale === 'en';
  if (Platform.OS === 'web') {
    await openSafeExternalUrl(getPreferredMapUrl(links, 'amap'));
    return;
  }
  Alert.alert(
    isEn ? 'Open address in Maps' : 'Ouvrir l’adresse dans',
    `${target.name}\n${target.addressZh}`,
    [
      ...EXTERNAL_MAP_APPS.map((app) => ({
        text: app.label,
        onPress: () => {
          void setStoredMobileMapApp(app.id);
          options?.onPreferredChange?.(app.id);
          void openSafeExternalUrl(getPreferredMapUrl(links, app.id));
        }
      })),
      { text: isEn ? 'Cancel' : 'Annuler', style: 'cancel' as const }
    ]
  );
}
