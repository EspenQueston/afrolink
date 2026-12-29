import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface RateBucket {
  count: number;
  resetAt: number;
}

interface PersistedSecurityState {
  buckets: Record<string, RateBucket>;
  ltrDedup: Record<string, number>;
}

const MAX_BUCKETS = 10_000;
const MAX_DEDUP = 30_000;
const DEDUP_TTL_MS = 86_400_000;

let loaded = false;
let state: PersistedSecurityState = { buckets: {}, ltrDedup: {} };
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function resolveStorePath(): string {
  return path.join(process.cwd(), '.afrolink-security-limits.json');
}

function loadOnce(): void {
  if (loaded) return;
  loaded = true;
  try {
    const filePath = resolveStorePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedSecurityState>;
    if (parsed && typeof parsed === 'object') {
      state = {
        buckets: parsed.buckets && typeof parsed.buckets === 'object' ? parsed.buckets : {},
        ltrDedup: parsed.ltrDedup && typeof parsed.ltrDedup === 'object' ? parsed.ltrDedup : {}
      };
      pruneExpired(Date.now());
    }
  } catch {
    state = { buckets: {}, ltrDedup: {} };
  }
}

function pruneExpired(now: number): void {
  for (const [k, v] of Object.entries(state.buckets)) {
    if (!v || v.resetAt <= now) delete state.buckets[k];
  }
  for (const [k, ts] of Object.entries(state.ltrDedup)) {
    if (!Number.isFinite(ts) || now - ts > DEDUP_TTL_MS) delete state.ltrDedup[k];
  }
  const bucketKeys = Object.keys(state.buckets);
  if (bucketKeys.length > MAX_BUCKETS) {
    for (const k of bucketKeys.slice(0, bucketKeys.length - MAX_BUCKETS)) {
      delete state.buckets[k];
    }
  }
  const dedupKeys = Object.keys(state.ltrDedup);
  if (dedupKeys.length > MAX_DEDUP) {
    for (const k of dedupKeys.slice(0, dedupKeys.length - MAX_DEDUP)) {
      delete state.ltrDedup[k];
    }
  }
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      pruneExpired(Date.now());
      const filePath = resolveStorePath();
      const tmpPath = `${filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf8');
      fs.renameSync(tmpPath, filePath);
    } catch {
      // Non-fatal in read-only or ephemeral environments
    }
  }, 150);
}

/**
 * Extracts the most trustworthy client IP available.
 * Prefers edge/reverse-proxy headers set by Cloudflare / Vercel / Nginx over client-spoofable x-forwarded-for.
 */
export function extractTrustedClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

/**
 * One-way salted hash so raw IPs are never written to disk or logs.
 */
export function hashClientIdentifier(raw: string): string {
  const salt = process.env.SESSION_SECRET ?? 'afrolink-rl-v1';
  return crypto.createHash('sha256').update(`${salt}:${raw}`).digest('hex').slice(0, 20);
}

/**
 * Persistent sliding-window rate limiter shared across restarts.
 */
export function consumePersistentRateLimit(
  namespace: string,
  subjectKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAt: number } {
  loadOnce();
  const now = Date.now();
  const key = `${namespace}:${subjectKey}`;
  const cur = state.buckets[key];

  if (!cur || cur.resetAt <= now) {
    const resetAt = now + windowMs;
    state.buckets[key] = { count: 1, resetAt };
    scheduleFlush();
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt };
  }

  if (cur.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: cur.resetAt };
  }

  cur.count += 1;
  scheduleFlush();
  return { allowed: true, remaining: Math.max(0, maxRequests - cur.count), resetAt: cur.resetAt };
}

/**
 * Persistent daily deduplication for LTR / oCPC ranking-sensitive events.
 * Returns `true` if this is the first time (subject, listing, event) is seen today (UTC).
 */
export function recordDailyLtrEventIfNew(
  subjectKey: string,
  listingId: string,
  eventName: string
): boolean {
  loadOnce();
  const now = Date.now();
  const utcDay = new Date(now).toISOString().slice(0, 10);
  const key = `${utcDay}:${subjectKey}:${listingId}:${eventName}`;
  if (key in state.ltrDedup) {
    return false;
  }
  state.ltrDedup[key] = now;
  scheduleFlush();
  return true;
}
