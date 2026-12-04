import type { PublicLocale } from '@afrolink/i18n';

/**
 * Where people get the native app. Override per environment:
 * - NEXT_PUBLIC_ANDROID_APK_URL: direct APK download (works in China without Google Play);
 *   defaults to the EAS builds page of the afrolink project until a hosted APK exists.
 * - NEXT_PUBLIC_PLAY_STORE_URL / NEXT_PUBLIC_APP_STORE_URL: store listings, once published.
 */
export const ANDROID_APK_URL =
  process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() ||
  'https://expo.dev/artifacts/eas/sG2IrUVgGAhmJFHs3Vc43J_omUHxMlR5XDWvJdaDiO0.apk';

export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL?.trim() || null;
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL?.trim() || null;

export function webBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100').replace(/\/+$/, '');
}

/** Entry point of the app experience on the web (PWA start URL). */
export function appHomePath(locale: PublicLocale): string {
  return `/${locale}/app`;
}

/** Platform-aware install page; the desktop QR code points here. */
export function downloadPath(locale: PublicLocale): string {
  return `/${locale}/download`;
}
