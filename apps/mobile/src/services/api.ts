import { expoSecureSessionStorage } from './secure-storage';

export const MOBILE_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3100/api/v1'
).replace(/\/+$/, '');

export const MOBILE_SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://ydrdrbovovvhigbbxwqt.supabase.co';

const SESSION_COOKIE_STORE_KEY = 'afrolink_mobile_session_cookie';

function makeMobileIdempotencyKey(prefix: string): string {
  const rand = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export async function mobileApiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    idempotencyPrefix?: string;
  } = {}
): Promise<{ ok: boolean; status: number; data: T }> {
  const method = options.method ?? 'GET';
  const storedCookie = await expoSecureSessionStorage.getItem(SESSION_COOKIE_STORE_KEY);
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET') {
    headers['Idempotency-Key'] = makeMobileIdempotencyKey(options.idempotencyPrefix ?? 'mob');
  }
  if (storedCookie) {
    headers.Cookie = storedCookie;
  }

  const res = await fetch(`${MOBILE_API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const setCookie = res.headers.get('set-cookie');
  if (setCookie && setCookie.includes('afrolink_session=')) {
    const tokenPart = setCookie.split(';')[0]?.trim();
    if (tokenPart) {
      await expoSecureSessionStorage.setItem(SESSION_COOKIE_STORE_KEY, tokenPart);
    }
  }

  const text = await res.text();
  const data = (text ? JSON.parse(text) : {}) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function clearMobileSessionCookie(): Promise<void> {
  await expoSecureSessionStorage.removeItem(SESSION_COOKIE_STORE_KEY);
}
