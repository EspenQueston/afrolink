import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { OrgMemberRole, StaffRoleKey } from '@afrolink/schemas';
import { isSessionRevoked, touchSession } from './session-registry';

export type { SupportedStorage };

export const SESSION_COOKIE_NAME = 'afrolink_session' as const;

export type StaffPermission =
  | 'catalog:write'
  | 'guides:publish'
  | 'verification:review'
  | 'verification:read_private_docs'
  | 'moderation:act'
  | 'sales:manage_pipeline'
  | 'sales:manage_credits'
  | 'admin:manage_roles'
  | 'admin:read_audit_logs'
  | 'admin:configure_pricing';

/**
 * Matrice Rôles / Permissions conforme à la Section 4 du cahier des charges.
 */
export const ROLE_PERMISSION_MATRIX: Record<StaffRoleKey, readonly StaffPermission[]> = {
  editor: ['catalog:write', 'guides:publish'],
  verifier: ['verification:review', 'verification:read_private_docs'],
  moderator: ['moderation:act'],
  sales: ['sales:manage_pipeline', 'sales:manage_credits'],
  admin: [
    'catalog:write',
    'guides:publish',
    'verification:review',
    'verification:read_private_docs',
    'moderation:act',
    'sales:manage_pipeline',
    'sales:manage_credits',
    'admin:manage_roles',
    'admin:read_audit_logs',
    'admin:configure_pricing'
  ]
};

export type AuthenticatorAssuranceLevel = 'aal1' | 'aal2';

export interface OrgMembership {
  organizationId: string;
  role: OrgMemberRole;
}

export interface RequestActor {
  userId: string;
  email?: string;
  aal: AuthenticatorAssuranceLevel;
  isBlocked: boolean;
  staffRoles: StaffRoleKey[];
  orgMemberships: OrgMembership[];
  /** Tracked session identifier for per-device listing & revocation. */
  sid?: string;
  /** Issued-at Unix timestamp (seconds) used for immediate global revocation. */
  iat?: number;
  exp?: number;
  /** Set after a password-reset link: allows choosing a new password without the old one. */
  recoveryUntil?: number;
  /**
   * When true (password-reset link on an MFA-protected account), the cookie is rejected
   * everywhere except POST /api/v1/auth/password so MFA cannot be bypassed via recovery.
   */
  recoveryOnly?: boolean;
}

/**
 * Compatibilité Phase 1 conservée pour les tests unitaires existants.
 */
export interface AuthenticatedActor {
  userId: string;
  roles?: readonly StaffRoleKey[];
  staffRoles?: readonly StaffRoleKey[];
  aal: AuthenticatorAssuranceLevel;
  isBlocked?: boolean;
}

const MFA_REQUIRED_PERMISSIONS = new Set<StaffPermission>([
  'admin:manage_roles',
  'admin:read_audit_logs',
  'admin:configure_pricing',
  'verification:read_private_docs',
  'sales:manage_credits',
  'catalog:write',
  'guides:publish',
  'verification:review',
  'moderation:act',
  'sales:manage_pipeline'
]);

const LEGACY_MFA_PERMISSIONS = new Set<StaffPermission>([
  'admin:manage_roles',
  'admin:read_audit_logs',
  'admin:configure_pricing',
  'verification:read_private_docs',
  'sales:manage_credits'
]);

export function hasStaffPermission(
  actor: AuthenticatedActor | RequestActor | null | undefined,
  permission: StaffPermission,
  requireStrictAdminMfa = false
): boolean {
  if (!actor || actor.isBlocked) {
    return false;
  }
  const roles: readonly StaffRoleKey[] =
    'staffRoles' in actor && actor.staffRoles
      ? actor.staffRoles
      : 'roles' in actor && actor.roles
        ? actor.roles
        : [];
  const grantedByRole = roles.some((role: StaffRoleKey) =>
    ROLE_PERMISSION_MATRIX[role]?.includes(permission)
  );
  if (!grantedByRole) {
    return false;
  }
  const mfaSet = requireStrictAdminMfa ? MFA_REQUIRED_PERMISSIONS : LEGACY_MFA_PERMISSIONS;
  if (mfaSet.has(permission) && actor.aal !== 'aal2') {
    return false;
  }
  return true;
}

export function assertStaffPermission(
  actor: RequestActor | null | undefined,
  permission: StaffPermission
): RequestActor {
  if (!actor) {
    throw Object.assign(new Error('[UNAUTHORIZED] Authentication required.'), {
      code: 'UNAUTHORIZED',
      httpStatus: 401
    });
  }
  if (actor.isBlocked) {
    throw Object.assign(new Error('[FORBIDDEN] Account is blocked.'), {
      code: 'FORBIDDEN',
      httpStatus: 403
    });
  }
  const grantedByRole = actor.staffRoles.some((role) =>
    ROLE_PERMISSION_MATRIX[role]?.includes(permission)
  );
  if (!grantedByRole) {
    throw Object.assign(
      new Error(`[FORBIDDEN] Actor lacks staff permission "${permission}".`),
      { code: 'FORBIDDEN', httpStatus: 403 }
    );
  }
  if (actor.aal !== 'aal2') {
    throw Object.assign(
      new Error(`[MFA_REQUIRED] MFA assurance level aal2 required for "${permission}".`),
      { code: 'MFA_REQUIRED', httpStatus: 403 }
    );
  }
  return actor;
}

export function hasOrgPermission(
  actor: RequestActor | null | undefined,
  organizationId: string,
  allowedRoles: readonly OrgMemberRole[] = ['owner', 'manager', 'staff', 'responder']
): boolean {
  if (!actor || actor.isBlocked) return false;
  return actor.orgMemberships.some(
    (m) => m.organizationId === organizationId && allowedRoles.includes(m.role)
  );
}

export function assertOrgPermission(
  actor: RequestActor | null | undefined,
  organizationId: string,
  allowedRoles: readonly OrgMemberRole[] = ['owner', 'manager', 'staff', 'responder']
): RequestActor {
  if (!actor) {
    throw Object.assign(new Error('[UNAUTHORIZED] Authentication required.'), {
      code: 'UNAUTHORIZED',
      httpStatus: 401
    });
  }
  if (actor.isBlocked) {
    throw Object.assign(new Error('[FORBIDDEN] Account is blocked.'), {
      code: 'FORBIDDEN',
      httpStatus: 403
    });
  }
  if (!hasOrgPermission(actor, organizationId, allowedRoles)) {
    throw Object.assign(
      new Error(`[FORBIDDEN] Actor is not an authorized member of organization ${organizationId}.`),
      { code: 'FORBIDDEN', httpStatus: 403 }
    );
  }
  return actor;
}

// =============================================================================
// Edge-Compatible HMAC-SHA256 Signed Session Cookies (Web Crypto API)
// Compatible byte-à-byte avec tests/e2e/helpers/auth.ts et Next.js Middleware Edge Runtime
// =============================================================================

function getSessionSigningSecret(explicitSecret?: string): string {
  const configured = explicitSecret ?? process.env.AFROLINK_SESSION_SECRET ?? process.env.WEBHOOK_SIGNING_SECRET;
  if (configured) return configured;
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  if (env === 'staging' || env === 'production') {
    // Never sign sessions with a key that is written in the source code.
    throw new Error('[SECURITY] AFROLINK_SESSION_SECRET (or WEBHOOK_SIGNING_SECRET) must be set.');
  }
  return 'e2e-local-webhook-hmac-secret-2026';
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function signPayloadHmacSha256(encodedPayload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(encodedPayload));
  return bytesToBase64Url(new Uint8Array(sig));
}

function constantTimeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function mintSignedSessionCookie(
  payload: RequestActor,
  secret?: string
): Promise<string> {
  const encodedPayload = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signPayloadHmacSha256(
    encodedPayload,
    getSessionSigningSecret(secret)
  );
  return `${encodedPayload}.${signature}`;
}

export async function verifySignedSessionCookie(
  cookieValue: string | null | undefined,
  secret?: string
): Promise<RequestActor | null> {
  if (!cookieValue) return null;
  const parts = cookieValue.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = await signPayloadHmacSha256(
    encodedPayload,
    getSessionSigningSecret(secret)
  );
  if (!constantTimeEqualStrings(signature, expectedSig)) {
    return null;
  }

  try {
    const decoded = new TextDecoder().decode(base64UrlToBytes(encodedPayload));
    const parsed: unknown = JSON.parse(decoded);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const rec = parsed as Record<string, unknown>;
    if (
      typeof rec.userId !== 'string' ||
      rec.userId.length === 0 ||
      (rec.aal !== 'aal1' && rec.aal !== 'aal2') ||
      typeof rec.isBlocked !== 'boolean' ||
      !Array.isArray(rec.staffRoles) ||
      !Array.isArray(rec.orgMemberships)
    ) {
      return null;
    }
    if (rec.exp !== undefined) {
      if (typeof rec.exp !== 'number' || !Number.isFinite(rec.exp)) return null;
      if (rec.exp < Math.floor(Date.now() / 1000)) return null;
    }
    const actor = rec as unknown as RequestActor;
    if (isSessionRevoked(actor)) {
      return null;
    }
    return actor;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawVal);
    } catch {
      result[name] = rawVal;
    }
  }
  return result;
}

export async function resolveRequestActor(
  request: Request,
  options: { allowRecoveryOnly?: boolean } = {}
): Promise<RequestActor | null> {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const sessionCookie = cookies[SESSION_COOKIE_NAME];
  let actor: RequestActor | null = null;
  if (sessionCookie) {
    actor = await verifySignedSessionCookie(sessionCookie);
  } else {
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      const token = authHeader.slice(7).trim();
      actor = await verifySignedSessionCookie(token);
    }
  }
  if (actor?.recoveryOnly && !options.allowRecoveryOnly) {
    return null;
  }
  if (actor?.sid) {
    touchSession(actor.sid);
  }
  return actor;
}

function useSecureCookies(): boolean {
  const env = process.env.AFROLINK_ENV ?? 'local';
  return process.env.NODE_ENV === 'production' && (env === 'production' || env === 'staging');
}

export function buildSetSessionCookieHeader(cookieValue: string, maxAgeSeconds = 86400): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (useSecureCookies()) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(): string {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (useSecureCookies()) parts.push('Secure');
  return parts.join('; ');
}

/** Supabase refresh token, readable only by the API routes (never by page scripts). */
export const REFRESH_COOKIE_NAME = 'afrolink_refresh' as const;

export function buildSetRefreshCookieHeader(refreshToken: string, maxAgeSeconds: number): string {
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(refreshToken)}`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (useSecureCookies()) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearRefreshCookieHeader(): string {
  const parts = [`${REFRESH_COOKIE_NAME}=`, 'Path=/api', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0'];
  if (useSecureCookies()) parts.push('Secure');
  return parts.join('; ');
}

/** Refresh token from the httpOnly cookie (web/admin) or the X-Refresh-Token header (mobile). */
export function readRefreshToken(request: Request): string | null {
  const fromHeader = request.headers.get('x-refresh-token');
  if (fromHeader && fromHeader.trim().length > 0) return fromHeader.trim();
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  return cookies[REFRESH_COOKIE_NAME] ?? null;
}

export function isMobileClient(request: Request): boolean {
  return (request.headers.get('x-afrolink-client') ?? '').toLowerCase() === 'mobile';
}

/** Seconds left before a session payload expires (for the cookie Max-Age). */
export function secondsUntil(exp: number | undefined, fallback = 86400): number {
  if (!exp) return fallback;
  return Math.max(0, exp - Math.floor(Date.now() / 1000));
}

export * from './supabase-auth';
export * from './session-registry';

/**
 * Crée un client Supabase public sécurisé (clé anon uniquement, RLS obligatoire).
 */
export function createPublicSupabaseClient(params: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  storage?: SupportedStorage;
  detectSessionInUrl?: boolean;
}) {
  return createClient(params.supabaseUrl, params.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: params.detectSessionInUrl ?? true,
      storage: params.storage
    }
  });
}

/**
 * Client Supabase privilégié strictement serveur (ne jamais importer côté navigateur/mobile).
 */
export function createServiceRoleClient(params: {
  supabaseUrl: string;
  serviceRoleKey: string;
}) {
  const isBrowserLike =
    typeof globalThis !== 'undefined' &&
    'window' in globalThis &&
    typeof (globalThis as { document?: unknown }).document !== 'undefined';
  if (isBrowserLike) {
    throw new Error('[SECURITY] createServiceRoleClient is forbidden in client runtimes.');
  }
  return createClient(params.supabaseUrl, params.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
