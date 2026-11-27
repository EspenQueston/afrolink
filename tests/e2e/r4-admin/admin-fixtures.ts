import crypto from 'node:crypto';
import { expect } from 'vitest';
import type {
  AppLocale,
  CreditRefundReason,
  InitialCategoryKey,
  PilotCityCode,
  RequestType,
  StaffRoleKey,
  TrustLevel
} from '@afrolink/schemas';
import type { E2EClient, E2EResponse } from '../helpers/driver';
import { signInAsUser } from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import { assertNoLeakedPii } from '../helpers/html';
import {
  buildConsentPayload,
  buildQualifiedRequestPayload,
  PILOT_DISTRICTS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

export const PILOT_ORG_IDS = {
  sahelPearl: '44444444-4444-4444-8444-444444444401',
  koraFoshan: '44444444-4444-4444-8444-444444444403',
  linguaBridge: '44444444-4444-4444-8444-444444444404',
  horizonSuites: '44444444-4444-4444-8444-444444444405',
  pearlDelta: '44444444-4444-4444-8444-444444444406'
} as const;

export const PILOT_CATEGORY_IDS: Record<InitialCategoryKey, string> = {
  markets: '22222222-2222-4222-8222-222222222201',
  freight: '22222222-2222-4222-8222-222222222202',
  sourcing: '22222222-2222-4222-8222-222222222203',
  interpreters: '22222222-2222-4222-8222-222222222204',
  hotels: '22222222-2222-4222-8222-222222222205',
  offices: '22222222-2222-4222-8222-222222222206',
  restaurants: '22222222-2222-4222-8222-222222222207',
  business_services: '22222222-2222-4222-8222-222222222208'
};

export const ADMIN_SECRET_CANARIES: readonly string[] = [
  'e2e-local-service-role-key-0000',
  'e2e-local-webhook-hmac-secret-2026',
  'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  'SUPABASE_SERVICE_ROLE_KEY',
  'DATABASE_URL',
  'WEBHOOK_SIGNING_SECRET'
];

export const ALL_STAFF_ROLES: readonly StaffRoleKey[] = [
  'verifier',
  'moderator',
  'sales',
  'editor',
  'admin'
];

export function assertAdminSecurityHeaders(res: E2EResponse): void {
  expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
  expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  expect(res.headers.get('x-frame-options')).toBe('DENY');
  expect(res.headers.get('referrer-policy')).toBe('no-referrer');
}

export function assertNoAdminSecretLeakage(payloadOrHtml: unknown): void {
  assertNoLeakedPii(payloadOrHtml, ADMIN_SECRET_CANARIES);
}

export function expectAdminAuthDenied(
  res: E2EResponse,
  expectedCodes: readonly string[] = ['UNAUTHORIZED', 'FORBIDDEN', 'MFA_REQUIRED']
): void {
  expect([401, 403]).toContain(res.status);
  expectApiError(res, res.status, expectedCodes);
}

export function expectSsrAdminProtected(res: E2EResponse): void {
  if (res.status === 302 || res.status === 307 || res.status === 308) {
    const location = res.headers.get('location') ?? '';
    expect(location).toMatch(/\/auth\/(sign-in|mfa)/);
    return;
  }
  expect([401, 403]).toContain(res.status);
}

export interface AdminTranslationInput {
  title: string;
  summary: string;
  description: string;
  addressTranslated: string;
  servicesTags?: string[];
  translationStatus?: 'draft' | 'in_review' | 'published' | 'outdated';
}

export function buildMultilingualTranslationsMatrix(
  suffix: string
): Record<AppLocale, AdminTranslationInput> {
  return {
    fr: {
      title: `Bureau Sourcing AfroLink ${suffix}`,
      summary: 'Accompagnement sourcing et contrôle qualité à Guangzhou Xiaobei.',
      description:
        'Contrôle usine, consolidation de palettes et coordination expédition Afrique de l’Ouest.',
      addressTranslated: '188 Xiaobei Road, Yuexiu, Guangzhou',
      servicesTags: ['sourcing', 'qc', 'consolidation'],
      translationStatus: 'published'
    },
    en: {
      title: `AfroLink Sourcing Desk ${suffix}`,
      summary: 'Verified sourcing and pre-shipment QC desk in Guangzhou Xiaobei.',
      description:
        'Factory inspection, LCL consolidation, and West Africa export coordination.',
      addressTranslated: '188 Xiaobei Road, Yuexiu, Guangzhou',
      servicesTags: ['sourcing', 'qc', 'consolidation'],
      translationStatus: 'published'
    },
    pt: {
      title: `Escritório de Sourcing AfroLink ${suffix}`,
      summary: 'Apoio de compras e inspeção de qualidade em Guangzhou Xiaobei.',
      description:
        'Inspeção de fábrica, consolidação LCL e coordenação logística para África.',
      addressTranslated: '188 Xiaobei Road, Yuexiu, Guangzhou',
      servicesTags: ['sourcing', 'qc'],
      translationStatus: 'published'
    },
    'zh-CN': {
      title: `AfroLink 广州小北采购服务中心 ${suffix}`,
      summary: '提供广州小北验厂、质检与非洲出口拼箱协调服务。',
      description: '面向非洲采购商的工厂检验、集货拼箱及双语商务对接支持。',
      addressTranslated: '广州市越秀区小北路188号',
      servicesTags: ['采购', '质检'],
      translationStatus: 'published'
    }
  };
}

export function buildAdminListingPayload(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  const token = crypto.randomUUID().slice(0, 8);
  const slug = `e2e-admin-listing-${token}`;
  return {
    slug,
    officialName: `Guangzhou AfroLink Test Logistics ${token}`,
    commonName: `AfroLink Test ${token}`,
    primaryCategoryId: PILOT_CATEGORY_IDS.sourcing,
    categoryKey: 'sourcing' as InitialCategoryKey,
    cityCode: 'guangzhou' as PilotCityCode,
    districtId: PILOT_DISTRICTS.yuexiuXiaobei.id,
    districtSlug: PILOT_DISTRICTS.yuexiuXiaobei.slug,
    addressZh: '广州市越秀区小北路188号测试大厦5楼',
    nearestMetroOrLandmark: 'Metro Line 5 Xiaobei Station Exit B',
    coordinatesWgs84: { lat: 23.1384, lng: 113.2761 },
    spokenLanguages: ['fr', 'en'] as AppLocale[],
    priceBand: 2,
    organizationId: PILOT_ORG_IDS.sahelPearl,
    translations: {
      fr: {
        title: `Comptoir Test ${token}`,
        summary: 'Bureau test créé via API admin sans accès direct base de données.',
        description: 'Description détaillée du comptoir pilote Guangzhou Xiaobei.',
        addressTranslated: '188 Xiaobei Road, Yuexiu, Guangzhou',
        servicesTags: ['sourcing', 'export'],
        translationStatus: 'published'
      },
      en: {
        title: `Test Desk ${token}`,
        summary: 'Test desk created via admin API without direct database access.',
        description: 'Detailed description for Guangzhou Xiaobei pilot desk.',
        addressTranslated: '188 Xiaobei Road, Yuexiu, Guangzhou',
        servicesTags: ['sourcing', 'export'],
        translationStatus: 'published'
      }
    },
    ...overrides
  };
}

export function buildAdminGuidePayload(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  const token = crypto.randomUUID().slice(0, 8);
  return {
    slug: `e2e-guide-guangzhou-${token}`,
    cityCode: 'guangzhou' as PilotCityCode,
    status: 'draft',
    isSponsored: false,
    translations: {
      fr: {
        title: `Guide Sourcing Guangzhou ${token}`,
        excerpt: 'Check-list opérationnelle pour importer depuis Xiaobei et Baiyun.',
        bodyMdx:
          '## Préparation\nVérifiez les documents KYB et conservez vos reçus douaniers.',
        seoTitle: `Guide Sourcing Guangzhou ${token} | AfroLink`,
        seoDescription: 'Guide bilingue import Guangzhou-Foshan avec conseils pratiques.',
        translationStatus: 'published'
      },
      en: {
        title: `Guangzhou Sourcing Guide ${token}`,
        excerpt: 'Operational checklist for importing from Xiaobei and Baiyun.',
        bodyMdx:
          '## Preparation\nVerify KYB documents and retain customs clearance records.',
        seoTitle: `Guangzhou Sourcing Guide ${token} | AfroLink`,
        seoDescription: 'Bilingual Guangzhou-Foshan import guide with practical steps.',
        translationStatus: 'published'
      }
    },
    ...overrides
  };
}

export function buildVerificationDecisionPayload(
  caseId: string,
  consultedDocumentIds: string[],
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    caseId,
    grantedTrustLevel: 'identity_checked' as TrustLevel,
    verificationMethod: 'business_license_registry_check',
    decisionOutcome: 'approved',
    internalNotes: 'Licence commerciale et pièce du représentant légal vérifiées avec succès.',
    expiresAt: '2027-11-27T00:00:00.000Z',
    consultedDocumentIds,
    ...overrides
  };
}

export function buildModerationDecisionPayload(
  targetEntityType: 'listing' | 'review' | 'guide' | 'partner' | 'report',
  targetEntityId: string,
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    targetEntityType,
    targetEntityId,
    decision: 'approve_review',
    reason: 'Contenu vérifié conforme aux règles de modération AfroLink.',
    ...overrides
  };
}

export function buildWalletTopupPayload(
  organizationId: string,
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    organizationId,
    delta: 25,
    reason: 'b2b_invoice_topup',
    externalRef: `INV-E2E-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    ...overrides
  };
}

export function buildInvalidationRefundPayload(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    reason: 'unreachable_verified_contact' as CreditRefundReason,
    notes: 'Numéro vérifié injoignable après 3 tentatives documentées.',
    ...overrides
  };
}

export function extractItemId(body: unknown): string {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    if (typeof obj.id === 'string') return obj.id;
    if (obj.item && typeof obj.item === 'object') {
      const item = obj.item as Record<string, unknown>;
      if (typeof item.id === 'string') return item.id;
    }
    if (obj.data && typeof obj.data === 'object') {
      const data = obj.data as Record<string, unknown>;
      if (typeof data.id === 'string') return data.id;
    }
  }
  throw new Error(`Could not extract item id from response: ${JSON.stringify(body)}`);
}

export function extractListingObject(body: unknown): Record<string, unknown> {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    if (obj.item && typeof obj.item === 'object') {
      return obj.item as Record<string, unknown>;
    }
    if (obj.data && typeof obj.data === 'object') {
      return obj.data as Record<string, unknown>;
    }
    if (typeof obj.id === 'string' && typeof obj.slug === 'string') {
      return obj;
    }
  }
  throw new Error(`Could not extract listing object from response: ${JSON.stringify(body)}`);
}

export async function createVerifiedConsentedRequest(
  client: E2EClient,
  options: {
    type?: RequestType;
    maxRecipients?: 1 | 2;
    skipConsent?: boolean;
    skipVerify?: boolean;
  } = {}
): Promise<{ requestId: string; referenceCode: string; requesterUserId: string }> {
  const userSession = await signInAsUser(client, {
    email: `buyer-${crypto.randomUUID().slice(0, 8)}@afrolink-e2e.test`
  });

  const payload = buildQualifiedRequestPayload(options.type ?? 'freight');
  const createRes = await client.webRequest('POST', '/api/v1/requests', {
    body: payload,
    idempotencyKey: uniqueIdempotencyKey('f22-create')
  });
  const created = expectJsonStatus<{ id: string; referenceCode: string }>(createRes, 201);

  if (!options.skipVerify) {
    const verifyRes = await client.webRequest(
      'POST',
      `/api/v1/requests/${created.id}/verify-contact`,
      {
        body: {
          channel: 'whatsapp',
          contactValue: '+221771234567',
          otpCode: '000000'
        },
        idempotencyKey: uniqueIdempotencyKey('f22-verify')
      }
    );
    expectJsonStatus(verifyRes, 200);
  }

  if (!options.skipConsent) {
    const consentRes = await client.webRequest(
      'POST',
      `/api/v1/requests/${created.id}/consent`,
      {
        body: buildConsentPayload(created.id, {
          maxRecipients: options.maxRecipients ?? 2
        }),
        idempotencyKey: uniqueIdempotencyKey('f22-consent')
      }
    );
    expect([200, 201]).toContain(consentRes.status);
  }

  return {
    requestId: created.id,
    referenceCode: created.referenceCode,
    requesterUserId: userSession.actor?.userId ?? ''
  };
}
