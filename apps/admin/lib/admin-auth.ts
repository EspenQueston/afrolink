import { NextResponse } from 'next/server';
import {
  AuthServiceError,
  buildActor,
  buildClearRefreshCookieHeader,
  buildClearSessionCookieHeader,
  buildSetRefreshCookieHeader,
  buildSetSessionCookieHeader,
  getAdminDeviceLimit,
  listActiveAdminSessions,
  loadActorDirectory,
  mintSignedSessionCookie,
  parseDeviceLabel,
  registerSession,
  secondsUntil,
  type AuthSessionState,
  type PublicTrackedSession,
  type RequestActor
} from '@afrolink/auth';
import {
  DomainError,
  getMemoryStore,
  normalizeIdempotencyKey,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { ADMIN_RESPONSE_HEADERS, adminErrorResponse, parseAdminJsonBody } from '@/lib/admin-api';

/** Password accepted, authenticator step pending: 10 minutes. */
const PENDING_MFA_SECONDS = 10 * 60;

export function adminAuthRoute(
  handler: (request: Request, ctx: { requestId: string; body: unknown }) => Promise<NextResponse>
) {
  return async (request: Request): Promise<NextResponse> => {
    const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
    try {
      if (request.method !== 'GET') {
        const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
        try {
          normalizeIdempotencyKey(rawKey);
        } catch (err) {
          throw new DomainError('VALIDATION_ERROR', 400, (err as Error).message, {
            code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY'
          });
        }
      }
      const body = request.method === 'GET' ? {} : await parseAdminJsonBody(request);
      const res = await handler(request, { requestId, body });
      for (const [k, v] of Object.entries(ADMIN_RESPONSE_HEADERS)) res.headers.set(k, v);
      res.headers.set('X-Request-Id', requestId);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    } catch (err) {
      return adminErrorResponse(err, requestId);
    }
  };
}

/** Only accounts with an active staff role (from user_roles) may use the back-office. */
export async function assertStaff(userId: string, accessToken?: string) {
  const directory = await loadActorDirectory(userId, { fresh: true, accessToken });
  if (directory.isBlocked) throw new AuthServiceError('ACCOUNT_BLOCKED', 403, 'This account is suspended.');
  if (directory.staffRoles.length === 0) {
    throw new AuthServiceError('FORBIDDEN', 403, 'This account has no back-office access.');
  }
  return directory;
}

/**
 * Enforces the Admin Panel concurrent device limit:
 * - Administrators (`admin`): max 3 active devices
 * - Other staff members (`verifier`, `moderator`, `editor`, `sales`): max 2 active devices
 */
export function checkAdminDeviceLimit(
  userId: string,
  staffRoles: readonly string[],
  currentSid?: string | null
):
  | { allowed: true; maxDevices: number; activeSessions: PublicTrackedSession[] }
  | {
      allowed: false;
      maxDevices: number;
      isAdmin: boolean;
      activeSessions: PublicTrackedSession[];
      response: NextResponse;
    } {
  const maxDevices = getAdminDeviceLimit(staffRoles);
  const isAdmin = staffRoles.includes('admin');
  const activeSessions = listActiveAdminSessions(userId, currentSid);
  const otherSessions = currentSid
    ? activeSessions.filter((s) => s.sid !== currentSid)
    : activeSessions;

  if (otherSessions.length >= maxDevices) {
    const response = NextResponse.json(
      {
        error: 'DEVICE_LIMIT_REACHED',
        code: 'DEVICE_LIMIT_REACHED',
        maxDevices,
        isAdmin,
        activeSessions: otherSessions,
        message: isAdmin
          ? `Limite de ${maxDevices} appareils atteinte. Déconnectez l’un de vos appareils ci-dessous pour vous connecter ici.`
          : `Vous êtes déjà connecté sur ${maxDevices} appareils. Déconnectez-vous sur l’un d’eux ou demandez à un administrateur de libérer un accès.`
      },
      { status: 403 }
    );
    return { allowed: false, maxDevices, isAdmin, activeSessions: otherSessions, response };
  }

  return { allowed: true, maxDevices, activeSessions };
}

/** Registers a verified Admin Panel device session in the live session registry. */
export function recordAdminSession(request: Request, actor: RequestActor): void {
  const sid = actor.sid;
  if (!sid) return;
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const profile = store.profiles.get(actor.userId);
  const device = parseDeviceLabel(request);
  registerSession({
    sid,
    userId: actor.userId,
    email: profile?.email ?? actor.email ?? null,
    displayName: profile?.displayName ?? actor.email?.split('@')[0] ?? 'Staff',
    roleLabel: actor.staffRoles.join(', '),
    clientType: 'admin',
    deviceLabel: device.deviceLabel,
    ipHint: device.ipHint,
    expSeconds: actor.exp ?? Math.floor(Date.now() / 1000) + 8 * 3600
  });
}

export function adminPendingResponse(refreshToken: string, body: Record<string, unknown>): NextResponse {
  const res = NextResponse.json({ authenticated: false, mfaRequired: true, ...body });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, PENDING_MFA_SECONDS));
  return res;
}

export function adminRotatedResponse(refreshToken: string, body: Record<string, unknown>): NextResponse {
  const res = NextResponse.json(body);
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(refreshToken, PENDING_MFA_SECONDS));
  return res;
}

/** aal2 reached: 8-hour back-office session, MFA asked again at the next sign-in. */
export async function adminSessionResponse(
  state: AuthSessionState,
  request?: Request
): Promise<NextResponse> {
  if (state.aal !== 'aal2') throw new AuthServiceError('MFA_REQUIRED', 403, 'Authenticator code required.');
  const directory = await assertStaff(state.userId, state.accessToken);
  const actor = buildActor(state, directory, 'admin');
  if (!actor.sid) actor.sid = globalThis.crypto.randomUUID();
  if (!actor.iat) actor.iat = Math.floor(Date.now() / 1000);

  const cap = checkAdminDeviceLimit(actor.userId, actor.staffRoles, actor.sid);
  if (!cap.allowed) return cap.response;

  if (request) {
    recordAdminSession(request, actor);
  }

  const token = await mintSignedSessionCookie(actor);
  const maxAge = secondsUntil(actor.exp);
  const res = NextResponse.json({
    verified: true,
    mfaVerified: true,
    aal: 'aal2',
    userId: actor.userId,
    staffRoles: actor.staffRoles,
    expiresAt: actor.exp
  });
  res.headers.append('Set-Cookie', buildSetSessionCookieHeader(token, maxAge));
  res.headers.append('Set-Cookie', buildSetRefreshCookieHeader(state.refreshToken, maxAge));
  return res;
}

export function adminSignedOutResponse(): NextResponse {
  const res = NextResponse.json({ authenticated: false, signedOut: true });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader());
  res.headers.append('Set-Cookie', buildClearRefreshCookieHeader());
  return res;
}
