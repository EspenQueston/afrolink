/**
 * HTTP security helpers shared by the web and admin middleware (Edge-runtime safe:
 * no Node APIs, no dependencies).
 *
 * - Content-Security-Policy built per request with a nonce (Next.js applies the nonce
 *   to its own scripts when it finds it in the request's CSP header).
 * - Per-IP, per-route rate limiting. In-memory fixed windows by default (one instance);
 *   set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN to share counters between
 *   instances in production.
 */

export interface CspOptions {
  nonce: string;
  isDev: boolean;
  /** Extra origins the page may fetch from (e.g. the Sentry ingest host). */
  connectSrc?: string[];
  imgSrc?: string[];
  mediaSrc?: string[];
}

export function createNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function buildContentSecurityPolicy(options: CspOptions): string {
  const { nonce, isDev } = options;
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    // Inline style attributes are used by React components; no inline script is allowed.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...(options.imgSrc ?? [])],
    'media-src': ["'self'", 'blob:', ...(options.mediaSrc ?? [])],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...(options.connectSrc ?? []), ...(isDev ? ['ws:', 'wss:'] : [])],
    'worker-src': ["'self'", 'blob:'],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"]
  };
  const parts = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`);
  if (!isDev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

/** Origin of a Sentry DSN (https://key@o1.ingest.sentry.io/1 -> https://o1.ingest.sentry.io). */
export function sentryOriginFromDsn(dsn: string | undefined): string[] {
  if (!dsn) return [];
  try {
    const url = new URL(dsn);
    return [`${url.protocol}//${url.host}`];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------

export interface RateLimitRule {
  /** Bucket name: requests that share it share the counter. */
  id: string;
  limit: number;
  windowSeconds: number;
  methods?: string[];
  match: (pathname: string) => boolean;
}

const prefix = (p: string) => (pathname: string) => pathname === p || pathname.startsWith(`${p}/`);

/** First matching rule wins: put the strictest first. */
export const WEB_RATE_LIMIT_RULES: RateLimitRule[] = [
  { id: 'auth-sign-in', limit: 10, windowSeconds: 60, methods: ['POST'], match: prefix('/api/v1/auth/session') },
  { id: 'auth-sign-up', limit: 5, windowSeconds: 600, methods: ['POST'], match: prefix('/api/v1/auth/sign-up') },
  { id: 'auth-email', limit: 5, windowSeconds: 600, methods: ['POST'], match: (p) => p === '/api/v1/auth/password/forgot' || p === '/api/v1/auth/confirm/resend' },
  { id: 'auth-mfa', limit: 10, windowSeconds: 60, methods: ['POST'], match: prefix('/api/v1/auth/mfa') },
  { id: 'auth-other', limit: 30, windowSeconds: 60, match: prefix('/api/v1/auth') },
  { id: 'otp', limit: 10, windowSeconds: 600, methods: ['POST'], match: (p) => /^\/api\/v1\/requests\/[^/]+\/verify-contact$/.test(p) },
  { id: 'uploads', limit: 10, windowSeconds: 600, methods: ['POST'], match: (p) => /^\/api\/v1\/claims\/[^/]+\/documents$/.test(p) },
  { id: 'chat-media', limit: 20, windowSeconds: 60, methods: ['POST'], match: prefix('/api/v1/chat/media') },
  { id: 'chat-report', limit: 10, windowSeconds: 600, methods: ['POST'], match: (p) => /^\/api\/v1\/chat\/[^/]+\/report$/.test(p) },
  { id: 'chat-messages', limit: 60, windowSeconds: 60, methods: ['POST'], match: (p) => /^\/api\/v1\/chat\/[^/]+\/messages$/.test(p) },
  { id: 'ad-track', limit: 60, windowSeconds: 60, methods: ['POST'], match: (p) => /^\/api\/v1\/campaigns\/[^/]+\/track$/.test(p) },
  { id: 'export', limit: 3, windowSeconds: 600, match: prefix('/api/v1/me/export') },
  { id: 'trip-optimize', limit: 20, windowSeconds: 60, methods: ['POST'], match: prefix('/api/v1/trips/optimize') },
  { id: 'writes', limit: 60, windowSeconds: 60, methods: ['POST', 'PATCH', 'PUT', 'DELETE'], match: prefix('/api/v1') },
  { id: 'reads', limit: 300, windowSeconds: 60, match: prefix('/api/v1') }
];

export const ADMIN_RATE_LIMIT_RULES: RateLimitRule[] = [
  { id: 'admin-sign-in', limit: 8, windowSeconds: 300, methods: ['POST'], match: prefix('/api/admin/auth/session') },
  { id: 'admin-mfa', limit: 10, windowSeconds: 300, methods: ['POST'], match: prefix('/api/admin/auth/mfa') },
  { id: 'admin-api', limit: 300, windowSeconds: 60, match: prefix('/api/admin') }
];

/** AFROLINK_RATE_LIMIT=off disables limiting (in-process test runs only). */
export function isRateLimitEnabled(env: Record<string, string | undefined>): boolean {
  return env.AFROLINK_RATE_LIMIT !== 'off';
}

export function findRateLimitRule(
  rules: RateLimitRule[],
  method: string,
  pathname: string
): RateLimitRule | null {
  if (!isRateLimitEnabled(process.env)) return null;
  const m = method.toUpperCase();
  if (m === 'OPTIONS' || m === 'HEAD') return null;
  return rules.find((r) => (!r.methods || r.methods.includes(m)) && r.match(pathname)) ?? null;
}

export function clientIpFromHeaders(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-real-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown'
  );
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets. */
  resetSeconds: number;
}

export interface RateLimitStore {
  /** Increments the counter for key and returns the new count plus seconds left in the window. */
  hit(key: string, windowSeconds: number): Promise<{ count: number; ttlSeconds: number }>;
}

/** Fixed-window counters kept in this process. */
export function createMemoryRateLimitStore(maxKeys = 50_000): RateLimitStore {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return {
    async hit(key, windowSeconds) {
      const now = Date.now();
      let entry = windows.get(key);
      if (!entry || entry.resetAt <= now) {
        if (windows.size >= maxKeys) {
          for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
          if (windows.size >= maxKeys) windows.clear();
        }
        entry = { count: 0, resetAt: now + windowSeconds * 1000 };
        windows.set(key, entry);
      }
      entry.count += 1;
      return { count: entry.count, ttlSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
  };
}

/** Upstash Redis over its REST API (INCR + EXPIRE NX in one pipeline). */
export function createUpstashRateLimitStore(url: string, token: string): RateLimitStore {
  const endpoint = `${url.replace(/\/$/, '')}/pipeline`;
  return {
    async hit(key, windowSeconds) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, String(windowSeconds), 'NX'],
          ['TTL', key]
        ])
      });
      if (!res.ok) throw new Error(`Rate limit store HTTP ${res.status}`);
      const data = (await res.json()) as Array<{ result?: number }>;
      return { count: Number(data[0]?.result ?? 1), ttlSeconds: Math.max(1, Number(data[2]?.result ?? windowSeconds)) };
    }
  };
}

export function createRateLimitStoreFromEnv(env: Record<string, string | undefined>): RateLimitStore {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? createUpstashRateLimitStore(url, token) : createMemoryRateLimitStore();
}

export async function checkRateLimit(
  store: RateLimitStore,
  rule: RateLimitRule,
  ip: string
): Promise<RateLimitResult> {
  try {
    const { count, ttlSeconds } = await store.hit(`rl:${rule.id}:${ip}`, rule.windowSeconds);
    return {
      allowed: count <= rule.limit,
      limit: rule.limit,
      remaining: Math.max(0, rule.limit - count),
      resetSeconds: ttlSeconds
    };
  } catch {
    // The shared store is unreachable: let the request through rather than take the site down.
    return { allowed: true, limit: rule.limit, remaining: rule.limit, resetSeconds: rule.windowSeconds };
  }
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'RateLimit-Limit': String(result.limit),
    'RateLimit-Remaining': String(result.remaining),
    'RateLimit-Reset': String(result.resetSeconds),
    ...(result.allowed ? {} : { 'Retry-After': String(result.resetSeconds) })
  };
}
