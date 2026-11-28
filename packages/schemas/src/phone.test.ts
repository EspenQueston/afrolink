import { describe, expect, it } from 'vitest';
import {
  buildPhoneE164,
  isAllowedPhoneE164,
  passwordSchema,
  PHONE_COUNTRIES,
  signUpSchema
} from './index';

describe('phone numbers: China + African countries only', () => {
  it('lists China and the 54 African UN member states', () => {
    expect(PHONE_COUNTRIES).toHaveLength(55);
    expect(PHONE_COUNTRIES[0]?.iso).toBe('CN');
    expect(new Set(PHONE_COUNTRIES.map((c) => c.iso)).size).toBe(55);
    expect(PHONE_COUNTRIES.some((c) => c.dial === '262')).toBe(false); // Réunion / Mayotte
  });

  it('normalises numbers as typed', () => {
    expect(buildPhoneE164('CN', '138 1234 5678')).toBe('+8613812345678');
    expect(buildPhoneE164('SN', '77 123 45 67')).toBe('+221771234567');
    expect(buildPhoneE164('NG', '0803 123 4567')).toBe('+2348031234567'); // trunk 0 removed
    expect(buildPhoneE164('CI', '07 07 12 34 56')).toBe('+2250707123456'); // CI keeps its 0
    expect(buildPhoneE164('GH', '+233 24 123 4567')).toBe('+233241234567');
    expect(buildPhoneE164('MA', '0033612345678')).toBeNull(); // other country code
  });

  it('rejects wrong lengths, unknown countries and non-digits', () => {
    expect(buildPhoneE164('CN', '1381234')).toBeNull();
    expect(buildPhoneE164('FR', '612345678')).toBeNull();
    expect(buildPhoneE164('US', '2025550123')).toBeNull();
    expect(buildPhoneE164('SN', '77-ABC-45')).toBeNull();
  });

  it('validates stored E.164 values', () => {
    expect(isAllowedPhoneE164('+8613812345678')).toBe(true);
    expect(isAllowedPhoneE164('+27821234567')).toBe(true);
    expect(isAllowedPhoneE164('+33612345678')).toBe(false);
    expect(isAllowedPhoneE164('+262692123456')).toBe(false);
    expect(isAllowedPhoneE164('8613812345678')).toBe(false);
  });
});

describe('passwords and sign-up input', () => {
  it('requires 10+ chars with upper, lower and a digit', () => {
    expect(passwordSchema.safeParse('Guangzhou2026').success).toBe(true);
    expect(passwordSchema.safeParse('guangzhou2026').success).toBe(false);
    expect(passwordSchema.safeParse('GUANGZHOU2026').success).toBe(false);
    expect(passwordSchema.safeParse('Guangzhouxx').success).toBe(false);
    expect(passwordSchema.safeParse('Short1A').success).toBe(false);
  });

  it('turns the phone input into E.164 and requires accepting the terms', () => {
    const base = {
      email: ' Amina@Example.com ',
      password: 'Guangzhou2026',
      displayName: 'Amina',
      phone: { country: 'CM', number: '6 71 23 45 67' },
      acceptTerms: true
    };
    const ok = signUpSchema.parse(base);
    expect(ok.phone).toBe('+237671234567');
    expect(ok.email).toBe('amina@example.com');
    expect(ok.locale).toBe('fr');
    expect(signUpSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, phone: { country: 'FR', number: '612345678' } }).success).toBe(false);
  });
});
