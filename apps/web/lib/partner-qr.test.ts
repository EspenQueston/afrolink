import { describe, expect, it } from 'vitest';
import { createPartnerQrToken, verifyPartnerQrToken } from './partner-qr';

describe('partner on-site QR verification tokens (§5.8)', () => {
  it('signs and verifies a valid listing QR token', () => {
    const slug = 'canaan-export-apparel-market-yuexiu';
    const listingId = '33333333-3333-4333-8333-333333333302';
    const { token } = createPartnerQrToken(slug, listingId, 3600);

    const ok = verifyPartnerQrToken(token, slug);
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.payload.slug).toBe(slug);
      expect(ok.payload.listingId).toBe(listingId);
    }
  });

  it('rejects tampered signatures, wrong slugs, and expired QR tokens', () => {
    const slug = 'canaan-export-apparel-market-yuexiu';
    const listingId = '33333333-3333-4333-8333-333333333302';
    const { token } = createPartnerQrToken(slug, listingId, 3600);

    expect(verifyPartnerQrToken(`${token}x`, slug).valid).toBe(false);
    expect(verifyPartnerQrToken(token, 'other-listing-slug').valid).toBe(false);

    const expired = createPartnerQrToken(slug, listingId, -10);
    expect(verifyPartnerQrToken(expired.token, slug).valid).toBe(false);
  });
});
