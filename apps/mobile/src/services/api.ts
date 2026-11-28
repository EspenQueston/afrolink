import { expoSecureSessionStorage } from './secure-storage';

export const MOBILE_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api/v1'
).replace(/\/+$/, '');

// All mobile traffic goes through the AfroLink API (/api/v1) only.
// The app never talks to Supabase directly (see docs/adr/0003-backend-strategy.md),
// so the backend or its hosting can change without shipping a new binary.

const SESSION_COOKIE_STORE_KEY = 'afrolink_mobile_session_cookie';
const REQUEST_TIMEOUT_MS = 8000;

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

  // Fail fast when the API is unreachable so screens switch to offline mode
  // in seconds instead of waiting for the OS network timeout.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${MOBILE_API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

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
