import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { SESSION_COOKIE_NAME, signInAsUser } from '../helpers/auth';

/**
 * Auth endpoints in local demo mode (AFROLINK_AUTH_MODE=local, the default for tests).
 * The real Supabase Auth flow is covered by scripts/ci/auth-supabase-e2e.mjs.
 */
describe('Auth — sign-up, phone, MFA and password endpoints (local mode)', () => {
  const unique = () => `e2e.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;

  it('sign-up requires a China or African phone number and accepted terms', async () => {
    const client = createE2EClient();
    const base = { email: unique(), password: 'Guangzhou2026', displayName: 'Amina', acceptTerms: true, locale: 'fr' };

    const french = await client.webRequest('POST', '/api/v1/auth/sign-up', { body: { ...base, phone: { country: 'FR', number: '612345678' } } });
    expect(french.status).toBe(422);

    const noTerms = await client.webRequest('POST', '/api/v1/auth/sign-up', {
      body: { ...base, acceptTerms: false, phone: { country: 'CN', number: '13812345678' } }
    });
    expect(noTerms.status).toBe(422);

    const weak = await client.webRequest('POST', '/api/v1/auth/sign-up', {
      body: { ...base, password: 'weakpass', phone: { country: 'CN', number: '13812345678' } }
    });
    expect(weak.status).toBe(422);

    const ok = await client.webRequest('POST', '/api/v1/auth/sign-up', { body: { ...base, phone: { country: 'SN', number: '77 123 45 67' } } });
    expect(ok.status).toBe(201);
    expect(ok.cookies[SESSION_COOKIE_NAME] ?? client.cookieJar.get(SESSION_COOKIE_NAME)).toBeTruthy();

    const me = await client.webRequest('GET', '/api/v1/me');
    expect(me.status).toBe(200);
    expect(me.json<{ phoneE164?: string }>().phoneE164).toBe('+221771234567');
  });

  it('a signed-in user can change the phone, only to an allowed country', async () => {
    const client = createE2EClient();
    await signInAsUser(client, { email: unique() });
    const ok = await client.webRequest('PATCH', '/api/v1/me/phone', { body: { phone: { country: 'NG', number: '0803 123 4567' } } });
    expect(ok.status).toBe(200);
    expect(ok.json<{ phoneE164: string }>().phoneE164).toBe('+2348031234567');

    const us = await client.webRequest('PATCH', '/api/v1/me/phone', { body: { phone: { country: 'US', number: '2025550123' } } });
    expect(us.status).toBe(422);

    const anonymous = createE2EClient();
    const denied = await anonymous.webRequest('PATCH', '/api/v1/me/phone', { body: { phone: { country: 'CN', number: '13812345678' } } });
    expect(denied.status).toBe(401);
  });

  it('two-step verification: enrol, reject a wrong code, accept the demo code', async () => {
    const client = createE2EClient();
    await signInAsUser(client, { email: unique() });
    const status = await client.webRequest('GET', '/api/v1/auth/mfa');
    expect(status.status).toBe(200);

    const enroll = await client.webRequest('POST', '/api/v1/auth/mfa/enroll', { body: {} });
    expect(enroll.status).toBe(200);
    const { factorId, secret } = enroll.json<{ factorId: string; secret: string }>();
    expect(secret).toMatch(/^[A-Z2-7]+$/);

    const wrong = await client.webRequest('POST', '/api/v1/auth/mfa/enroll/verify', { body: { factorId, code: '111111' } });
    expect(wrong.status).toBe(400);
    expect(wrong.json<{ code: string }>().code).toBe('INVALID_MFA_CODE');

    const badFormat = await client.webRequest('POST', '/api/v1/auth/mfa/enroll/verify', { body: { factorId, code: '12ab' } });
    expect(badFormat.status).toBe(422);

    const ok = await client.webRequest('POST', '/api/v1/auth/mfa/enroll/verify', { body: { factorId, code: '000000' } });
    expect(ok.status).toBe(200);
    expect(ok.json<{ aal: string }>().aal).toBe('aal2');
  });

  it('MFA and password endpoints require a session', async () => {
    const anonymous = createE2EClient();
    expect((await anonymous.webRequest('POST', '/api/v1/auth/mfa/enroll', { body: {} })).status).toBe(401);
    expect((await anonymous.webRequest('GET', '/api/v1/auth/mfa')).status).toBe(401);
    expect((await anonymous.webRequest('POST', '/api/v1/auth/password', { body: { password: 'Guangzhou2026' } })).status).toBe(401);
  });

  it('forgot password never reveals whether an account exists', async () => {
    const client = createE2EClient();
    const res = await client.webRequest('POST', '/api/v1/auth/password/forgot', { body: { email: unique(), locale: 'en' } });
    expect(res.status).toBe(202);
    const bad = await client.webRequest('POST', '/api/v1/auth/password/forgot', { body: { email: 'not-an-email' } });
    expect(bad.status).toBe(422);
  });

  it('auth mutations require an Idempotency-Key and email links need Supabase', async () => {
    const client = createE2EClient();
    const noKey = await client.webRequest('POST', '/api/v1/auth/password/forgot', {
      body: { email: unique() },
      omitIdempotencyKey: true
    });
    expect(noKey.status).toBe(400);

    const link = await client.webRequest('POST', '/api/v1/auth/confirm', { body: { tokenHash: 'abcdefghijklmnop', type: 'email' } });
    expect(link.status).toBe(400);
  });

  it('sign-out clears both the session and the refresh cookie', async () => {
    const client = createE2EClient();
    await signInAsUser(client, { email: unique() });
    const res = await client.webRequest('DELETE', '/api/v1/auth/session', { body: {} });
    expect(res.status).toBe(200);
    const setCookies = res.headers.getSetCookie?.() ?? [res.headers.get('set-cookie') ?? ''];
    const joined = setCookies.join('\n');
    expect(joined).toMatch(/afrolink_session=;[^\n]*Max-Age=0/);
    expect(joined).toMatch(/afrolink_refresh=;[^\n]*Max-Age=0/);
  });
});
