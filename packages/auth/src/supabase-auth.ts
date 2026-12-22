/**
 * Server-side Supabase Auth service (AFROLINK_AUTH_MODE=supabase).
 *
 * Browsers and the mobile app never talk to Supabase directly (ADR 0003): they call
 * /api/v1/auth/* (web, mobile) or /api/admin/auth/* (admin), which use this module.
 * Identity, password and MFA are handled by Supabase Auth; roles, organisations and
 * the blocked flag are always read from the database, never from the request.
 */
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';
import type { OrgMemberRole, StaffRoleKey } from '@afrolink/schemas';
import type { AuthenticatorAssuranceLevel, OrgMembership, RequestActor } from './index';
import { isSessionRevoked, markUserBlocked } from './session-registry';

export type AuthMode = 'local' | 'supabase';
export type SessionKind = 'web' | 'admin' | 'mobile';

/** How long a session lasts from sign-in (decision 4 of the auth plan). */
export const SESSION_TTL_SECONDS: Record<SessionKind, number> = {
  web: 7 * 24 * 3600,
  admin: 8 * 3600,
  mobile: 24 * 3600 // renewed silently with the refresh token (POST /auth/refresh)
};

/** Mobile keeps its refresh token for this long (renewed at each refresh). */
export const MOBILE_REFRESH_TTL_SECONDS = 180 * 24 * 3600;

export class AuthServiceError extends Error {
  constructor(
    public readonly code: string,
    public readonly httpStatus: number,
    message: string
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

export function isAuthServiceError(err: unknown): err is AuthServiceError {
  return err instanceof AuthServiceError;
}

export function resolveAuthMode(): AuthMode {
  return process.env.AFROLINK_AUTH_MODE === 'supabase' ? 'supabase' : 'local';
}

function deployedEnvironment(): boolean {
  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  return env === 'staging' || env === 'production';
}

/** Demo sign-in (no password, roles from the request) only on a developer machine. */
export function isDemoAuthAllowed(): boolean {
  return resolveAuthMode() === 'local' && !deployedEnvironment();
}

export function assertDemoAuthAllowed(): void {
  if (!isDemoAuthAllowed()) {
    throw new AuthServiceError('DEMO_AUTH_DISABLED', 403, 'Demo sign-in is disabled in this environment.');
  }
}

// -----------------------------------------------------------------------------
// Clients
// -----------------------------------------------------------------------------

function readConfig(): { url: string; anonKey: string; serviceKey: string | undefined } {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new AuthServiceError('AUTH_NOT_CONFIGURED', 503, 'Supabase Auth is not configured (SUPABASE_URL / SUPABASE_ANON_KEY).');
  }
  return { url, anonKey, serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY };
}

function anonClient(): SupabaseClient {
  const { url, anonKey } = readConfig();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

function authenticatedUserClient(accessToken: string): SupabaseClient {
  const { url, anonKey } = readConfig();
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

let serviceClientCache: SupabaseClient | null = null;
function tryServiceClient(): SupabaseClient | null {
  if (serviceClientCache) return serviceClientCache;
  const { url, serviceKey } = readConfig();
  if (!serviceKey) return null;
  serviceClientCache = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  return serviceClientCache;
}

function serviceClient(): SupabaseClient {
  const client = tryServiceClient();
  if (!client) {
    throw new AuthServiceError('AUTH_NOT_CONFIGURED', 503, 'SUPABASE_SERVICE_ROLE_KEY is required to read roles.');
  }
  return client;
}

// -----------------------------------------------------------------------------
// Session state
// -----------------------------------------------------------------------------

export interface AuthSessionState {
  userId: string;
  email: string | undefined;
  accessToken: string;
  refreshToken: string;
  aal: AuthenticatorAssuranceLevel;
  /** Unix seconds of the first-factor sign-in (password / email link). */
  authTime: number;
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  const part = token.split('.')[1];
  if (!part) return {};
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function stateFromSession(session: Session): AuthSessionState {
  const claims = decodeJwtPayload(session.access_token);
  const amr = Array.isArray(claims.amr) ? (claims.amr as Array<{ method?: string; timestamp?: number }>) : [];
  const firstFactor = amr.filter((e) => e.method !== 'totp' && typeof e.timestamp === 'number');
  const iat = typeof claims.iat === 'number' ? claims.iat : Math.floor(Date.now() / 1000);
  const authTime = firstFactor.length > 0 ? Math.min(...firstFactor.map((e) => e.timestamp!)) : iat;
  return {
    userId: session.user.id,
    email: session.user.email ?? undefined,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    aal: claims.aal === 'aal2' ? 'aal2' : 'aal1',
    authTime
  };
}

function mapAuthError(err: { message?: string; code?: string; status?: number } | null): AuthServiceError {
  const code = err?.code ?? '';
  const msg = (err?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return new AuthServiceError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect.');
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return new AuthServiceError('EMAIL_NOT_CONFIRMED', 403, 'Email address not confirmed yet.');
  }
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered')) {
    return new AuthServiceError('EMAIL_TAKEN', 409, 'An account already exists with this email.');
  }
  if (code === 'weak_password' || msg.includes('password should')) {
    return new AuthServiceError('PASSWORD_WEAK', 422, 'Password is too weak.');
  }
  if (msg.includes('aal2 session is required')) {
    return new AuthServiceError('MFA_REQUIRED', 403, 'Enter your authenticator code to continue.');
  }
  if (code === 'same_password') {
    return new AuthServiceError('SAME_PASSWORD', 422, 'The new password must be different.');
  }
  if (code === 'mfa_verification_failed' || msg.includes('invalid totp') || msg.includes('invalid code')) {
    return new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid verification code.');
  }
  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid') && msg.includes('token')) {
    return new AuthServiceError('LINK_EXPIRED', 400, 'This link is invalid or has expired.');
  }
  if (code === 'refresh_token_not_found' || code === 'refresh_token_already_used' || code === 'session_not_found') {
    return new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
  }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || err?.status === 429) {
    return new AuthServiceError('RATE_LIMITED', 429, 'Too many attempts. Please wait a moment.');
  }
  if (
    err?.status === 0 ||
    msg.includes('fetch failed') ||
    msg.includes('enotfound') ||
    msg.includes('etimedout') ||
    msg.includes('econnrefused') ||
    msg.includes('network') ||
    msg.includes('timeout')
  ) {
    return new AuthServiceError(
      'AUTH_SERVICE_UNREACHABLE',
      503,
      'Authentication service is temporarily unreachable.'
    );
  }
  return new AuthServiceError('AUTH_ERROR', 400, err?.message ?? 'Authentication failed.');
}

/** Opens a short-lived Supabase client on the user's session (refresh token rotates). */
async function openSession(refreshToken: string | null | undefined): Promise<{ client: SupabaseClient; state: AuthSessionState }> {
  if (!refreshToken) {
    throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
  }
  const client = anonClient();
  const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) throw mapAuthError(error ?? { code: 'session_not_found' });
  return { client, state: stateFromSession(data.session) };
}

async function currentState(client: SupabaseClient): Promise<AuthSessionState> {
  const { data } = await client.auth.getSession();
  if (!data.session) throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired.');
  return stateFromSession(data.session);
}

// -----------------------------------------------------------------------------
// Sign-up / sign-in / tokens
// -----------------------------------------------------------------------------

export async function supabaseSignUp(input: {
  email: string;
  password: string;
  displayName: string;
  phoneE164: string;
  locale: 'fr' | 'en';
  redirectTo: string;
}): Promise<{ needsConfirmation: boolean; state: AuthSessionState | null }> {
  const { data, error } = await anonClient().auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: input.redirectTo,
      data: { display_name: input.displayName, phone_e164: input.phoneE164, preferred_locale: input.locale }
    }
  });
  if (error) throw mapAuthError(error);
  return { needsConfirmation: !data.session, state: data.session ? stateFromSession(data.session) : null };
}

export interface SignInResult {
  state: AuthSessionState;
  /** True when the account has a verified authenticator and the session is still aal1. */
  mfaRequired: boolean;
  hasVerifiedFactor: boolean;
}

export async function supabaseSignIn(email: string, password: string): Promise<SignInResult> {
  if (!deployedEnvironment() && isSupabaseCircuitOpen()) {
    throw new AuthServiceError(
      'AUTH_SERVICE_UNREACHABLE',
      503,
      'Authentication service is temporarily unreachable.'
    );
  }
  const client = anonClient();
  let data: { session: Session | null } | null = null;
  let error: { message?: string; code?: string; status?: number } | null = null;
  try {
    const res = await withTimeout(
      client.auth.signInWithPassword({ email, password }),
      deployedEnvironment() ? 8000 : 2500
    );
    data = res.data;
    error = res.error;
  } catch (err) {
    tripSupabaseCircuit();
    throw mapAuthError({ message: err instanceof Error ? err.message : 'fetch failed', status: 0 });
  }
  if (error || !data?.session) {
    const mapped = mapAuthError(error);
    if (mapped.code === 'AUTH_SERVICE_UNREACHABLE') tripSupabaseCircuit();
    throw mapped;
  }
  clearSupabaseCircuit();
  const state = stateFromSession(data.session);
  const factors = await listVerifiedTotp(client);
  return { state, hasVerifiedFactor: factors.length > 0, mfaRequired: factors.length > 0 && state.aal !== 'aal2' };
}

export async function supabaseRefresh(refreshToken: string): Promise<AuthSessionState> {
  return (await openSession(refreshToken)).state;
}

export async function supabaseSignOut(refreshToken: string | null | undefined, everywhere: boolean): Promise<void> {
  if (!refreshToken) return;
  try {
    const { client } = await openSession(refreshToken);
    await client.auth.signOut({ scope: everywhere ? 'global' : 'local' });
  } catch {
    // Already expired: nothing to revoke.
  }
}

export async function supabaseVerifyEmailToken(
  tokenHash: string,
  type: 'email' | 'signup' | 'recovery' | 'email_change' | 'invite' | 'magiclink'
): Promise<AuthSessionState> {
  const client = anonClient();
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.session) throw mapAuthError(error ?? { code: 'otp_expired' });
  return stateFromSession(data.session);
}

export async function supabaseSendPasswordReset(email: string, redirectTo: string): Promise<void> {
  const { error } = await anonClient().auth.resetPasswordForEmail(email, { redirectTo });
  // Never reveal whether the address exists; only surface rate limiting.
  if (error && (error.status === 429 || error.code?.startsWith('over_'))) throw mapAuthError(error);
}

export async function supabaseResendConfirmation(email: string, redirectTo: string): Promise<void> {
  const { error } = await anonClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } });
  if (error && (error.status === 429 || error.code?.startsWith('over_'))) throw mapAuthError(error);
}

export async function supabaseUpdatePassword(refreshToken: string | null | undefined, newPassword: string): Promise<AuthSessionState> {
  const { client } = await openSession(refreshToken);
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw mapAuthError(error);
  return currentState(client);
}

export async function supabaseChangePassword(
  refreshToken: string | null | undefined,
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<AuthSessionState> {
  // Re-check the current password before changing it, then revoke the temporary check session.
  const checkClient = anonClient();
  const check = await checkClient.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) throw mapAuthError(check.error);
  await checkClient.auth.signOut({ scope: 'local' }).catch(() => undefined);
  return supabaseUpdatePassword(refreshToken, newPassword);
}

// -----------------------------------------------------------------------------
// MFA (TOTP)
// -----------------------------------------------------------------------------

export interface TotpFactor {
  id: string;
  friendlyName: string | null;
  createdAt: string;
}

async function listVerifiedTotp(client: SupabaseClient): Promise<TotpFactor[]> {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) throw mapAuthError(error);
  return (data?.totp ?? [])
    .filter((f) => f.status === 'verified')
    .map((f) => ({ id: f.id, friendlyName: f.friendly_name ?? null, createdAt: f.created_at }));
}

export async function supabaseListFactors(refreshToken: string | null | undefined): Promise<{ factors: TotpFactor[]; state: AuthSessionState }> {
  const { client, state } = await openSession(refreshToken);
  return { factors: await listVerifiedTotp(client), state };
}

/** Second step of sign-in: verifies a code against the user's authenticator(s). */
export async function supabaseVerifyMfa(refreshToken: string | null | undefined, code: string): Promise<AuthSessionState> {
  const { client } = await openSession(refreshToken);
  const factors = await listVerifiedTotp(client);
  if (factors.length === 0) {
    throw new AuthServiceError('MFA_NOT_ENROLLED', 409, 'No authenticator is set up for this account.');
  }
  let lastError: AuthServiceError | null = null;
  for (const factor of factors) {
    const { error } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (!error) return currentState(client);
    lastError = mapAuthError(error);
  }
  throw lastError ?? new AuthServiceError('INVALID_MFA_CODE', 400, 'Invalid verification code.');
}

export interface TotpEnrollment {
  factorId: string;
  qrCode: string | null;
  secret: string;
  uri: string;
  refreshToken: string;
}

export async function supabaseEnrollTotp(refreshToken: string | null | undefined, label: string): Promise<TotpEnrollment> {
  const { client } = await openSession(refreshToken);
  // Remove abandoned, never-verified enrolments so the user can start again.
  const { data: existing } = await client.auth.mfa.listFactors();
  for (const f of existing?.all ?? []) {
    if (f.factor_type === 'totp' && f.status !== 'verified') {
      await client.auth.mfa.unenroll({ factorId: f.id });
    }
  }
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `${label} · ${new Date().toISOString().slice(0, 16)}`
  });
  if (error || !data) throw mapAuthError(error);
  const state = await currentState(client);
  return {
    factorId: data.id,
    qrCode: data.totp.qr_code ?? null,
    secret: data.totp.secret,
    uri: data.totp.uri,
    refreshToken: state.refreshToken
  };
}

export async function supabaseVerifyEnrollment(
  refreshToken: string | null | undefined,
  factorId: string,
  code: string
): Promise<AuthSessionState> {
  const { client } = await openSession(refreshToken);
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw mapAuthError(error);
  return currentState(client);
}

export async function supabaseUnenrollTotp(refreshToken: string | null | undefined, factorId: string): Promise<AuthSessionState> {
  const { client, state } = await openSession(refreshToken);
  if (state.aal !== 'aal2') {
    throw new AuthServiceError('MFA_REQUIRED', 403, 'Confirm with your authenticator first.');
  }
  const { error } = await client.auth.mfa.unenroll({ factorId });
  if (error) throw mapAuthError(error);
  // Refresh so the new token reflects the remaining factors.
  const { data, error: refreshError } = await client.auth.refreshSession();
  if (refreshError || !data.session) return state;
  return stateFromSession(data.session);
}

// -----------------------------------------------------------------------------
// Directory: roles, organisations, blocked flag, phone — always from the database
// -----------------------------------------------------------------------------

export interface ActorDirectory {
  displayName: string | null;
  phoneE164: string | null;
  isBlocked: boolean;
  staffRoles: StaffRoleKey[];
  orgMemberships: OrgMembership[];
}

const DIRECTORY_CACHE_MS = 30_000;
const directoryCache = new Map<string, { at: number; value: ActorDirectory }>();
const SUPABASE_OUTAGE_KEY = '__AFROLINK_SUPABASE_OUTAGE_UNTIL__';
const SUPABASE_OUTAGE_COOLDOWN_MS = 60_000;

function isSupabaseCircuitOpen(): boolean {
  const until = (globalThis as Record<string, unknown>)[SUPABASE_OUTAGE_KEY];
  return typeof until === 'number' && Date.now() < until;
}

function tripSupabaseCircuit(): void {
  (globalThis as Record<string, unknown>)[SUPABASE_OUTAGE_KEY] =
    Date.now() + SUPABASE_OUTAGE_COOLDOWN_MS;
}

function clearSupabaseCircuit(): void {
  (globalThis as Record<string, unknown>)[SUPABASE_OUTAGE_KEY] = 0;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function loadActorDirectory(
  userId: string,
  options: { fresh?: boolean; accessToken?: string } = {}
): Promise<ActorDirectory> {
  const cached = directoryCache.get(userId);
  if (!options.fresh && cached && Date.now() - cached.at < DIRECTORY_CACHE_MS) return cached.value;

  if (isSupabaseCircuitOpen()) {
    throw new AuthServiceError('DIRECTORY_UNAVAILABLE', 503, 'Could not load account permissions.');
  }

  const db =
    tryServiceClient() ??
    (options.accessToken ? authenticatedUserClient(options.accessToken) : serviceClient());
  const nowIso = new Date().toISOString();
  const timeoutMs = deployedEnvironment() ? 4500 : 1800;
  let profile: { data: unknown; error: unknown };
  let roles: { data: unknown; error: unknown };
  let members: { data: unknown; error: unknown };
  try {
    [profile, roles, members] = await withTimeout(
      Promise.all([
        db.from('profiles').select('display_name, phone_e164, is_blocked, deletion_requested_at').eq('id', userId).maybeSingle(),
        db.from('user_roles').select('role_key, expires_at').eq('user_id', userId),
        db.from('organization_members').select('organization_id, member_role, status').eq('user_id', userId).eq('status', 'active')
      ]),
      timeoutMs
    );
  } catch {
    tripSupabaseCircuit();
    throw new AuthServiceError('DIRECTORY_UNAVAILABLE', 503, 'Could not load account permissions.');
  }
  if (profile.error || roles.error || members.error) {
    tripSupabaseCircuit();
    throw new AuthServiceError('DIRECTORY_UNAVAILABLE', 503, 'Could not load account permissions.');
  }
  clearSupabaseCircuit();
  const p = profile.data as { display_name: string; phone_e164: string | null; is_blocked: boolean; deletion_requested_at: string | null } | null;
  const value: ActorDirectory = {
    displayName: p?.display_name ?? null,
    phoneE164: p?.phone_e164 ?? null,
    isBlocked: Boolean(p?.is_blocked) || Boolean(p?.deletion_requested_at),
    staffRoles: ((roles.data ?? []) as Array<{ role_key: StaffRoleKey; expires_at: string | null }>)
      .filter((r) => !r.expires_at || r.expires_at > nowIso)
      .map((r) => r.role_key),
    orgMemberships: ((members.data ?? []) as Array<{ organization_id: string; member_role: OrgMemberRole }>).map((m) => ({
      organizationId: m.organization_id,
      role: m.member_role
    }))
  };
  directoryCache.set(userId, { at: Date.now(), value });
  return value;
}

export function forgetActorDirectory(userId: string): void {
  directoryCache.delete(userId);
}

export async function updateProfilePhone(
  userId: string,
  phoneE164: string,
  accessToken?: string
): Promise<void> {
  const db =
    tryServiceClient() ??
    (accessToken ? authenticatedUserClient(accessToken) : serviceClient());
  const { error } = await db
    .from('profiles')
    .update({ phone_e164: phoneE164, phone_verified_at: null })
    .eq('id', userId);
  if (error) throw new AuthServiceError('PHONE_UPDATE_FAILED', 400, 'Could not save the phone number.');
  forgetActorDirectory(userId);
}

/** Builds the app session (signed cookie payload) from a Supabase session + the database. */
export function buildActor(
  state: AuthSessionState,
  directory: ActorDirectory,
  kind: SessionKind,
  existingSid?: string
): RequestActor {
  const now = Math.floor(Date.now() / 1000);
  // Web & mobile sessions slide on silent refresh; admin stays strictly bounded.
  const exp =
    kind === 'admin'
      ? state.authTime + SESSION_TTL_SECONDS.admin
      : now + SESSION_TTL_SECONDS[kind];
  if (exp <= now) {
    throw new AuthServiceError('SESSION_EXPIRED', 401, 'Session expired. Please sign in again.');
  }
  return {
    userId: state.userId,
    email: state.email,
    aal: state.aal,
    isBlocked: directory.isBlocked,
    staffRoles: directory.staffRoles,
    orgMemberships: directory.orgMemberships,
    sid: existingSid ?? globalThis.crypto.randomUUID(),
    iat: now,
    exp
  };
}

/** Re-reads roles / blocked flag for an existing session so revocations apply immediately. */
export async function hydrateActor(actor: RequestActor | null): Promise<RequestActor | null> {
  if (!actor) return null;
  if (isSessionRevoked(actor)) return null;
  if (resolveAuthMode() !== 'supabase') return actor;
  if (!tryServiceClient() && !deployedEnvironment()) {
    // Local dev without SUPABASE_SERVICE_ROLE_KEY: reuse cached RLS directory when fresh,
    // otherwise keep the HMAC-signed claims verified from Supabase Auth + RLS at sign-in/refresh.
    const cached = directoryCache.get(actor.userId);
    if (cached && Date.now() - cached.at < DIRECTORY_CACHE_MS) {
      if (cached.value.isBlocked) {
        markUserBlocked(actor.userId, true);
        return null;
      }
      return {
        ...actor,
        isBlocked: cached.value.isBlocked,
        staffRoles: cached.value.staffRoles,
        orgMemberships: cached.value.orgMemberships
      };
    }
    return actor;
  }
  try {
    const dir = await loadActorDirectory(actor.userId);
    if (dir.isBlocked) {
      markUserBlocked(actor.userId, true);
      return null;
    }
    return { ...actor, isBlocked: dir.isBlocked, staffRoles: dir.staffRoles, orgMemberships: dir.orgMemberships };
  } catch {
    if (!deployedEnvironment()) {
      // Local dev resilience when Supabase Cloud is unreachable: keep HMAC-verified session claims.
      return actor;
    }
    // Fail closed in production/staging: without the directory the session keeps no privileges.
    return { ...actor, staffRoles: [], orgMemberships: [] };
  }
}
