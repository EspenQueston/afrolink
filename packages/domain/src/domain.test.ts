import { describe, expect, it } from 'vitest';
import { createQualifiedRequestSchema, submitRequestSharingConsentSchema } from '@afrolink/schemas';
import {
  assertLeadReadyForDistribution,
  buildExternalMapLinks,
  canTransitionRequestStatus,
  evaluateEffectiveTrustLevel,
  resolveMapDisplayCoordinates
} from './index';

describe('@afrolink/domain & @afrolink/schemas', () => {
  it('automatically downgrades expired identity/location checks and ignores commercial sponsorship', () => {
    const pastDate = '2025-01-01T00:00:00.000Z';
    const now = new Date('2026-11-26T12:00:00.000Z');

    expect(
      evaluateEffectiveTrustLevel({
        storedTrustLevel: 'location_checked',
        verificationExpiresAt: pastDate,
        partnerTier: 'business',
        isSponsored: true,
        now
      })
    ).toBe('expired');

    expect(
      evaluateEffectiveTrustLevel({
        storedTrustLevel: 'unclaimed',
        verificationExpiresAt: null,
        partnerTier: 'business',
        isSponsored: true,
        now
      })
    ).toBe('unclaimed');
  });

  it('enforces verified contact, consent, and max 2 recipients before lead distribution', () => {
    expect(() =>
      assertLeadReadyForDistribution({
        status: 'qualified',
        contactVerifiedAt: null,
        consentGrantedAt: '2026-11-26T10:00:00Z',
        maxConsentedRecipients: 2,
        proposedPartnerIds: ['org-1']
      })
    ).toThrow(/contact is not verified/);

    expect(() =>
      assertLeadReadyForDistribution({
        status: 'qualified',
        contactVerifiedAt: '2026-11-26T09:00:00Z',
        consentGrantedAt: '2026-11-26T10:00:00Z',
        maxConsentedRecipients: 2,
        proposedPartnerIds: ['org-1', 'org-2', 'org-3']
      })
    ).toThrow(/exceeds consented limit/);

    expect(() =>
      assertLeadReadyForDistribution({
        status: 'qualified',
        contactVerifiedAt: '2026-11-26T09:00:00Z',
        consentGrantedAt: '2026-11-26T10:00:00Z',
        maxConsentedRecipients: 2,
        proposedPartnerIds: ['org-1', 'org-2']
      })
    ).not.toThrow();
  });

  it('validates discriminated union qualified requests and rejects > 2 recipients in consent schema', () => {
    const validFreight = createQualifiedRequestSchema.safeParse({
      requestType: 'freight',
      city: 'guangzhou',
      targetDateStart: '2026-12-05',
      preferredLanguage: 'fr',
      preferredChannel: 'whatsapp',
      urgencyDays: 7,
      summaryNeed: 'Expédition de 18 CBM de mobilier de Foshan Lecong vers Abidjan.',
      details: {
        weightKg: 4200,
        volumeCbm: 18,
        destinationCountryCode: 'CI',
        destinationCity: 'Abidjan',
        transportMode: 'sea_lcl',
        hasBatteriesOrLiquids: false
      }
    });
    expect(validFreight.success).toBe(true);

    const invalidConsent = submitRequestSharingConsentSchema.safeParse({
      requestId: '550e8400-e29b-41d4-a716-446655440000',
      maxRecipients: 5,
      policyVersion: '2026.11',
      explicitConsentAccepted: true
    });
    expect(invalidConsent.success).toBe(false);
  });

  it('validates request lifecycle transitions and map adapters', () => {
    expect(canTransitionRequestStatus('draft', 'matched')).toBe(false);
    expect(canTransitionRequestStatus('accepted', 'contacted')).toBe(true);

    const wgs = { lat: 23.1582, lng: 113.2591 };
    const resolved = resolveMapDisplayCoordinates(wgs, null, 'amap_gaode');
    expect(resolved.datum).toBe('GCJ02');
    const links = buildExternalMapLinks({
      name: 'Canaan Market',
      addressZh: '广州市越秀区广园西路94号迦南外贸服装城',
      wgs84: wgs
    });
    expect(links.amapGaodeUrl).toContain('uri.amap.com');
  });
});
