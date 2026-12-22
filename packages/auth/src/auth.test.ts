import { describe, expect, it } from 'vitest';
import {
  hasStaffPermission,
  listUserSessions,
  markUserBlocked,
  mintSignedSessionCookie,
  registerSession,
  resolveRequestActor,
  revokeAllUserSessions,
  revokeSessionById,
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

  it('tracks device sessions and enforces immediate single-device, global, and ban revocation', async () => {
    const userId = '22222222-2222-4222-8222-222222222222';
    const now = Math.floor(Date.now() / 1000);
    const exp = now + 7 * 24 * 3600;

    registerSession({
      sid: 'sid-web-1',
      userId,
      clientType: 'web',
      deviceLabel: 'Chrome · Windows',
      ipHint: 'Local',
      expSeconds: exp
    });
    registerSession({
      sid: 'sid-mob-2',
      userId,
      clientType: 'mobile',
      deviceLabel: 'App Mobile · Android',
      ipHint: '192.168.*.*',
      expSeconds: exp
    });

    const active = listUserSessions(userId, 'sid-web-1');
    expect(active).toHaveLength(2);
    expect(active[0]?.sid).toBe('sid-web-1');
    expect(active[0]?.isCurrent).toBe(true);

    const webToken = await mintSignedSessionCookie(
      { userId, aal: 'aal1', isBlocked: false, staffRoles: [], orgMemberships: [], sid: 'sid-web-1', iat: now, exp },
      'test-secret'
    );
    const mobToken = await mintSignedSessionCookie(
      { userId, aal: 'aal1', isBlocked: false, staffRoles: [], orgMemberships: [], sid: 'sid-mob-2', iat: now, exp },
      'test-secret'
    );

    // Revoking only the mobile device invalidates mobToken immediately while webToken stays valid
    expect(revokeSessionById(userId, 'sid-mob-2')).toBe(true);
    expect(await verifySignedSessionCookie(mobToken, 'test-secret')).toBeNull();
    expect((await verifySignedSessionCookie(webToken, 'test-secret'))?.sid).toBe('sid-web-1');

    // Blocking the user immediately revokes webToken even before its 7-day expiry
    markUserBlocked(userId, true);
    expect(await verifySignedSessionCookie(webToken, 'test-secret')).toBeNull();
    expect(listUserSessions(userId)).toHaveLength(0);

    // Unblocking allows fresh sessions issued after the revocation timestamp
    markUserBlocked(userId, false);
    const futureToken = await mintSignedSessionCookie(
      { userId, aal: 'aal1', isBlocked: false, staffRoles: [], orgMemberships: [], sid: 'sid-web-3', iat: now + 5, exp },
      'test-secret'
    );
    expect((await verifySignedSessionCookie(futureToken, 'test-secret'))?.sid).toBe('sid-web-3');

    // Global sign-out revokes sessions issued at or before the cutoff
    revokeAllUserSessions(userId);
    expect(await verifySignedSessionCookie(webToken, 'test-secret')).toBeNull();
  });
});
