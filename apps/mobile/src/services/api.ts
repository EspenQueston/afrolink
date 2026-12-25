import { Platform } from 'react-native';
import { expoSecureSessionStorage } from './secure-storage';

export const MOBILE_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3100/api/v1'
).replace(/\/+$/, '');

// All mobile traffic goes through the AfroLink API (/api/v1) only.
// The app never talks to Supabase directly (see docs/adr/0003-backend-strategy.md),
// so the backend or its hosting can change without shipping a new binary.

const SESSION_COOKIE_STORE_KEY = 'afrolink_mobile_session_cookie';
/** Supabase refresh token (rotates on every use), kept in the encrypted native keystore only. */
const REFRESH_TOKEN_STORE_KEY = 'afrolink_mobile_refresh_token';
const REQUEST_TIMEOUT_MS = 8000;
const ALLOW_CLEARTEXT_HTTP = process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP === '1';

function assertTransportSecurity(): void {
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  if (Platform.OS === 'web' || isDev || ALLOW_CLEARTEXT_HTTP) return;
  if (MOBILE_API_BASE_URL.startsWith('http://')) {
    throw new Error('Insecure HTTP API endpoint blocked in production build. Configure HTTPS.');
  }
}

function makeMobileIdempotencyKey(prefix: string): string {
  const rand = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function rawRequest<T>(
  path: string,
  options: { method?: Method; body?: unknown; idempotencyPrefix?: string }
): Promise<{ ok: boolean; status: number; data: T }> {
  assertTransportSecurity();
  const method = options.method ?? 'GET';
  const [storedCookie, refreshToken] =
    Platform.OS === 'web'
      ? [null, null]
      : await Promise.all([
          expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY),
          expoSecureSessionStorage.getItem(REFRESH_TOKEN_STORE_KEY)
        ]);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-AfroLink-Client': 'mobile'
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['Idempotency-Key'] = makeMobileIdempotencyKey(options.idempotencyPrefix ?? 'mob');
  if (storedCookie && Platform.OS !== 'web') headers.Cookie = storedCookie;
  // The refresh token only travels to the auth endpoints that need it.
  if (refreshToken && path.startsWith('/auth/')) headers['X-Refresh-Token'] = refreshToken;

  // Fail fast when the API is unreachable so screens switch to offline mode
  // in seconds instead of waiting for the OS network timeout.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${MOBILE_API_BASE_URL}${path}`, {
      method,
      headers,
      // On web preview (localhost:8081 -> localhost:3100), share the HttpOnly afrolink_session
      // cookie so sign-in, profile, favorites, trips, and quotes stay synchronized with Web.
      credentials: Platform.OS === 'web' ? 'include' : 'omit',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

  const setCookie = res.headers.get('set-cookie') ?? '';
  const sessionMatch = /afrolink_session=([^;,\s]*)/.exec(setCookie);
  if (sessionMatch && Platform.OS !== 'web') {
    if (sessionMatch[1]) {
      await expoSecureSessionStorage.setItem(SESSION_COOKIE_STORE_KEY, `afrolink_session=${sessionMatch[1]}`);
    } else {
      await expoSecureSessionStorage.removeItem(SESSION_COOKIE_STORE_KEY);
    }
  }

  const text = await res.text();
  let data = {} as T;
  try {
    data = (text ? JSON.parse(text) : {}) as T;
  } catch {
    data = {} as T;
  }
  const rotated = (data as { refreshToken?: unknown })?.refreshToken;
  // Never store refresh tokens in browser localStorage on web — rely exclusively on HttpOnly cookies.
  if (Platform.OS !== 'web' && typeof rotated === 'string' && rotated.length > 0) {
    await expoSecureSessionStorage.setItem(REFRESH_TOKEN_STORE_KEY, rotated);
  }
  return { ok: res.ok, status: res.status, data };
}

let refreshing: Promise<boolean> | null = null;

/** Renews the 24 h app session with the stored refresh token (keeps people signed in). */
export async function refreshMobileSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const token = await expoSecureSessionStorage.getItem(REFRESH_TOKEN_STORE_KEY);
    if (!token) return false;
    try {
      const res = await rawRequest('/auth/refresh', { method: 'POST', body: { refreshToken: token }, idempotencyPrefix: 'mob-refresh' });
      if (!res.ok && (res.status === 401 || res.status === 403)) await clearMobileSessionCookie();
      return res.ok;
    } catch {
      return false;
    }
  })();
  try {
    return await refreshing;
  } finally {
    refreshing = null;
  }
}

export async function mobileApiRequest<T>(
  path: string,
  options: { method?: Method; body?: unknown; idempotencyPrefix?: string } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const first = await rawRequest<T>(path, options);
  // Expired app session: renew silently once, then retry the original request.
  if (first.status === 401 && !path.startsWith('/auth/')) {
    const renewed = await refreshMobileSession();
    if (renewed) return rawRequest<T>(path, options);
  }
  return first;
}

export async function hasStoredSession(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return Boolean(await expoSecureSessionStorage.getItem(REFRESH_TOKEN_STORE_KEY)) ||
    Boolean(await expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY));
}

export async function clearMobileSessionCookie(): Promise<void> {
  await Promise.all([
    expoSecureSessionStorage.removeItem(SESSION_COOKIE_STORE_KEY),
    expoSecureSessionStorage.removeItem(REFRESH_TOKEN_STORE_KEY)
  ]);
}

export async function mobileUploadPartnerFile(params: {
  uri: string;
  mimeType?: string;
  fileName?: string;
  purpose: 'kyb_license' | 'kyb_office' | 'wechat_qr' | 'listing_photo' | 'logo';
}): Promise<{ ok: boolean; url?: string; message?: string }> {
  assertTransportSecurity();
  const storedCookie =
    Platform.OS === 'web'
      ? null
      : await expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY);
  const fd = new FormData();
  const type = params.mimeType ?? 'image/jpeg';
  const name = params.fileName ?? `${params.purpose}.jpg`;
  if (Platform.OS === 'web') {
    const blob = await (await fetch(params.uri)).blob();
    fd.append('file', new File([blob], name, { type }));
  } else {
    fd.append('file', { uri: params.uri, type, name } as unknown as Blob);
  }
  fd.append('purpose', params.purpose);

  const headers: Record<string, string> = { 'X-AfroLink-Client': 'mobile' };
  if (storedCookie) headers.Cookie = storedCookie;

  const res = await fetch(`${MOBILE_API_BASE_URL}/partner/upload`, {
    method: 'POST',
    headers,
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    body: fd
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  return { ok: res.ok, url: data.url, message: data.message };
}

export function resolveMobileAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = MOBILE_API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

export async function mobileUploadPaymentProof(params: {
  uri: string;
  mimeType?: string;
  fileName?: string;
}): Promise<{ ok: boolean; url?: string; message?: string }> {
  const fd = new FormData();
  const type = params.mimeType ?? 'image/jpeg';
  const name = params.fileName ?? 'payment-proof.jpg';
  if (Platform.OS === 'web') {
    const blob = await fetch(params.uri).then((r) => r.blob());
    fd.append('file', new File([blob], name, { type }));
  } else {
    fd.append('file', {
      uri: params.uri,
      name,
      type
    } as unknown as Blob);
  }
  const res = await fetch(`${MOBILE_API_BASE_URL}/partner/payment-proof`, {
    method: 'POST',
    headers: { 'X-AfroLink-Client': 'mobile' },
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    body: fd
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  return { ok: res.ok, url: data.url, message: data.message };
}

export async function mobileUploadChatMedia(params: {
  uri: string;
  mimeType?: string;
  fileName?: string;
}): Promise<{
  ok: boolean;
  url?: string;
  mime?: string;
  sizeBytes?: number;
  kind?: 'image' | 'video';
  message?: string;
}> {
  assertTransportSecurity();
  const storedCookie =
    Platform.OS === 'web'
      ? null
      : await expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY);
  const fd = new FormData();
  const type = params.mimeType ?? 'image/jpeg';
  const name = params.fileName ?? (type.startsWith('video/') ? 'chat-video.mp4' : 'chat-photo.jpg');
  if (Platform.OS === 'web') {
    const blob = await fetch(params.uri).then((r) => r.blob());
    fd.append('file', new File([blob], name, { type }));
  } else {
    fd.append('file', { uri: params.uri, name, type } as unknown as Blob);
  }
  const headers: Record<string, string> = { 'X-AfroLink-Client': 'mobile' };
  if (storedCookie) headers.Cookie = storedCookie;

  const res = await fetch(`${MOBILE_API_BASE_URL}/chat/media`, {
    method: 'POST',
    headers,
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    body: fd
  });
  const data = (await res.json().catch(() => ({}))) as {
    url?: string;
    mime?: string;
    sizeBytes?: number;
    kind?: 'image' | 'video';
    message?: string;
  };
  return { ok: res.ok, ...data };
}

export async function mobileUploadKybDocument(params: {
  uri: string;
  documentType: 'business_license' | 'representative_id' | 'storefront_photo';
  mimeType?: string;
  fileName?: string;
}): Promise<{
  ok: boolean;
  storageKey?: string;
  documentType?: 'business_license' | 'representative_id' | 'storefront_photo';
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  byteSize?: number;
  sha256?: string;
  message?: string;
}> {
  assertTransportSecurity();
  const storedCookie =
    Platform.OS === 'web'
      ? null
      : await expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY);
  const fd = new FormData();
  const type = params.mimeType ?? 'image/jpeg';
  const name = params.fileName ?? `${params.documentType}.jpg`;
  fd.append('documentType', params.documentType);
  if (Platform.OS === 'web') {
    const blob = await fetch(params.uri).then((r) => r.blob());
    fd.append('file', new File([blob], name, { type }));
  } else {
    fd.append('file', { uri: params.uri, name, type } as unknown as Blob);
  }
  const headers: Record<string, string> = { 'X-AfroLink-Client': 'mobile' };
  if (storedCookie) headers.Cookie = storedCookie;

  const res = await fetch(`${MOBILE_API_BASE_URL}/claims/upload`, {
    method: 'POST',
    headers,
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
    body: fd
  });
  const data = (await res.json().catch(() => ({}))) as {
    storageKey?: string;
    documentType?: 'business_license' | 'representative_id' | 'storefront_photo';
    mimeType?: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
    byteSize?: number;
    sha256?: string;
    message?: string;
  };
  return { ok: res.ok, ...data };
}
