import { describe, expect, it } from 'vitest';
import { hasStaffPermission } from './index';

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
});
