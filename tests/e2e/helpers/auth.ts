import crypto from 'node:crypto';
import type { StaffRoleKey } from '@afrolink/schemas';
import { createE2EClient, type E2EClient } from './driver';

export const SESSION_COOKIE_NAME = 'afrolink_session';

export interface SessionOrgMembership {
  organizationId: string;
  role: 'owner' | 'manager' | 'staff' | 'responder';
}

export interface SessionActorPayload {
  userId: string;
  email?: string;
  aal: 'aal1' | 'aal2';
  isBlocked: boolean;
  staffRoles: StaffRoleKey[];
  orgMemberships: SessionOrgMembership[];
  exp?: number;
}

export interface SessionContext {
  client: E2EClient;
  actor: SessionActorPayload | null;
  cookieValue: string | null;
  cookies: Record<string, string>;
  headers: Record<string, string>;
  source: 'visitor' | 'api' | 'cookie';
}

export interface UserSpec {
  userId?: string;
  email: string;
  password?: string;
  isBlocked?: boolean;
  mode?: 'auto' | 'api' | 'cookie';
}

export interface PartnerSpec {
  userId?: string;
  email: string;
  password?: string;
  organizationId: string;
  role?: SessionOrgMembership['role'];
  isBlocked?: boolean;
  mode?: 'auto' | 'api' | 'cookie';
}

export interface AdminSpec {
  userId?: string;
  email: string;
  password?: string;
  isBlocked?: boolean;
}

export interface AdminSignInOptions {
  mfaVerified?: boolean;
  role?: StaffRoleKey;
  roles?: StaffRoleKey[];
  mode?: 'auto' | 'api' | 'cookie';
}

function getSigningSecret(explicitSecret?: string): string {
  return (
    explicitSecret ??
    process.env.WEBHOOK_SIGNING_SECRET ??
    'e2e-local-webhook-hmac-secret-2026'
  );
}

export function mintSignedSessionCookie(
  payload: SessionActorPayload,
  secret?: string
): string {
  const signingSecret = getSigningSecret(secret);
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', signingSecret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySignedSessionCookie(
  cookieValue: string,
  secret?: string
): SessionActorPayload | null {
  const parts = cookieValue.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) {
    return null;
  }

  const signingSecret = getSigningSecret(secret);
  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    );
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }

    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.userId !== 'string' ||
      candidate.userId.length === 0 ||
      (candidate.aal !== 'aal1' && candidate.aal !== 'aal2') ||
      typeof candidate.isBlocked !== 'boolean' ||
      !Array.isArray(candidate.staffRoles) ||
      !candidate.staffRoles.every((role) => typeof role === 'string') ||
      !Array.isArray(candidate.orgMemberships) ||
      !candidate.orgMemberships.every(
        (m) =>
          typeof m === 'object' &&
          m !== null &&
          typeof (m as Record<string, unknown>).organizationId === 'string' &&
          typeof (m as Record<string, unknown>).role === 'string'
      )
    ) {
      return null;
    }

    if (candidate.email !== undefined && typeof candidate.email !== 'string') {
      return null;
    }

    if (candidate.exp !== undefined) {
      if (typeof candidate.exp !== 'number' || !Number.isFinite(candidate.exp)) {
        return null;
      }
      if (candidate.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }
    }

    return parsed as SessionActorPayload;
  } catch {
    return null;
  }
}

export function applySessionCookie(
  client: E2EClient,
  cookieValue: string,
  cookieName = SESSION_COOKIE_NAME
): void {
  client.setCookie(cookieName, cookieValue);
}

function snapshotCookies(client: E2EClient): Record<string, string> {
  return Object.fromEntries(client.cookieJar.entries());
}

function buildCookieHeaders(client: E2EClient): Record<string, string> {
  if (client.cookieJar.size === 0) return {};
  const cookieStr = Array.from(client.cookieJar.entries())
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
  return { cookie: cookieStr };
}

export function signInAsVisitor(client?: E2EClient): SessionContext {
  const targetClient = client ?? createE2EClient();
  targetClient.clearCookies();
  return {
    client: targetClient,
    actor: null,
    cookieValue: null,
    cookies: {},
    headers: {},
    source: 'visitor'
  };
}

export async function signInAsUser(
  client: E2EClient,
  userSpec: UserSpec
): Promise<SessionContext> {
  const mode = userSpec.mode ?? 'auto';
  const actorPayload: SessionActorPayload = {
    userId: userSpec.userId ?? crypto.randomUUID(),
    email: userSpec.email,
    aal: 'aal1',
    isBlocked: userSpec.isBlocked ?? false,
    staffRoles: [],
    orgMemberships: []
  };

  if (mode !== 'cookie') {
    const res = await client.webRequest('POST', '/api/v1/auth/session', {
      body: {
        email: userSpec.email,
        password: userSpec.password ?? 'AfroLink-Test-Pass-2026!',
        userId: actorPayload.userId,
        isBlocked: actorPayload.isBlocked
      }
    });

    if (res.ok) {
      const cookieVal = client.cookieJar.get(SESSION_COOKIE_NAME) ?? null;
      if (cookieVal) {
        // Mirror across localhost origins (RFC 6265 cookies are host-scoped, not port-scoped)
        applySessionCookie(client, cookieVal);
      }
      return {
        client,
        actor: actorPayload,
        cookieValue: cookieVal,
        cookies: snapshotCookies(client),
        headers: buildCookieHeaders(client),
        source: 'api'
      };
    }

    if (mode === 'api' || res.status !== 404) {
      throw new Error(
        `signInAsUser failed via /api/v1/auth/session: HTTP ${res.status} (${res.rawBody})`
      );
    }
  }

  const token = mintSignedSessionCookie(actorPayload);
  applySessionCookie(client, token);
  return {
    client,
    actor: actorPayload,
    cookieValue: token,
    cookies: snapshotCookies(client),
    headers: buildCookieHeaders(client),
    source: 'cookie'
  };
}

export async function signInAsPartner(
  client: E2EClient,
  partnerSpec: PartnerSpec
): Promise<SessionContext> {
  const mode = partnerSpec.mode ?? 'auto';
  const actorPayload: SessionActorPayload = {
    userId: partnerSpec.userId ?? crypto.randomUUID(),
    email: partnerSpec.email,
    aal: 'aal1',
    isBlocked: partnerSpec.isBlocked ?? false,
    staffRoles: [],
    orgMemberships: [
      {
        organizationId: partnerSpec.organizationId,
        role: partnerSpec.role ?? 'owner'
      }
    ]
  };

  if (mode !== 'cookie') {
    const res = await client.webRequest('POST', '/api/v1/auth/session', {
      body: {
        email: partnerSpec.email,
        password: partnerSpec.password ?? 'AfroLink-Partner-Pass-2026!',
        userId: actorPayload.userId,
        isBlocked: actorPayload.isBlocked,
        orgMemberships: actorPayload.orgMemberships
      }
    });

    if (res.ok) {
      const cookieVal = client.cookieJar.get(SESSION_COOKIE_NAME) ?? null;
      if (cookieVal) {
        // Mirror across localhost origins (RFC 6265 cookies are host-scoped, not port-scoped)
        applySessionCookie(client, cookieVal);
      }
      return {
        client,
        actor: actorPayload,
        cookieValue: cookieVal,
        cookies: snapshotCookies(client),
        headers: buildCookieHeaders(client),
        source: 'api'
      };
    }

    if (mode === 'api' || res.status !== 404) {
      throw new Error(
        `signInAsPartner failed via /api/v1/auth/session: HTTP ${res.status} (${res.rawBody})`
      );
    }
  }

  const token = mintSignedSessionCookie(actorPayload);
  applySessionCookie(client, token);
  return {
    client,
    actor: actorPayload,
    cookieValue: token,
    cookies: snapshotCookies(client),
    headers: buildCookieHeaders(client),
    source: 'cookie'
  };
}

export async function signInAsAdmin(
  client: E2EClient,
  adminSpec: AdminSpec,
  options: AdminSignInOptions = {}
): Promise<SessionContext> {
  const mode = options.mode ?? 'auto';
  const mfaVerified = options.mfaVerified ?? true;
  const staffRoles: StaffRoleKey[] = options.roles ?? [options.role ?? 'admin'];
  const actorPayload: SessionActorPayload = {
    userId: adminSpec.userId ?? crypto.randomUUID(),
    email: adminSpec.email,
    aal: mfaVerified ? 'aal2' : 'aal1',
    isBlocked: adminSpec.isBlocked ?? false,
    staffRoles,
    orgMemberships: []
  };

  if (mode !== 'cookie') {
    const loginRes = await client.adminRequest('POST', '/api/admin/auth/session', {
      body: {
        email: adminSpec.email,
        password: adminSpec.password ?? 'AfroLink-Admin-Pass-2026!',
        userId: actorPayload.userId,
        staffRoles,
        isBlocked: actorPayload.isBlocked
      }
    });

    if (loginRes.ok) {
      if (mfaVerified) {
        const mfaRes = await client.adminRequest('POST', '/api/admin/auth/mfa', {
          body: { code: '000000', method: 'totp' }
        });
        if (!mfaRes.ok) {
          throw new Error(
            `signInAsAdmin MFA step failed via /api/admin/auth/mfa: HTTP ${mfaRes.status} (${mfaRes.rawBody})`
          );
        }
      }
      const cookieVal = client.cookieJar.get(SESSION_COOKIE_NAME) ?? null;
      if (cookieVal) {
        // Mirror across localhost origins (RFC 6265 cookies are host-scoped, not port-scoped)
        applySessionCookie(client, cookieVal);
      }
      return {
        client,
        actor: actorPayload,
        cookieValue: cookieVal,
        cookies: snapshotCookies(client),
        headers: buildCookieHeaders(client),
        source: 'api'
      };
    }

    if (mode === 'api' || loginRes.status !== 404) {
      throw new Error(
        `signInAsAdmin failed via /api/admin/auth/session: HTTP ${loginRes.status} (${loginRes.rawBody})`
      );
    }
  }

  const token = mintSignedSessionCookie(actorPayload);
  applySessionCookie(client, token);
  return {
    client,
    actor: actorPayload,
    cookieValue: token,
    cookies: snapshotCookies(client),
    headers: buildCookieHeaders(client),
    source: 'cookie'
  };
}
