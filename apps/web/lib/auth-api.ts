import { NextResponse } from 'next/server';
import {
  AuthServiceError,
  buildActor,
  buildClearRefreshCookieHeader,
  buildClearSessionCookieHeader,
  buildSetRefreshCookieHeader,
  buildSetSessionCookieHeader,
  isMobileClient,
  loadActorDirectory,
  MOBILE_REFRESH_TTL_SECONDS,
  mintSignedSessionCookie,
  parseDeviceLabel,
  registerSession,
  secondsUntil,
  type AuthSessionState,
  type RequestActor
} from '@afrolink/auth';
import {
  createDataAccess,
  dispatchWebPushNotifications,
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  resolveExecutionMode
} from '@afrolink/database';
import { normalizeIdempotencyKey } from '@afrolink/utils';
import { jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';

/** Pending MFA step (password accepted, code not yet entered): 10 minutes. */
const PENDING_MFA_SECONDS = 10 * 60;
/** Window to choose a new password after opening a reset link. */
export const RECOVERY_WINDOW_SECONDS = 15 * 60;

export interface AuthRouteContext {
  requestId: string;
  body: unknown;
}

/** Wraps an auth route: Idempotency-Key on mutations, JSON body, uniform errors. */
export function authRoute(
  handler: (request: Request, ctx: AuthRouteContext) => Promise<NextResponse>,
  options: { idempotent?: boolean } = {}
) {
  return async (request: Request): Promise<NextResponse> => {
    const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
    try {
      if (options.idempotent !== false && request.method !== 'GET') {
        const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
        try {
          normalizeIdempotencyKey(rawKey);
        } catch (err) {
          throw new DomainError('VALIDATION_ERROR', 400, (err as Error).message, {
            code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY'
          });
        }
      }
      const body = request.method === 'GET' ? {} : await parseJsonBody(request);
      const res = await handler(request, { requestId, body });
      res.headers.set('X-Request-Id', requestId);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } catch (err) {
      return jsonErrorResponse(err, requestId);
    }
  };
}

export function webOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_WEB_URL?.trim();
  return (configured || new URL(request.url).origin).replace(/\/+$/, '');
}

export function confirmUrl(request: Request, locale: 'fr' | 'en'): string {
  return `${webOrigin(request)}/${locale}/auth/confirm`;
}

/** Mints the app session from a Supabase session (roles from the database) and sets cookies. */
export async function respondWithSupabaseSession(
  request: Request,
  state: AuthSessionState,
  body: Record<string, unknown>,
  options: { status?: number; recovery?: boolean; recoveryOnly?: boolean; displayNameHint?: string; existingSid?: string } = {}
): Promise<NextResponse> {
  const mobile = isMobileClient(request);
  const directory = await loadActorDirectory(state.userId, { fresh: true, accessToken: state.accessToken });
  if (directory.isBlocked) {
    throw new AuthServiceError('ACCOUNT_BLOCKED', 403, 'This account is suspended.');
  }
  const actor: RequestActor = buildActor(state, directory, mobile ? 'mobile' : 'web', options.existingSid);
  if (options.recovery) actor.recoveryUntil = Math.floor(Date.now() / 1000) + RECOVERY_WINDOW_SECONDS;
  if (options.recoveryOnly) {
    actor.recoveryOnly = true;
    actor.exp = Math.min(actor.exp ?? Infinity, Math.floor(Date.now() / 1000) + RECOVERY_WINDOW_SECONDS);
  }

  // Keep the profile used by the data layer in step (memory mode); Postgres mode reads the table.
  try {
    const repos = createDataAccess({ mode: resolveExecutionMode(), actor, requestId: globalThis.crypto.randomUUID() });
    await repos.account.ensureProfile(directory.displayName ?? options.displayNameHint, directory.phoneE164 ?? undefined);
  } catch {
    // Not ported in this data mode: the database trigger already created the profile.
  }

  return sessionResponse(request, actor, state.refreshToken, {
    authenticated: true,
    userId: actor.userId,
    email: actor.email,
    aal: actor.aal,
    // Phone is mandatory: older accounts without one are sent to "My account" to add it.
    phoneMissing: !directory.phoneE164,
    ...body,
    ...(mobile ? { refreshToken: state.refreshToken } : {})
  }, options.status ?? 200);
}

export async function sessionResponse(
  request: Request,
  actor: RequestActor,
  refreshToken: string | null,
  body: Record<string, unknown>,
  status = 200
): Promise<NextResponse> {
  const nowSec = Math.floor(Date.now() / 1000);
  const enrichedActor: RequestActor = {
    ...actor,
    sid: actor.sid ?? globalThis.crypto.randomUUID(),
    iat: actor.iat ?? nowSec
  };
  const expSeconds = enrichedActor.exp ?? nowSec + 86400;
  const device = parseDeviceLabel(request);
  registerSession({
    sid: enrichedActor.sid!,
    userId: enrichedActor.userId,
    clientType: device.clientType,
    deviceLabel: device.deviceLabel,
    ipHint: device.ipHint,
    expSeconds
  });

  // Security alert: notify user in-app + Web Push when signing in on a new device
  try {
    const store = getMemoryStore();
    const nowMs = Date.now();
    const recentDup = store.notifications.some(
      (n) =>
        n.recipientUserId === enrichedActor.userId &&
        n.notificationType === 'security_new_device' &&
        String(n.payload.deviceLabel ?? '') === device.deviceLabel &&
        nowMs - Date.parse(n.createdAt) < 15 * 60_000
    );
    if (!recentDup) {
      store.notifications.unshift({
        id: globalThis.crypto.randomUUID(),
        recipientUserId: enrichedActor.userId,
        notificationType: 'security_new_device',
        payload: {
          deviceLabel: device.deviceLabel,
          clientType: device.clientType,
          ipHint: device.ipHint
        },
        readAt: null,
        createdAt: new Date().toISOString()
      });
      const userSubs = Array.from(store.webPushSubscriptions?.values() ?? []).filter(
        (s) => s.userId === enrichedActor.userId && s.endpoint.startsWith('https://')
      );
      if (userSubs.length > 0) {
        dispatchWebPushNotifications(userSubs, {
          title: 'AfroLink Sécurité · Nouvelle connexion',
          body: `Connexion détectée depuis : ${device.deviceLabel}.`
        });
      }
      persistMemoryStoreToDisk();
    }
  } catch {
    // Non-blocking security telemetry
  }
  const token = await mintSignedSessionCookie(enrichedActor);
  const maxAge = secondsUntil(enrichedActor.exp);
  const res = NextResponse.json(
    { ...body, sid: enrichedActor.sid, expiresAt: new Date(expSeconds * 1000).toISOString() },
    { status }
  );
  res.headers.append('Set-Cookie', buildSetSessionCookieHeader(token, maxAge));
  if (refreshToken) {
    const refreshAge = isMobileClient(request) ? MOBILE_REFRESH_TTL_SECONDS : Math.max(maxAge, 30 * 24 * 3600);
    res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, refreshAge));
  }
  return res;
}

/** Password accepted but an authenticator code is still needed: no app session yet. */
export function pendingMfaResponse(request: Request, refreshToken: string): NextResponse {
  const mobile = isMobileClient(request);
  const res = NextResponse.json(
    { authenticated: false, mfaRequired: true, ...(mobile ? { refreshToken } : {}) },
    { status: 200 }
  );
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, PENDING_MFA_SECONDS));
  return res;
}

export function signedOutResponse(body: Record<string, unknown> = { authenticated: false, signedOut: true }): NextResponse {
  const res = NextResponse.json(body, { status: 200 });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildClearRefreshCookieHeader());
  return res;
}

export function requireActor(actor: RequestActor | null): RequestActor {
  if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
  if (actor.isBlocked) throw new DomainError('FORBIDDEN', 403, 'Account is blocked.');
  return actor;
}

/** Supabase rotates refresh tokens on every use: store the new one (cookie, or body for mobile). */
export function withRotatedRefresh(
  request: Request,
  body: Record<string, unknown>,
  refreshToken: string,
  actor: RequestActor,
  status = 200
): NextResponse {
  const mobile = isMobileClient(request);
  const res = NextResponse.json(mobile ? { ...body, refreshToken } : body, { status });
  const maxAge = mobile ? MOBILE_REFRESH_TTL_SECONDS : secondsUntil(actor.exp);
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, maxAge));
  return res;
}

/** Fixed codes accepted by the local demo authenticator (never in Supabase mode). */
export const DEMO_TOTP_CODES = new Set(['000000', '123456']);
export const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';
