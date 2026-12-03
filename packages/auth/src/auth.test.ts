import { describe, expect, it } from 'vitest';
import {
  hasStaffPermission,
  mintSignedSessionCookie,
  resolveRequestActor,
  SESSION_COOKIE_NAME,
  verifySignedSessionCookie,
  type RequestActor
} from './index';

describe('@afrolink/auth', () => {
  it('enforces separation of duties and MFA (aal2) on sensitive staff permissions', () => {
    expect(
      hasStaffPermission(
        { userId: 'u1', roles: ['verifier'], aal: 'aal2' },
        'admin:configure_pricing'
      )
    ).toBe(false);

    expect(
      hasStaffPermission(
        { userId: 'u1', roles: ['verifier'], aal: 'aal2' },
        'verification:read_private_docs'
      )
    ).toBe(true);

    expect(
      hasStaffPermission(
        { userId: 'u2', roles: ['admin'], aal: 'aal1' },
        'admin:manage_roles'
      )
    ).toBe(false);

    expect(
      hasStaffPermission(
        { userId: 'u3', roles: ['sales'], aal: 'aal2' },
        'verification:read_private_docs'
      )
    ).toBe(false);
  });

  it('rejects tampered, expired, and recoveryOnly session cookies by default', async () => {
    const validActor: RequestActor = {
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'user@afrolink.test',
      aal: 'aal2',
      isBlocked: false,
      staffRoles: [],
      orgMemberships: [],
      exp: Math.floor(Date.now() / 1000) + 3600
    };

    const token = await mintSignedSessionCookie(validActor, 'test-secret');
    expect((await verifySignedSessionCookie(token, 'test-secret'))?.userId).toBe(validActor.userId);
    expect(await verifySignedSessionCookie(`${token}x`, 'test-secret')).toBeNull();
    expect(await verifySignedSessionCookie(token, 'wrong-secret')).toBeNull();

    const expiredToken = await mintSignedSessionCookie(
      { ...validActor, exp: Math.floor(Date.now() / 1000) - 10 },
      'test-secret'
    );
    expect(await verifySignedSessionCookie(expiredToken, 'test-secret')).toBeNull();

    const recoveryOnlyToken = await mintSignedSessionCookie({
      ...validActor,
      aal: 'aal1',
      recoveryOnly: true,
      recoveryUntil: Math.floor(Date.now() / 1000) + 600
    });
    const req = new Request('http://localhost:3100/api/v1/me', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(recoveryOnlyToken)}` }
    });
    expect(await resolveRequestActor(req)).toBeNull();
    expect((await resolveRequestActor(req, { allowRecoveryOnly: true }))?.recoveryOnly).toBe(true);
  });
});
