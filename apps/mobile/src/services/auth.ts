import { Platform } from 'react-native';
import { mobileApiRequest, refreshMobileSession, clearMobileSessionCookie, hasStoredSession } from './api';
import { useMobileUiStore } from '../store/ui-store';

export interface ApiError {
  code?: string;
  message?: string;
  issues?: { fieldErrors?: Record<string, string[]> };
}

export const WEB_BASE_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3100/api/v1').replace(/\/api\/v1\/?$/, '')).replace(/\/+$/, '');

export function firstFieldErrors(data: ApiError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data.issues?.fieldErrors ?? {})) if (v?.[0]) out[k] = v[0];
  return out;
}

/** Loads /me into the store; returns false when not signed in. */
export async function loadProfile(): Promise<boolean> {
  try {
    const res = await mobileApiRequest<{
      email?: string;
      displayName?: string;
      phoneE164?: string | null;
      countryCode?: string | null;
      avatarUrl?: string | null;
      preferredChannel?: 'whatsapp' | 'wechat' | 'phone' | 'email';
    }>('/me');
    if (!res.ok || !res.data.email) return false;
    useMobileUiStore.getState().setProfile({
      email: res.data.email,
      displayName: res.data.displayName ?? res.data.email,
      phoneE164: res.data.phoneE164 ?? null,
      countryCode: res.data.countryCode ?? null,
      avatarUrl: res.data.avatarUrl ?? null,
      preferredChannel: res.data.preferredChannel ?? 'whatsapp'
    });
    return true;
  } catch {
    return false;
  }
}

/** App start & foreground sync: renew session or pick up shared Web session cookie. */
export async function restoreSession(): Promise<void> {
  const store = useMobileUiStore.getState();
  try {
    if (Platform.OS === 'web') {
      const ok = await loadProfile();
      if (!ok) {
        if (await hasStoredSession()) {
          const renewed = await refreshMobileSession();
          if (renewed && (await loadProfile())) return;
        }
        store.clearSession();
      }
      return;
    }
    if (await hasStoredSession()) {
      const ok = await loadProfile();
      if (!ok && (await refreshMobileSession())) await loadProfile();
    }
  } finally {
    store.setSessionChecked(true);
  }
}

export async function signOut(everywhere = false): Promise<void> {
  try {
    await mobileApiRequest('/auth/session', { method: 'DELETE', body: { everywhere }, idempotencyPrefix: 'mob-signout' });
  } catch {
    // Offline: the local session is cleared anyway.
  }
  await clearMobileSessionCookie();
  useMobileUiStore.getState().clearSession();
}
