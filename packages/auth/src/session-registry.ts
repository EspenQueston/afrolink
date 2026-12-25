/**
 * Edge- & Node-compatible Session Registry & Instant Revocation Store.
 *
 * Tracks active device sessions per user (`sid`) and supports:
 * - Immediate revocation of a single device (`revokeSessionById`)
 * - Immediate global sign-out (`revokeAllUserSessions`)
 * - Immediate ban/block enforcement (`markUserBlocked`) so banned users are rejected
 *   on their very next request instead of waiting for cookie expiry.
 */

export type SessionClientType = 'web' | 'pwa' | 'mobile' | 'admin';

export const ADMIN_MAX_DEVICES_ADMIN = 3 as const;
export const ADMIN_MAX_DEVICES_STAFF = 2 as const;

export function getAdminDeviceLimit(staffRoles: readonly string[]): number {
  return staffRoles.includes('admin') ? ADMIN_MAX_DEVICES_ADMIN : ADMIN_MAX_DEVICES_STAFF;
}

export interface TrackedSession {
  sid: string;
  userId: string;
  email?: string | null;
  displayName?: string | null;
  roleLabel?: string | null;
  clientType: SessionClientType;
  deviceLabel: string;
  ipHint: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface PublicTrackedSession {
  sid: string;
  clientType: SessionClientType;
  deviceLabel: string;
  ipHint: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface AdminTeamTrackedSession extends PublicTrackedSession {
  userId: string;
  email: string | null;
  displayName: string | null;
  roleLabel: string | null;
}

interface SessionRegistryState {
  sessions: Map<string, TrackedSession>;
  revokedBeforeByUser: Map<string, number>;
  blockedUsers: Set<string>;
}

const REGISTRY_KEY = '__afrolinkSessionRegistryV1';
const MTIME_KEY = '__afrolinkSessionRegistryMtimeV1';

/**
 * Edge-safe persistence helpers:
 * - In Node.js runtime, persists session revocations & blocks to `.afrolink-sessions-state.json`
 *   so restarts never resurrect revoked/banned cookies, and reloads on mtime changes.
 * - When UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are configured, mirrors revocations
 *   to Redis asynchronously for multi-instance production deployments.
 */
function getNodeFs(): {
  readFileSync: (p: string, enc: string) => string;
  writeFileSync: (p: string, data: string, enc: string) => void;
  existsSync: (p: string) => boolean;
  statSync: (p: string) => { mtimeMs: number };
} | null {
  try {
    if (typeof process === 'undefined' || !process.versions?.node) return null;
    // Preferred: Node >= 22 built-in loader (works inside bundled Next.js routes where `require` is unavailable)
    const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
    if (typeof getBuiltin === 'function') {
      const mod = getBuiltin.call(process, 'node:fs');
      if (mod) {
        return mod as {
          readFileSync: (p: string, enc: string) => string;
          writeFileSync: (p: string, data: string, enc: string) => void;
          existsSync: (p: string) => boolean;
          statSync: (p: string) => { mtimeMs: number };
        };
      }
    }
    // Fallback: dynamic require hidden from Edge bundler
    const req = (globalThis as unknown as { __non_webpack_require__?: (id: string) => unknown }).__non_webpack_require__ ??
      (Function('return typeof require === "function" ? require : null')() as ((id: string) => unknown) | null);
    if (!req) return null;
    return req('node:fs') as {
      readFileSync: (p: string, enc: string) => string;
      writeFileSync: (p: string, data: string, enc: string) => void;
      existsSync: (p: string) => boolean;
      statSync: (p: string) => { mtimeMs: number };
    };
  } catch {
    return null;
  }
}

function getSessionSnapshotPath(): string | null {
  try {
    if (typeof process === 'undefined') return null;
    // Edge runtime throws when touching Node-only APIs such as process.cwd — treat as "no disk".
    if (process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') return null;
    const raw = process.env.AFROLINK_SESSIONS_FILE?.trim();
    if (raw) return raw;
    if (typeof process.cwd !== 'function') return null;
    return `${process.cwd()}/.afrolink-sessions-state.json`;
  } catch {
    return null;
  }
}

function persistRegistry(state: SessionRegistryState): void {
  const fs = getNodeFs();
  const filePath = getSessionSnapshotPath();
  if (fs && filePath) {
    try {
      const payload = JSON.stringify({
        sessions: Array.from(state.sessions.entries()),
        revokedBeforeByUser: Array.from(state.revokedBeforeByUser.entries()),
        blockedUsers: Array.from(state.blockedUsers.values())
      });
      fs.writeFileSync(filePath, payload, 'utf8');
      const g = globalThis as unknown as Record<string, unknown>;
      g[MTIME_KEY] = fs.statSync(filePath).mtimeMs;
    } catch {
      // Non-fatal in read-only filesystems
    }
  }

  // Optional multi-instance Upstash Redis mirror
  const redisUrl = typeof process !== 'undefined' ? process.env.UPSTASH_REDIS_REST_URL?.trim() : undefined;
  const redisToken = typeof process !== 'undefined' ? process.env.UPSTASH_REDIS_REST_TOKEN?.trim() : undefined;
  if (redisUrl && redisToken && typeof fetch === 'function') {
    const payload = JSON.stringify({
      revokedBeforeByUser: Array.from(state.revokedBeforeByUser.entries()),
      blockedUsers: Array.from(state.blockedUsers.values())
    });
    void fetch(`${redisUrl.replace(/\/+$/, '')}/set/afrolink:session_revocations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json'
      },
      body: payload
    }).catch(() => {});
  }
}

function getRegistry(): SessionRegistryState {
  const g = globalThis as unknown as Record<string, unknown>;
  if (!g[REGISTRY_KEY]) {
    const initial: SessionRegistryState = {
      sessions: new Map(),
      revokedBeforeByUser: new Map(),
      blockedUsers: new Set()
    };
    g[REGISTRY_KEY] = initial;
  }
  const state = g[REGISTRY_KEY] as SessionRegistryState;

  const fs = getNodeFs();
  const filePath = getSessionSnapshotPath();
  if (fs && filePath && fs.existsSync(filePath)) {
    try {
      const stat = fs.statSync(filePath);
      const lastMtime = typeof g[MTIME_KEY] === 'number' ? (g[MTIME_KEY] as number) : 0;
      if (stat.mtimeMs > lastMtime) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
          sessions?: Array<[string, TrackedSession]>;
          revokedBeforeByUser?: Array<[string, number]>;
          blockedUsers?: string[];
        };
        state.sessions.clear();
        state.revokedBeforeByUser.clear();
        state.blockedUsers.clear();
        if (Array.isArray(parsed.sessions)) {
          for (const [k, v] of parsed.sessions) state.sessions.set(k, v);
        }
        if (Array.isArray(parsed.revokedBeforeByUser)) {
          for (const [k, v] of parsed.revokedBeforeByUser) state.revokedBeforeByUser.set(k, v);
        }
        if (Array.isArray(parsed.blockedUsers)) {
          for (const u of parsed.blockedUsers) state.blockedUsers.add(u);
        }
        g[MTIME_KEY] = stat.mtimeMs;
      }
    } catch {
      // Ignore transient read race
    }
  }
  return state;
}

/** Extracts a concise, human-readable device label from User-Agent + client headers. */
export function parseDeviceLabel(request: Request): {
  clientType: SessionClientType;
  deviceLabel: string;
  ipHint: string | null;
} {
  const clientHeader = (request.headers.get('x-afrolink-client') ?? '').toLowerCase();
  const ua = request.headers.get('user-agent') ?? '';
  const uaLower = ua.toLowerCase();

  let os = 'Appareil';
  if (uaLower.includes('iphone') || uaLower.includes('ipad')) os = 'iOS';
  else if (uaLower.includes('android')) os = 'Android';
  else if (uaLower.includes('windows')) os = 'Windows';
  else if (uaLower.includes('mac os') || uaLower.includes('macintosh')) os = 'macOS';
  else if (uaLower.includes('linux')) os = 'Linux';

  let browser = 'Navigateur';
  if (clientHeader === 'mobile' || uaLower.includes('expo') || uaLower.includes('okhttp') || uaLower.includes('cfnetwork')) {
    browser = 'App Mobile';
  } else if (uaLower.includes('edg/')) {
    browser = 'Edge';
  } else if (uaLower.includes('chrome/') && !uaLower.includes('edg/')) {
    browser = 'Chrome';
  } else if (uaLower.includes('safari/') && !uaLower.includes('chrome/')) {
    browser = 'Safari';
  } else if (uaLower.includes('firefox/')) {
    browser = 'Firefox';
  }

  let clientType: SessionClientType = 'web';
  if (clientHeader === 'mobile') {
    clientType = 'mobile';
  } else if (clientHeader === 'admin') {
    clientType = 'admin';
  } else if (
    clientHeader === 'pwa' ||
    uaLower.includes('iphone') ||
    uaLower.includes('android')
  ) {
    clientType = 'pwa';
  }

  const rawIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip')?.trim() ??
    null;
  const ipHint = rawIp ? maskIp(rawIp) : null;

  return {
    clientType,
    deviceLabel: `${browser} · ${os}`,
    ipHint
  };
}

function maskIp(ip: string): string {
  if (ip === '::1' || ip === '127.0.0.1') return 'Local';
  const v4 = ip.split('.');
  if (v4.length === 4) return `${v4[0]}.${v4[1]}.*.*`;
  if (ip.includes(':')) return `${ip.split(':').slice(0, 2).join(':')}:*`;
  return ip.slice(0, 16);
}

function pruneExpired(state: SessionRegistryState): void {
  const nowMs = Date.now();
  for (const [sid, s] of state.sessions.entries()) {
    const expMs = Date.parse(s.expiresAt);
    if (Number.isFinite(expMs) && expMs < nowMs - 24 * 3600 * 1000) {
      state.sessions.delete(sid);
    }
  }
}

export function registerSession(params: {
  sid: string;
  userId: string;
  email?: string | null;
  displayName?: string | null;
  roleLabel?: string | null;
  clientType: SessionClientType;
  deviceLabel: string;
  ipHint?: string | null;
  expSeconds: number;
}): TrackedSession {
  const state = getRegistry();
  pruneExpired(state);
  const nowIso = new Date().toISOString();
  const existing = state.sessions.get(params.sid);
  const record: TrackedSession = {
    sid: params.sid,
    userId: params.userId,
    email: params.email ?? existing?.email ?? null,
    displayName: params.displayName ?? existing?.displayName ?? null,
    roleLabel: params.roleLabel ?? existing?.roleLabel ?? null,
    clientType: params.clientType,
    deviceLabel: params.deviceLabel,
    ipHint: params.ipHint ?? existing?.ipHint ?? null,
    createdAt: existing?.createdAt ?? nowIso,
    lastSeenAt: nowIso,
    expiresAt: new Date(params.expSeconds * 1000).toISOString(),
    revokedAt: null
  };
  state.sessions.set(params.sid, record);
  persistRegistry(state);
  return record;
}

export function touchSession(sid: string, expSeconds?: number): void {
  const state = getRegistry();
  const s = state.sessions.get(sid);
  if (!s || s.revokedAt) return;
  s.lastSeenAt = new Date().toISOString();
  if (expSeconds) {
    s.expiresAt = new Date(expSeconds * 1000).toISOString();
  }
}

export function listUserSessions(
  userId: string,
  currentSid?: string | null
): PublicTrackedSession[] {
  const state = getRegistry();
  pruneExpired(state);
  const nowMs = Date.now();
  const out: PublicTrackedSession[] = [];
  for (const s of state.sessions.values()) {
    if (s.userId !== userId) continue;
    if (s.revokedAt) continue;
    if (Date.parse(s.expiresAt) <= nowMs) continue;
    out.push({
      sid: s.sid,
      clientType: s.clientType,
      deviceLabel: s.deviceLabel,
      ipHint: s.ipHint,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      isCurrent: Boolean(currentSid && s.sid === currentSid)
    });
  }
  return out.sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt);
  });
}

export function listActiveAdminSessions(
  userId: string,
  currentSid?: string | null
): PublicTrackedSession[] {
  return listUserSessions(userId, currentSid).filter((s) => s.clientType === 'admin');
}

export function listAllActiveAdminSessions(
  currentSid?: string | null
): AdminTeamTrackedSession[] {
  const state = getRegistry();
  pruneExpired(state);
  const nowMs = Date.now();
  const out: AdminTeamTrackedSession[] = [];
  for (const s of state.sessions.values()) {
    if (s.clientType !== 'admin') continue;
    if (s.revokedAt) continue;
    if (Date.parse(s.expiresAt) <= nowMs) continue;
    out.push({
      sid: s.sid,
      userId: s.userId,
      email: s.email ?? null,
      displayName: s.displayName ?? null,
      roleLabel: s.roleLabel ?? null,
      clientType: s.clientType,
      deviceLabel: s.deviceLabel,
      ipHint: s.ipHint,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      isCurrent: Boolean(currentSid && s.sid === currentSid)
    });
  }
  return out.sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt);
  });
}

export function revokeSessionById(userId: string, sid: string): boolean {
  const state = getRegistry();
  const s = state.sessions.get(sid);
  if (!s || s.userId !== userId) return false;
  s.revokedAt = new Date().toISOString();
  persistRegistry(state);
  return true;
}

export function revokeAllUserSessions(userId: string): number {
  const state = getRegistry();
  const nowSec = Math.floor(Date.now() / 1000);
  state.revokedBeforeByUser.set(userId, nowSec);
  const nowIso = new Date().toISOString();
  let count = 0;
  for (const s of state.sessions.values()) {
    if (s.userId === userId && !s.revokedAt) {
      s.revokedAt = nowIso;
      count += 1;
    }
  }
  persistRegistry(state);
  return count;
}

export function markUserBlocked(userId: string, isBlocked: boolean): void {
  const state = getRegistry();
  if (isBlocked) {
    state.blockedUsers.add(userId);
    revokeAllUserSessions(userId);
  } else {
    state.blockedUsers.delete(userId);
    persistRegistry(state);
  }
}

export function isUserBlockedInRegistry(userId: string): boolean {
  return getRegistry().blockedUsers.has(userId);
}

/**
 * Returns true if this session/actor has been revoked (either individually by `sid`,
 * globally via `signOutEverywhere`, or because the user was blocked by an admin).
 */
export function isSessionRevoked(actor: {
  userId: string;
  sid?: string;
  iat?: number;
  isBlocked?: boolean;
}): boolean {
  if (actor.isBlocked) return true;
  const state = getRegistry();
  if (state.blockedUsers.has(actor.userId)) return true;

  if (actor.sid) {
    const s = state.sessions.get(actor.sid);
    if (s && s.revokedAt) return true;
  }

  const revokedBefore = state.revokedBeforeByUser.get(actor.userId);
  if (revokedBefore !== undefined) {
    const issuedAt = actor.iat ?? 0;
    if (issuedAt <= revokedBefore) return true;
  }

  return false;
}
