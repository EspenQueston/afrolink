import { describe, expect, it } from 'vitest';
import {
  approximateDistanceMeters,
  gcj02ToWgs84,
  generateTrackingReference,
  maskContactValue,
  normalizeIdempotencyKey,
  redactSensitiveRecord,
  truncateIpAddress,
  wgs84ToGcj02
} from './index';

describe('@afrolink/utils', () => {
  it('converts Guangzhou Xiaobei WGS-84 coordinates to GCJ-02 and back accurately', () => {
    const xiaobeiWgs = { lat: 23.1445, lng: 113.2775 };
    const gcj = wgs84ToGcj02(xiaobeiWgs);
    expect(gcj.lat).not.toBe(xiaobeiWgs.lat);
    expect(gcj.lng).not.toBe(xiaobeiWgs.lng);

    const roundtrip = gcj02ToWgs84(gcj);
    expect(approximateDistanceMeters(xiaobeiWgs, roundtrip)).toBeLessThan(15);
  });

  it('leaves coordinates outside Mainland China untouched (e.g. Dakar)', () => {
    const dakar = { lat: 14.7167, lng: -17.4677 };
    expect(wgs84ToGcj02(dakar)).toEqual(dakar);
  });

  it('masks contacts before partner acceptance and truncates IP addresses', () => {
    expect(maskContactValue('+221771234567')).toBe('+221****67');
    expect(maskContactValue('amadou@trade.sn')).toBe('am***@trade.sn');
    expect(truncateIpAddress('203.0.113.42')).toBe('203.0.113.0');
  });

  it('redacts sensitive fields from logs and validates idempotency keys', () => {
    const sanitized = redactSensitiveRecord({
      listingId: '123',
      whatsappNumber: '+8613800138000',
      registration_no_ciphertext: 'secret-blob'
    });
    expect(sanitized.listingId).toBe('123');
    expect(sanitized.whatsappNumber).toBe('[REDACTED]');
    expect(sanitized.registration_no_ciphertext).toBe('[REDACTED]');

    expect(normalizeIdempotencyKey('req_assign_2026_0001')).toBe('req_assign_2026_0001');
    expect(() => normalizeIdempotencyKey('short')).toThrow();
    expect(generateTrackingReference('AFL')).toMatch(/^AFL-\d{4}-[A-Z0-9]{6}$/);
  });
});
