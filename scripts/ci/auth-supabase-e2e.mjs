// End-to-end check of AFROLINK_AUTH_MODE=supabase against a real Supabase stack (local Docker).
//
// Prerequisites (see docs/architecture/authentication.md):
//   1. supabase start   (this repo's supabase/ folder: migrations, auth config, email templates)
//   2. web + admin running with AFROLINK_AUTH_MODE=supabase, SUPABASE_URL, SUPABASE_ANON_KEY,
//      SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_WEB_URL=<web origin>
//   3. node scripts/ci/auth-supabase-e2e.mjs
// Env overrides: AUTH_E2E_WEB, AUTH_E2E_ADMIN, AUTH_E2E_MAILPIT, AUTH_E2E_DB_CONTAINER.
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const WEB = process.env.AUTH_E2E_WEB ?? 'http://localhost:3000';
const ADMIN = process.env.AUTH_E2E_ADMIN ?? 'http://localhost:3001';
const MAILPIT = process.env.AUTH_E2E_MAILPIT ?? 'http://127.0.0.1:54324';
const DB_CONTAINER = process.env.AUTH_E2E_DB_CONTAINER ?? 'supabase_db_afrolink';

let failures = 0;
function check(cond, label, extra) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : ''}`);
  if (!cond) failures += 1;
}

function jar() {
  const cookies = new Map();
  return {
    header: () => [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
    store(res) {
      for (const sc of res.headers.getSetCookie()) {
        const [pair] = sc.split(';');
        const i = pair.indexOf('=');
        const name = pair.slice(0, i).trim();
        const value = pair.slice(i + 1).trim();
        if (/Max-Age=0/i.test(sc) || value === '') cookies.delete(name);
        else cookies.set(name, value);
      }
    },
    has: (n) => cookies.has(n)
  };
}

async function call(base, j, method, path, body, extraHeaders = {}) {
  const headers = { Accept: 'application/json', ...extraHeaders };
  if (j.header()) headers.Cookie = j.header();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['Idempotency-Key'] = `t-${crypto.randomUUID()}`;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  j.store(res);
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 200) }; }
  return { status: res.status, data };
}

function totp(secretB32, offset = 0) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secretB32.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30) + offset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', key).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
  return code;
}

async function latestLink(to, type) {
  for (let i = 0; i < 20; i += 1) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    for (const m of list.messages ?? []) {
      const full = await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json();
      const html = full.HTML ?? '';
      const match = html.match(/href="([^"]*token_hash=([^&"]+)&(?:amp;)?type=([a-z_]+))"/);
      if (match && match[3] === type) return { url: match[1].replace(/&amp;/g, '&'), tokenHash: match[2], type: match[3], subject: full.Subject, html };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

const sql = (q) => execSync(`docker exec ${DB_CONTAINER} psql -U postgres -tA -c "${q.replace(/"/g, '\\"')}"`).toString().trim();

const email = `amina.${Date.now()}@example.com`;
const password = 'Guangzhou2026';
const user = jar();

// 1. Validation
let r = await call(WEB, user, 'POST', '/api/v1/auth/sign-up', { email, password, displayName: 'Amina Diallo', phone: { country: 'FR', number: '612345678' }, acceptTerms: true, locale: 'fr' });
check(r.status === 422, 'sign-up refuses a French phone number', r);
r = await call(WEB, user, 'POST', '/api/v1/auth/sign-up', { email, password: 'short', displayName: 'Amina Diallo', phone: { country: 'CN', number: '138 1234 5678' }, acceptTerms: true, locale: 'fr' });
check(r.status === 422, 'sign-up refuses a weak password', r);

// 2. Sign-up -> confirmation email
r = await call(WEB, user, 'POST', '/api/v1/auth/sign-up', { email, password, displayName: 'Amina Diallo', phone: { country: 'CN', number: '138 1234 5678' }, acceptTerms: true, locale: 'fr' });
check(r.status === 201 && r.data.needsConfirmation === true, 'sign-up accepted, confirmation needed', r);
check(sql(`select phone_e164 from public.profiles p join auth.users u on u.id = p.id where u.email = '${email}'`) === '+8613812345678', 'profile created with phone +8613812345678');

r = await call(WEB, user, 'POST', '/api/v1/auth/session', { email, password });
check(r.status === 403 && r.data.code === 'EMAIL_NOT_CONFIRMED', 'sign-in blocked until email confirmed', r);

const confirm = await latestLink(email, 'email');
check(Boolean(confirm), 'confirmation email received (Mailpit)', confirm);
check(confirm?.url.startsWith(`${WEB}/fr/auth/confirm?token_hash=`), 'link points to /fr/auth/confirm', confirm?.url);
r = await call(WEB, user, 'POST', '/api/v1/auth/confirm', { tokenHash: confirm.tokenHash, type: confirm.type });
check(r.status === 200 && r.data.authenticated && user.has('afrolink_session') && user.has('afrolink_refresh'), 'confirm link signs the user in', r);

r = await call(WEB, user, 'GET', '/api/v1/me');
check(r.status === 200 && r.data.phoneE164 === '+8613812345678' && r.data.displayName === 'Amina Diallo', '/me returns name + phone', r.data);

// 3. Wrong password
const other = jar();
r = await call(WEB, other, 'POST', '/api/v1/auth/session', { email, password: 'Wrong-password1' });
check(r.status === 401 && r.data.code === 'INVALID_CREDENTIALS', 'wrong password rejected', r);

// 4. Optional MFA for a user
r = await call(WEB, user, 'POST', '/api/v1/auth/mfa/enroll', {});
check(r.status === 200 && r.data.secret && r.data.qrCode?.startsWith('data:image/svg'), 'MFA enrolment returns QR code + secret', { status: r.status, keys: Object.keys(r.data) });
const secret = r.data.secret;
const factorId = r.data.factorId;
r = await call(WEB, user, 'POST', '/api/v1/auth/mfa/enroll/verify', { factorId, code: '000000' });
check(r.status === 400 && r.data.code === 'INVALID_MFA_CODE', 'wrong authenticator code rejected (no demo codes)', r);
r = await call(WEB, user, 'POST', '/api/v1/auth/mfa/enroll/verify', { factorId, code: totp(secret) });
check(r.status === 200 && r.data.aal === 'aal2', 'authenticator verified, session aal2', r);
r = await call(WEB, user, 'GET', '/api/v1/auth/mfa');
check(r.status === 200 && r.data.enabled === true && r.data.factors.length === 1, 'MFA listed as enabled', r);

// 5. Sign out, sign in again -> MFA step
r = await call(WEB, user, 'DELETE', '/api/v1/auth/session', {});
check(r.status === 200 && !user.has('afrolink_session'), 'sign-out clears the session', r);
r = await call(WEB, user, 'GET', '/api/v1/me');
check(r.status === 401, '/me refused after sign-out', r.status);
r = await call(WEB, user, 'POST', '/api/v1/auth/session', { email, password });
check(r.status === 200 && r.data.mfaRequired === true && !user.has('afrolink_session'), 'password OK -> authenticator step required, no session yet', r);
await new Promise((res) => setTimeout(res, 31_000)); // new 30 s TOTP window (Supabase rejects code reuse)
r = await call(WEB, user, 'POST', '/api/v1/auth/mfa/verify', { code: totp(secret) });
check(r.status === 200 && r.data.aal === 'aal2' && user.has('afrolink_session'), 'authenticator code completes sign-in (aal2)', r);

// 6. Forgot password
const anon = jar();
r = await call(WEB, anon, 'POST', '/api/v1/auth/password/forgot', { email: `nobody.${Date.now()}@example.com`, locale: 'en' });
check(r.status === 202, 'forgot password: unknown email still answers 202', r);
r = await call(WEB, anon, 'POST', '/api/v1/auth/password/forgot', { email, locale: 'en' });
check(r.status === 202, 'forgot password: request accepted', r);
const recovery = await latestLink(email, 'recovery');
check(Boolean(recovery) && recovery.url.startsWith(`${WEB}/en/auth/confirm`), 'reset email received with /en link', recovery?.url);
r = await call(WEB, anon, 'POST', '/api/v1/auth/confirm', { tokenHash: recovery.tokenHash, type: 'recovery' });
check(r.status === 200 && r.data.next === 'new-password' && r.data.mfaRequired === true, 'reset link opens a recovery session (MFA account flagged)', r);
const newPassword = 'Foshan-Market-2027';
r = await call(WEB, anon, 'POST', '/api/v1/auth/password', { password: newPassword });
check(r.status === 403 && r.data.code === 'MFA_REQUIRED', 'MFA account: new password needs the authenticator code', r);
await new Promise((res) => setTimeout(res, 31_000));
r = await call(WEB, anon, 'POST', '/api/v1/auth/password', { password: newPassword, code: totp(secret) });
check(r.status === 200 && r.data.updated, 'new password saved with the code', r);
const fresh = jar();
r = await call(WEB, fresh, 'POST', '/api/v1/auth/session', { email, password });
check(r.status === 401, 'old password no longer works', r);
r = await call(WEB, fresh, 'POST', '/api/v1/auth/session', { email, password: newPassword });
check(r.status === 200 && r.data.mfaRequired === true, 'new password works (then MFA step)', r);

// 7. Password change without reset window is refused
r = await call(WEB, user, 'POST', '/api/v1/auth/password', { password: 'Another-Pass-2028' });
check(r.status === 403 && r.data.code === 'RECOVERY_EXPIRED', 'setting a password without the old one needs a reset link', r);

// 8. Phone update
r = await call(WEB, user, 'PATCH', '/api/v1/me/phone', { phone: { country: 'SN', number: '77 123 45 67' } });
check(r.status === 200 && r.data.phoneE164 === '+221771234567', 'phone changed to Senegal +221', r);
r = await call(WEB, user, 'PATCH', '/api/v1/me/phone', { phone: { country: 'US', number: '2025550123' } });
check(r.status === 422, 'US phone refused', r);

// 9. Mobile flow: refresh token in body, renewal
const mobile = jar();
const mobileEmail = `kofi.${Date.now()}@example.com`;
await call(WEB, mobile, 'POST', '/api/v1/auth/sign-up', { email: mobileEmail, password, displayName: 'Kofi Mensah', phone: { country: 'GH', number: '024 123 4567' }, acceptTerms: true, locale: 'en' }, { 'X-AfroLink-Client': 'mobile' });
const mConfirm = await latestLink(mobileEmail, 'email');
r = await call(WEB, mobile, 'POST', '/api/v1/auth/confirm', { tokenHash: mConfirm.tokenHash, type: 'email' }, { 'X-AfroLink-Client': 'mobile' });
check(r.status === 200 && typeof r.data.refreshToken === 'string', 'mobile receives a refresh token', r.status);
const bare = jar();
r = await call(WEB, bare, 'POST', '/api/v1/auth/refresh', { refreshToken: r.data.refreshToken }, { 'X-AfroLink-Client': 'mobile' });
check(r.status === 200 && typeof r.data.refreshToken === 'string' && bare.has('afrolink_session'), 'mobile renews its session with the refresh token', r);

// 10. Admin
const staff = jar();
r = await call(ADMIN, staff, 'POST', '/api/admin/auth/session', { email: mobileEmail, password });
check(r.status === 403, 'non-staff account refused by the back-office', r);
r = await call(ADMIN, staff, 'POST', '/api/admin/auth/session', { email: mobileEmail, password, staffRoles: ['admin'] });
check(r.status === 403, 'roles sent by the client are ignored', r);

sql(`insert into public.user_roles (user_id, role_key) select id, 'admin' from auth.users where email = '${mobileEmail}'`);
r = await call(ADMIN, staff, 'POST', '/api/admin/auth/session', { email: mobileEmail, password });
check(r.status === 200 && r.data.mfaRequired === true && r.data.enrolled === false, 'staff sign-in -> mandatory authenticator setup', r);
r = await call(ADMIN, staff, 'GET', '/api/admin/audit');
check(r.status === 401 || r.status === 403 || r.status === 307, 'back-office closed before MFA', r.status);
r = await call(ADMIN, staff, 'POST', '/api/admin/auth/mfa/enroll', {});
check(r.status === 200 && r.data.secret, 'staff gets a QR code', r);
const staffSecret = r.data.secret;
r = await call(ADMIN, staff, 'POST', '/api/admin/auth/mfa', { factorId: r.data.factorId, code: totp(staffSecret) });
check(r.status === 200 && r.data.aal === 'aal2' && r.data.staffRoles?.includes('admin'), 'staff MFA verified -> admin session aal2', r);
const hours = (r.data.expiresAt - Date.now() / 1000) / 3600;
check(hours > 7.9 && hours <= 8.01, `admin session lasts 8 h (got ${hours.toFixed(2)} h)`);
r = await call(ADMIN, staff, 'GET', '/api/admin/audit');
check(r.status !== 401 && r.status !== 403, 'admin API reachable with the aal2 session', r.status);

sql(`delete from public.user_roles where user_id = (select id from auth.users where email = '${mobileEmail}')`);
await new Promise((res) => setTimeout(res, 31_000));
r = await call(ADMIN, staff, 'GET', '/api/admin/audit');
check(r.status === 403, 'role removed in the database -> access revoked within 30 s', r.status);

console.log(failures === 0 ? '\nALL PASSED' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
