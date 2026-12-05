import { Linking, Platform } from 'react-native';

const ALLOW_CLEARTEXT_HTTP = process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP === '1';

const ALLOWED_SCHEMES = new Set([
  'https:',
  'otpauth:',
  'baidumap:',
  'iosamap:',
  'androidamap:',
  'maps:',
  'geo:'
]);

const DEV_HTTP_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2', '172.20.10.2']);

/**
 * Validates an external URL against a strict scheme allowlist before calling Linking.openURL.
 * Blocks javascript:, file:, data:, and unintended deep-link/tel injection.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  try {
    const parsed = new URL(trimmed);
    const scheme = parsed.protocol.toLowerCase();
    if (ALLOWED_SCHEMES.has(scheme)) {
      return true;
    }
    if (scheme === 'http:') {
      const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
      if (isDev || ALLOW_CLEARTEXT_HTTP || Platform.OS === 'web') {
        return DEV_HTTP_HOSTS.has(parsed.hostname.toLowerCase());
      }
      return false;
    }
    return false;
  } catch {
    return false;
  }
}

export async function openSafeExternalUrl(rawUrl: string): Promise<boolean> {
  if (!isSafeExternalUrl(rawUrl)) {
    return false;
  }
  try {
    await Linking.openURL(rawUrl.trim());
    return true;
  } catch {
    return false;
  }
}
