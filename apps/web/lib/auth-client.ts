'use client';

export interface AuthResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T & { code?: string; message?: string; issues?: { fieldErrors?: Record<string, string[]> } };
}

function idempotencyKey(): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `web-auth-${rand}`;
}

/** Calls an AfroLink auth endpoint; never throws (network errors become code NETWORK). */
export async function authRequest<T = Record<string, unknown>>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {}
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
