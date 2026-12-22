'use client';

export interface AuthResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T & { code?: string; message?: string; issues?: { fieldErrors?: Record<string, string[]> } };
}

function idempotencyKey(prefix = 'web-auth'): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${rand}`;
}

async function rawAuthFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown }
): Promise<AuthResponse<T>> {
  const method = options.method ?? 'POST';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['Idempotency-Key'] = idempotencyKey();
  try {
    const res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    const text = await res.text();
    let data = {} as AuthResponse<T>['data'];
    try {
      data = (text ? JSON.parse(text) : {}) as AuthResponse<T>['data'];
    } catch {
      data = { code: 'DEFAULT' } as AuthResponse<T>['data'];
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { code: 'NETWORK' } as AuthResponse<T>['data'] };
  }
}

let webRefreshing: Promise<boolean> | null = null;

/** Silent single-flight Web/PWA session refresh (1:1 parity with mobile refreshMobileSession). */
export async function refreshWebSession(): Promise<boolean> {
  if (webRefreshing) return webRefreshing;
  webRefreshing = (async () => {
    const res = await rawAuthFetch<{ authenticated?: boolean }>('/api/v1/auth/refresh', {
      method: 'POST',
      body: {}
    });
    return res.ok && Boolean(res.data.authenticated);
  })();
  try {
    return await webRefreshing;
  } finally {
    webRefreshing = null;
  }
}

/**
 * Calls an AfroLink auth/account endpoint; never throws.
 * On 401 (expired access session), attempts one silent Web/PWA refresh and retries transparently.
 */
export async function authRequest<T = Record<string, unknown>>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}
): Promise<AuthResponse<T>> {
  const first = await rawAuthFetch<T>(path, options);
  const canRefresh =
    first.status === 401 &&
    !path.startsWith('/api/v1/auth/session') &&
    !path.startsWith('/api/v1/auth/refresh') &&
    !path.startsWith('/api/v1/auth/sign-up');
  if (canRefresh && (await refreshWebSession())) {
    return rawAuthFetch<T>(path, options);
  }
  return first;
}

/** Field-level errors from a 422 response, e.g. { phone: 'PHONE_INVALID' }. */
export function fieldErrors(res: AuthResponse): Record<string, string> {
  const out: Record<string, string> = {};
  const fe = res.data.issues?.fieldErrors ?? {};
  for (const [field, messages] of Object.entries(fe)) {
    if (messages && messages[0]) out[field] = messages[0];
  }
  return out;
}

/** Only same-site paths are allowed as a post-sign-in destination. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return fallback;
  return next;
}
