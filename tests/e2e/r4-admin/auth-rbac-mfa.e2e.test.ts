import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import {
  SESSION_COOKIE_NAME,
  signInAsAdmin,
  signInAsPartner,
  signInAsUser,
  signInAsVisitor
} from '../helpers/auth';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { PILOT_LISTINGS, uniqueIdempotencyKey } from '../helpers/fixtures';
import {
  assertAdminSecurityHeaders,
  assertNoAdminSecretLeakage,
  buildInvalidationRefundPayload,
  buildWalletTopupPayload,
  expectAdminAuthDenied,
  expectSsrAdminProtected,
  PILOT_ORG_IDS
} from './admin-fixtures';

describe('F20: Admin Auth, MFA aal2 & Staff RBAC Opaque-Box E2E Suite', () => {
  describe('Tier 1 — Happy Path Auth, MFA Step-Up, Scoped RBAC & SSR Security Headers', () => {
    it('authenticates staff via POST /api/admin/auth/session (aal1) and upgrades via POST /api/admin/auth/mfa (aal2)', async () => {
      const client = createE2EClient();
      const staffUserId = crypto.randomUUID();

      const loginRes = await client.adminRequest('POST', '/api/admin/auth/session', {
        body: {
          email: 'admin-e2e@afrolink.test',
          password: 'AfroLink-Admin-Pass-2026!',
          userId: staffUserId,
          staffRoles: ['admin'],
          isBlocked: false
        },
        idempotencyKey: uniqueIdempotencyKey('f20-login')
      });
      const loginBody = expectJsonStatus<{
        authenticated: boolean;
        aal: string;
        staffRoles: string[];
      }>(loginRes, 200);
      expect(loginBody.authenticated).toBe(true);
      expect(loginBody.aal).toBe('aal1');
      expect(loginBody.staffRoles).toContain('admin');
      expect(client.cookieJar.get(SESSION_COOKIE_NAME)).toBeTruthy();

      const mfaRes = await client.adminRequest('POST', '/api/admin/auth/mfa', {
        body: { code: '000000', method: 'totp' },
        idempotencyKey: uniqueIdempotencyKey('f20-mfa')
      });
      const mfaBody = expectJsonStatus<{
        verified: boolean;
        aal: string;
        staffRoles: string[];
      }>(mfaRes, 200);
      expect(mfaBody.verified).toBe(true);
      expect(mfaBody.aal).toBe('aal2');
      assertNoAdminSecretLeakage(mfaBody);

      const listingsRes = await client.adminRequest('GET', '/api/admin/listings');
      expectCursorPage(expectJsonStatus(listingsRes, 200));

      const auditRes = await client.adminRequest('GET', '/api/admin/audit');
      expectCursorPage(expectJsonStatus(auditRes, 200));
    });

    it('renders protected admin SSR pages with HTTP 200, noindex/security headers, and zero DB/secret leakage', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'ssr-admin@afrolink.test' }, { role: 'admin' });

      for (const route of ['/dashboard', '/listings', '/verifications', '/audit']) {
        const res = await client.adminPage(route);
        expect(res.status, `Expected SSR route ${route} to return 200`).toBe(200);
        assertAdminSecurityHeaders(res);
        assertNoAdminSecretLeakage(res.html);
      }
    });

    it('grants least-privilege access per StaffRoleKey (moderator, verifier, sales, editor) at aal2', async () => {
      const modClient = createE2EClient();
      await signInAsAdmin(modClient, { email: 'mod@afrolink.test' }, { role: 'moderator' });
      expectJsonStatus(await modClient.adminRequest('GET', '/api/admin/moderation'), 200);

      const verifierClient = createE2EClient();
      await signInAsAdmin(
        verifierClient,
        { email: 'verifier@afrolink.test' },
        { role: 'verifier' }
      );
      expectJsonStatus(await verifierClient.adminRequest('GET', '/api/admin/verifications'), 200);

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'sales@afrolink.test' }, { role: 'sales' });
      expectJsonStatus(await salesClient.adminRequest('GET', '/api/admin/requests'), 200);

      const editorClient = createE2EClient();
      await signInAsAdmin(editorClient, { email: 'editor@afrolink.test' }, { role: 'editor' });
      expectJsonStatus(await editorClient.adminRequest('GET', '/api/admin/listings'), 200);
      expectJsonStatus(await editorClient.adminRequest('GET', '/api/admin/guides'), 200);
    });

    it('allows admin (aal2) to manage staff roles via POST /api/admin/roles and logs to audit_logs', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'role-admin@afrolink.test' }, { role: 'admin' });
      const targetUserId = crypto.randomUUID();

      const grantRes = await client.adminRequest('POST', '/api/admin/roles', {
        body: {
          userId: targetUserId,
          roleKey: 'editor',
          action: 'grant'
        },
        idempotencyKey: uniqueIdempotencyKey('f20-role-grant')
      });
      const grantBody = expectJsonStatus<{ userId: string; staffRoles: string[] }>(grantRes, 200);
      expect(grantBody.userId).toBe(targetUserId);
      expect(grantBody.staffRoles).toContain('editor');

      const auditBody = expectCursorPage<{
        action: string;
        resourceType: string;
        resourceId: string;
      }>(expectJsonStatus(await client.adminRequest('GET', '/api/admin/audit'), 200));
      expect(
        auditBody.items.some(
          (entry) =>
            entry.resourceId === targetUserId ||
            entry.action.toLowerCase().includes('role')
        )
      ).toBe(true);
    });

    it('signs out via DELETE /api/admin/auth/session, clears session cookie, and rejects subsequent requests', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'logout-admin@afrolink.test' }, { role: 'admin' });

      const preLogout = await client.adminRequest('GET', '/api/admin/listings');
      expectJsonStatus(preLogout, 200);

      const logoutRes = await client.adminRequest('DELETE', '/api/admin/auth/session', {
        idempotencyKey: uniqueIdempotencyKey('f20-logout')
      });
      const logoutBody = expectJsonStatus<{ signedOut: boolean }>(logoutRes, 200);
      expect(logoutBody.signedOut).toBe(true);

      const postLogout = await client.adminRequest('GET', '/api/admin/listings');
      expectAdminAuthDenied(postLogout, ['UNAUTHORIZED', 'FORBIDDEN']);
    });

    it('renders /auth/sign-in and /auth/mfa (with aal1) cleanly with noindex headers and no secrets', async () => {
      const visitorClient = createE2EClient();
      const signInPage = await visitorClient.adminPage('/auth/sign-in');
      expect(signInPage.status).toBe(200);
      assertAdminSecurityHeaders(signInPage);
      assertNoAdminSecretLeakage(signInPage.html);

      const aal1Client = createE2EClient();
      await signInAsAdmin(
        aal1Client,
        { email: 'mfa-page@afrolink.test' },
        { role: 'admin', mfaVerified: false }
      );
      const mfaPage = await aal1Client.adminPage('/auth/mfa');
      expect(mfaPage.status).toBe(200);
      assertAdminSecurityHeaders(mfaPage);
      assertNoAdminSecretLeakage(mfaPage.html);
    });
  });

  describe('Tier 2 — MFA aal1 Denial, RBAC Escalation Prevention & Idempotency Enforcement', () => {
    it('denies aal1 staff session (MFA_REQUIRED) across all protected admin APIs and SSR pages', async () => {
      // 1. Fresh session via POST /api/admin/auth/session without completing /mfa
      const rawSessionClient = createE2EClient();
      const loginRes = await rawSessionClient.adminRequest('POST', '/api/admin/auth/session', {
        body: {
          email: 'aal1-raw@afrolink.test',
          password: 'AfroLink-Admin-Pass-2026!',
          staffRoles: ['admin'],
          isBlocked: false
        },
        idempotencyKey: uniqueIdempotencyKey('f20-aal1-login')
      });
      expectJsonStatus(loginRes, 200);

      const rawAuditDenied = await rawSessionClient.adminRequest('GET', '/api/admin/audit');
      expectAdminAuthDenied(rawAuditDenied, ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']);

      // 2. Signed aal1 cookie across all sensitive endpoints
      const aal1Client = createE2EClient();
      await signInAsAdmin(
        aal1Client,
        { email: 'aal1-cookie@afrolink.test' },
        { role: 'admin', mfaVerified: false }
      );

      for (const path of [
        '/api/admin/listings',
        '/api/admin/requests',
        '/api/admin/verifications',
        '/api/admin/moderation',
        '/api/admin/guides',
        '/api/admin/audit'
      ]) {
        const res = await aal1Client.adminRequest('GET', path);
        expectAdminAuthDenied(res, ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']);
      }

      const rolesRes = await aal1Client.adminRequest('POST', '/api/admin/roles', {
        body: { userId: crypto.randomUUID(), roleKey: 'editor', action: 'grant' }
      });
      expectAdminAuthDenied(rolesRes, ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']);

      const ssrDashboard = await aal1Client.adminPage('/dashboard');
      expectSsrAdminProtected(ssrDashboard);
      const ssrAudit = await aal1Client.adminPage('/audit');
      expectSsrAdminProtected(ssrAudit);
    });

    it('denies unauthenticated visitors across protected /api/admin/* endpoints and SSR pages', async () => {
      const { client } = signInAsVisitor();

      for (const path of [
        '/api/admin/listings',
        '/api/admin/requests',
        '/api/admin/verifications',
        '/api/admin/moderation',
        '/api/admin/guides',
        '/api/admin/audit'
      ]) {
        const res = await client.adminRequest('GET', path);
        expectAdminAuthDenied(res, ['UNAUTHORIZED', 'FORBIDDEN']);
      }

      for (const ssrPath of ['/dashboard', '/listings', '/verifications', '/audit']) {
        const res = await client.adminPage(ssrPath);
        expectSsrAdminProtected(res);
      }
    });

    it('denies non-staff end-users and partner users from /api/admin/* and staff login', async () => {
      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'normal-user@afrolink.test' });
      expectAdminAuthDenied(await userClient.adminRequest('GET', '/api/admin/listings'), [
        'FORBIDDEN',
        'UNAUTHORIZED'
      ]);
      expectAdminAuthDenied(await userClient.adminRequest('GET', '/api/admin/audit'), [
        'FORBIDDEN',
        'UNAUTHORIZED'
      ]);

      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'partner-nonstaff@afrolink.test',
        organizationId: PILOT_ORG_IDS.sahelPearl
      });
      expectAdminAuthDenied(await partnerClient.adminRequest('GET', '/api/admin/requests'), [
        'FORBIDDEN',
        'UNAUTHORIZED'
      ]);

      const nonStaffLoginAttempt = await createE2EClient().adminRequest(
        'POST',
        '/api/admin/auth/session',
        {
          body: {
            email: 'non-staff@afrolink.test',
            password: 'AfroLink-Test-Pass-2026!',
            staffRoles: []
          }
        }
      );
      expectAdminAuthDenied(nonStaffLoginAttempt, ['FORBIDDEN', 'UNAUTHORIZED']);
    });

    it('enforces least-privilege separation of duties across staff roles (blocks role escalation)', async () => {
      // Moderator cannot publish listings, top up credits, invalidate/refund, or manage roles
      const modClient = createE2EClient();
      await signInAsAdmin(modClient, { email: 'mod-esc@afrolink.test' }, { role: 'moderator' });
      expectAdminAuthDenied(
        await modClient.adminRequest(
          'POST',
          `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}/status`,
          { body: { action: 'publish' } }
        ),
        ['FORBIDDEN']
      );
      expectAdminAuthDenied(
        await modClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl)
        }),
        ['FORBIDDEN']
      );
      expectAdminAuthDenied(
        await modClient.adminRequest(
          'POST',
          `/api/admin/requests/${crypto.randomUUID()}/invalidate-refund`,
          { body: buildInvalidationRefundPayload() }
        ),
        ['FORBIDDEN']
      );
      expectAdminAuthDenied(
        await modClient.adminRequest('POST', '/api/admin/roles', {
          body: { userId: crypto.randomUUID(), roleKey: 'admin', action: 'grant' }
        }),
        ['FORBIDDEN']
      );

      // Sales cannot read private KYB documents, audit logs, or manage roles
      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'sales-esc@afrolink.test' }, { role: 'sales' });
      expectAdminAuthDenied(
        await salesClient.adminRequest(
          'GET',
          `/api/admin/verifications/documents/${crypto.randomUUID()}/signed-url`
        ),
        ['FORBIDDEN']
      );
      expectAdminAuthDenied(await salesClient.adminRequest('GET', '/api/admin/audit'), [
        'FORBIDDEN'
      ]);
      expectAdminAuthDenied(
        await salesClient.adminRequest('POST', '/api/admin/roles', {
          body: { userId: crypto.randomUUID(), roleKey: 'admin', action: 'grant' }
        }),
        ['FORBIDDEN']
      );

      // Verifier and Editor cannot read audit logs or top up credits
      const verifierClient = createE2EClient();
      await signInAsAdmin(
        verifierClient,
        { email: 'verifier-esc@afrolink.test' },
        { role: 'verifier' }
      );
      expectAdminAuthDenied(
        await verifierClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl)
        }),
        ['FORBIDDEN']
      );

      const editorClient = createE2EClient();
      await signInAsAdmin(editorClient, { email: 'editor-esc@afrolink.test' }, { role: 'editor' });
      expectAdminAuthDenied(
        await editorClient.adminRequest('POST', '/api/admin/roles', {
          body: { userId: crypto.randomUUID(), roleKey: 'admin', action: 'grant' }
        }),
        ['FORBIDDEN']
      );
    });

    it('denies blocked staff accounts (isBlocked: true) on auth login and protected endpoints', async () => {
      const blockedLoginRes = await createE2EClient().adminRequest(
        'POST',
        '/api/admin/auth/session',
        {
          body: {
            email: 'blocked-staff@afrolink.test',
            password: 'AfroLink-Admin-Pass-2026!',
            staffRoles: ['admin'],
            isBlocked: true
          }
        }
      );
      expectAdminAuthDenied(blockedLoginRes, ['FORBIDDEN', 'UNAUTHORIZED']);

      const blockedCookieClient = createE2EClient();
      await signInAsAdmin(
        blockedCookieClient,
        { email: 'blocked-cookie@afrolink.test', isBlocked: true },
        { role: 'admin', mfaVerified: true, mode: 'cookie' }
      );
      expectAdminAuthDenied(await blockedCookieClient.adminRequest('GET', '/api/admin/listings'), [
        'FORBIDDEN',
        'UNAUTHORIZED'
      ]);
      expectAdminAuthDenied(await blockedCookieClient.adminRequest('GET', '/api/admin/audit'), [
        'FORBIDDEN',
        'UNAUTHORIZED'
      ]);
    });

    it('enforces Idempotency-Key on mutating auth & role routes and prevents secret/DB leakage', async () => {
      const client = createE2EClient();

      const loginNoKey = await client.adminRequest('POST', '/api/admin/auth/session', {
        body: {
          email: 'idem-admin@afrolink.test',
          password: 'AfroLink-Admin-Pass-2026!',
          staffRoles: ['admin']
        },
        omitIdempotencyKey: true
      });
      expectApiError(loginNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const loginShortKey = await client.adminRequest('POST', '/api/admin/auth/session', {
        body: {
          email: 'idem-admin@afrolink.test',
          password: 'AfroLink-Admin-Pass-2026!',
          staffRoles: ['admin']
        },
        idempotencyKey: 'too-short'
      });
      expectApiError(loginShortKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      await signInAsAdmin(client, { email: 'idem-admin-2@afrolink.test' }, { role: 'admin' });

      const mfaNoKey = await client.adminRequest('POST', '/api/admin/auth/mfa', {
        body: { code: '000000', method: 'totp' },
        omitIdempotencyKey: true
      });
      expectApiError(mfaNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const roleNoKey = await client.adminRequest('POST', '/api/admin/roles', {
        body: { userId: crypto.randomUUID(), roleKey: 'editor', action: 'grant' },
        omitIdempotencyKey: true
      });
      expectApiError(roleNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const logoutNoKey = await client.adminRequest('DELETE', '/api/admin/auth/session', {
        omitIdempotencyKey: true
      });
      expectApiError(logoutNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
      assertNoAdminSecretLeakage(logoutNoKey.rawBody);
    });
  });
});
