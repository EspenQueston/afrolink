import { describe, expect, it } from 'vitest';
import {
  approximateDistanceMeters,
  buildTrackedEmailMailto,
  buildTrackedWeChatMessage,
  buildTrackedWhatsAppUrl,
  computeConsentTextHash,
  decodeCursor,
  encodeCursor,
  extractTrackingReference,
  gcj02ToWgs84,
  generateTrackingReference,
  maskContactValue,
  normalizeIdempotencyKey,
  redactSensitiveRecord,
  truncateIpAddress,
  tryDecodeCursor,
  wgs84ToGcj02
} from './index';
import {
  computeConsentTextHashSync,
  decryptAes256Gcm,
  encryptAes256Gcm,
  parseAes256GcmKey
} from './crypto';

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

  it('encrypts and decrypts AES-256-GCM payloads with 64-hex and 32-byte base64 keys, AAD, and tamper detection', () => {
    const hexKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const b64Key = Buffer.from(hexKey, 'hex').toString('base64');
    const plaintext = '91440101MA59K8X21H — +221771234567';

    expect(parseAes256GcmKey(hexKey).byteLength).toBe(32);
    expect(parseAes256GcmKey(b64Key).byteLength).toBe(32);
    expect(() => parseAes256GcmKey('too-short')).toThrow();

    const cipher1 = encryptAes256Gcm(plaintext, hexKey, 'org:4401');
    const cipher2 = encryptAes256Gcm(plaintext, hexKey, 'org:4401');
    expect(cipher1).not.toBe(cipher2); // fresh random IV on every encryption
    expect(cipher1.startsWith('v1.')).toBe(true);

    expect(decryptAes256Gcm(cipher1, b64Key, 'org:4401')).toBe(plaintext);

    // Wrong AAD, wrong key, and tampered ciphertext must fail
    expect(() => decryptAes256Gcm(cipher1, hexKey, 'org:9999')).toThrow();
    expect(() => decryptAes256Gcm(cipher1, 'f'.repeat(64), 'org:4401')).toThrow();

    const parts = cipher1.split('.');
    const flippedCt =
      parts[3]!.slice(0, -1) + (parts[3]!.endsWith('A') ? 'B' : 'A');
    expect(() =>
      decryptAes256Gcm([parts[0], parts[1], parts[2], flippedCt].join('.'), hexKey, 'org:4401')
    ).toThrow();

    // Non-base64url trailing characters (e.g. "!!") must be rejected strictly
    expect(() =>
      decryptAes256Gcm(`${cipher1}!!`, hexKey, 'org:4401')
    ).toThrow(/base64url/i);
    expect(() =>
      decryptAes256Gcm([parts[0], `${parts[1]}!`, parts[2], parts[3]].join('.'), hexKey, 'org:4401')
    ).toThrow(/base64url/i);
  });

  it('computes identical consent text SHA-256 hashes across Web Crypto and Node crypto with canonicalization', async () => {
    const raw = '  J’autorise AfroLink à transmettre\r\nmes coordonnées à 2 partenaires max.  ';
    const clean = 'J’autorise AfroLink à transmettre\nmes coordonnées à 2 partenaires max.';

    const asyncHash1 = await computeConsentTextHash(raw, '2026.11');
    const asyncHash2 = await computeConsentTextHash(clean, '2026.11');
    const syncHash = computeConsentTextHashSync(clean, '2026.11');
    const otherVersionHash = await computeConsentTextHash(clean, '2026.12');

    expect(asyncHash1).toMatch(/^[a-f0-9]{64}$/);
    expect(asyncHash1).toBe(asyncHash2);
    expect(asyncHash1).toBe(syncHash);
    expect(asyncHash1).not.toBe(otherVersionHash);
    await expect(computeConsentTextHash('   ', '2026.11')).rejects.toThrow();
  });

  it('builds tracked WhatsApp, WeChat, and email messages containing [Ref: AFL-...]', () => {
    const ref = 'AFL-2026-9K4P2M';

    const waUrl = buildTrackedWhatsAppUrl('+8613800138001', ref, 'Bonjour Sahel Pearl');
    expect(waUrl).toContain('https://wa.me/8613800138001?text=');
    expect(decodeURIComponent(waUrl)).toContain(`[Ref: ${ref}]`);

    const wechat = buildTrackedWeChatMessage({
      wechatId: 'sahelpearl_gz',
      trackingRef: ref,
      introText: 'Demande groupage LCL'
    });
    expect(wechat.message).toBe(`Demande groupage LCL [Ref: ${ref}]`);
    expect(wechat.copyText).toContain('WeChat: sahelpearl_gz');
    expect(extractTrackingReference(wechat.copyText)).toBe(ref);

    const email = buildTrackedEmailMailto({
      email: 'desk@sahelpearl.example',
      trackingRef: ref,
      subject: 'Devis fret Guangzhou-Dakar',
      body: 'Bonjour, merci de nous recontacter.'
    });
    expect(email.subject).toContain(`[Ref: ${ref}]`);
    expect(email.body).toContain(`[Ref: ${ref}]`);
    expect(email.mailtoUrl).toContain('mailto:desk%40sahelpearl.example?');
    expect(extractTrackingReference(email.subject)).toBe(ref);

    // CRLF header injection payloads must not survive in returned subject and CRLF in email is rejected
    const sanitizedEmail = buildTrackedEmailMailto({
      email: 'partner@afrolink.test',
      trackingRef: ref,
      subject: 'Devis fret\r\nBcc: attacker@evil.com\nCc: spy@evil.com',
      body: 'Bonjour'
    });
    expect(sanitizedEmail.subject).not.toMatch(/[\r\n]/);
    expect(sanitizedEmail.mailtoUrl).not.toMatch(/subject=[^&]*%0[dDaA]/);
    expect(() =>
      buildTrackedEmailMailto({
        email: 'partner@afrolink.test\r\nBcc: evil@evil.com',
        trackingRef: ref,
        subject: 'Devis',
        body: 'Bonjour'
      })
    ).toThrow(/Invalid email/);
  });

  it('encodes and decodes UTF-8 base64url cursors safely and rejects malformed or polluted inputs', () => {
    const cursor = encodeCursor({
      updatedAt: '2026-11-26T10:00:00.000Z',
      label: 'Marché Canaan — 迦南'
    });

    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeCursor<{ updatedAt: string; label: string }>(cursor);
    expect(decoded.label).toBe('Marché Canaan — 迦南');

    // Oversized cursor rejected
    expect(() => encodeCursor({ big: 'x'.repeat(400) }, 128)).toThrow();
    expect(() => decodeCursor(cursor, { maxLength: 10 })).toThrow();

    // Non-object JSON rejected
    const arrayCursor = Buffer.from('[1,2,3]', 'utf8').toString('base64url');
    expect(() => decodeCursor(arrayCursor)).toThrow();
    expect(tryDecodeCursor(arrayCursor)).toBeNull();
    expect(tryDecodeCursor('not!valid!cursor')).toBeNull();

    // Prototype pollution keys stripped at top-level, nested objects, and inside arrays
    const pollutedJson =
      '{"__proto__":{"polluted":true},"constructor":{"x":1},"items":[{"__proto__":{"isAdmin":true},"constructor":{"y":2},"nested":[{"prototype":{"z":3},"ok":true}],"id":"1"}],"id":"ok"}';
    const pollutedCursor = Buffer.from(pollutedJson, 'utf8').toString('base64url');
    const safe = decodeCursor<{
      id: string;
      items: Array<{ id: string; nested: Array<{ ok: boolean }> }>;
    }>(pollutedCursor);
    expect(safe.id).toBe('ok');
    expect(Object.prototype.hasOwnProperty.call(safe, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(safe, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(safe.items[0]!, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(safe.items[0]!, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(safe.items[0]!.nested[0]!, 'prototype')).toBe(false);
    expect(safe.items[0]!.id).toBe('1');
    expect(safe.items[0]!.nested[0]!.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
