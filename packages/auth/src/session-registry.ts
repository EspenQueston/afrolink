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

export interface TrackedSession {
  sid: string;
  userId: string;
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

interface SessionRegistryState {
  sessions: Map<string, TrackedSession>;
  revokedBeforeByUser: Map<string, number>;
  blockedUsers: Set<string>;
}

const REGISTRY_KEY = '__afrolinkSessionRegistryV1';

function getRegistry(): SessionRegistryState {
  const g = globalThis as unknown as Record<string, SessionRegistryState | undefined>;
  if (!g[REGISTRY_KEY]) {
    g[REGISTRY_KEY] = {
      sessions: new Map(),
      revokedBeforeByUser: new Map(),
      blockedUsers: new Set()
    };
  }
  return g[REGISTRY_KEY]!;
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
    clientType: params.clientType,
    deviceLabel: params.deviceLabel,
    ipHint: params.ipHint ?? existing?.ipHint ?? null,
    createdAt: existing?.createdAt ?? nowIso,
    lastSeenAt: nowIso,
    expiresAt: new Date(params.expSeconds * 1000).toISOString(),
    revokedAt: null
  };
  state.sessions.set(params.sid, record);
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

export function revokeSessionById(userId: string, sid: string): boolean {
  const state = getRegistry();
  const s = state.sessions.get(sid);
  if (!s || s.userId !== userId) return false;
  s.revokedAt = new Date().toISOString();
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
  return count;
}

export function markUserBlocked(userId: string, isBlocked: boolean): void {
  const state = getRegistry();
  if (isBlocked) {
    state.blockedUsers.add(userId);
    revokeAllUserSessions(userId);
  } else {
    state.blockedUsers.delete(userId);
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
