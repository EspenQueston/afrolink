import crypto from 'node:crypto';
import type {
  CreateQualifiedRequestInput,
  CreateReportInput,
  CreateSourcingTripInput,
  InitialCategoryKey,
  PilotCityCode,
  RequestType,
  SubmitRequestSharingConsentInput
} from '@afrolink/schemas';

export const PILOT_CITIES: readonly PilotCityCode[] = ['guangzhou', 'foshan'];

export const PILOT_DISTRICTS = {
  yuexiuXiaobei: {
    id: '11111111-1111-4111-8111-111111111101',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'yuexiu-xiaobei'
  },
  baiyunLogistics: {
    id: '11111111-1111-4111-8111-111111111102',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'baiyun-logistics'
  },
  haizhuPazhou: {
    id: '11111111-1111-4111-8111-111111111103',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'haizhu-pazhou'
  },
  shundeLecong: {
    id: '11111111-1111-4111-8111-111111111104',
    cityCode: 'foshan' as PilotCityCode,
    slug: 'shunde-lecong'
  },
  chanchengCeramics: {
    id: '11111111-1111-4111-8111-111111111105',
    cityCode: 'foshan' as PilotCityCode,
    slug: 'chancheng-ceramics'
  }
} as const;

export const PILOT_CATEGORIES: readonly InitialCategoryKey[] = [
  'markets',
  'hotels',
  'offices',
  'restaurants',
  'freight',
  'sourcing',
  'interpreters',
  'business_services'
];

export const PILOT_LISTINGS = {
  sahelPearl: {
    id: '33333333-3333-4333-8333-333333333301',
    slug: 'sahel-pearl-logistics-baiyun',
    categoryKey: 'freight' as InitialCategoryKey,
    cityCode: 'guangzhou' as PilotCityCode,
    districtSlug: 'baiyun-logistics',
    trustLevel: 'performance_observed',
    isSponsoredPlacement: false
  },
  canaanMarket: {
    id: '33333333-3333-4333-8333-333333333302',
    slug: 'canaan-export-apparel-market-yuexiu',
    categoryKey: 'markets' as InitialCategoryKey,
    cityCode: 'guangzhou' as PilotCityCode,
    districtSlug: 'yuexiu-xiaobei',
    trustLevel: 'location_checked',
    isSponsoredPlacement: false
  },
  koraFoshan: {
    id: '33333333-3333-4333-8333-333333333303',
    slug: 'lecong-louvre-furniture-sourcing-desk',
    categoryKey: 'sourcing' as InitialCategoryKey,
    cityCode: 'foshan' as PilotCityCode,
    districtSlug: 'shunde-lecong',
    trustLevel: 'identity_checked',
    isSponsoredPlacement: true
  },
  linguaBridge: {
    id: '33333333-3333-4333-8333-333333333304',
    slug: 'amina-lingua-pazhou-interpreters',
    categoryKey: 'interpreters' as InitialCategoryKey,
    cityCode: 'guangzhou' as PilotCityCode,
    districtSlug: 'haizhu-pazhou',
    trustLevel: 'claimed',
    isSponsoredPlacement: false
  }
} as const;

export function uniqueIdempotencyKey(prefix = 'e2e'): string {
  const cleanPrefix = (prefix.replace(/[^a-zA-Z0-9._:-]/g, '-') || 'e2e').slice(
    0,
    91
  );
  return `${cleanPrefix}-${crypto.randomUUID()}`;
}

export function buildQualifiedRequestPayload(
  type: RequestType,
  overrides: Record<string, unknown> = {}
): CreateQualifiedRequestInput {
  const common = {
    city: 'guangzhou' as PilotCityCode,
    targetDateStart: '2026-12-15',
    targetDateEnd: '2026-12-22',
    budgetMinUsd: 1500,
    budgetMaxUsd: 12000,
    preferredLanguage: 'fr' as const,
    preferredChannel: 'whatsapp' as const,
    urgencyDays: 14,
    summaryNeed:
      'Besoin vérifié sur le corridor Guangzhou-Foshan avec suivi traçable AfroLink.'
  };

  let base: CreateQualifiedRequestInput;
  switch (type) {
    case 'freight':
      base = {
        ...common,
        requestType: 'freight',
        details: {
          weightKg: 1250,
          volumeCbm: 6.5,
          destinationCountryCode: 'SN',
          destinationCity: 'Dakar',
          transportMode: 'sea_lcl',
          hasBatteriesOrLiquids: false
        }
      };
      break;
    case 'sourcing':
      base = {
        ...common,
        city: 'foshan',
        requestType: 'sourcing',
        details: {
          productSector: 'Mobilier hôtelier & luminaires LED',
          estimatedPurchaseUsd: 25000,
          needsFactoryInspection: true,
          needsConsolidation: true
        }
      };
      break;
    case 'interpretation':
      base = {
        ...common,
        requestType: 'interpretation',
        details: {
          sourceLanguage: 'fr',
          targetLanguage: 'zh-CN',
          durationDays: 4,
          missionContext: 'factory_visit'
        }
      };
      break;
    case 'office':
      base = {
        ...common,
        requestType: 'office',
        details: {
          surfaceSqmMin: 85,
          workstationsCount: 6,
          durationMonths: 12,
          needsWarehouseAttachment: true
        }
      };
      break;
    case 'accommodation':
      base = {
        ...common,
        requestType: 'accommodation',
        details: {
          guestsCount: 2,
          nightsCount: 14,
          preferredDistrict: 'yuexiu-xiaobei'
        }
      };
      break;
    case 'business_support':
      base = {
        ...common,
        requestType: 'business_support',
        details: {
          entityStage: 'existing_foreign_company',
          declaredAdministrativeNeed: 'company_registration_orientation'
        }
      };
      break;
  }

  return {
    ...base,
    ...overrides,
    details: {
      ...base.details,
      ...((overrides.details as Record<string, unknown> | undefined) ?? {})
    }
  } as CreateQualifiedRequestInput;
}

export function buildConsentPayload(
  requestId: string,
  overrides: Partial<SubmitRequestSharingConsentInput> = {}
): SubmitRequestSharingConsentInput {
  return {
    requestId,
    maxRecipients: 2,
    policyVersion: '2026-11-v1',
    explicitConsentAccepted: true,
    ...overrides
  };
}

export function buildTripPayload(
  overrides: Partial<CreateSourcingTripInput> = {}
): CreateSourcingTripInput {
  return {
    title: 'Mission Sourcing Guangzhou & Lecong',
    startDate: '2026-12-10',
    endDate: '2026-12-18',
    items: [
      {
        listingId: PILOT_LISTINGS.canaanMarket.id,
        sortOrder: 0,
        privateNote: 'CONFIDENTIEL_NOTE_PRIVEE: négocier MOQ 200 unités'
      },
      {
        listingId: PILOT_LISTINGS.sahelPearl.id,
        sortOrder: 1,
        privateNote: 'CONFIDENTIEL_NOTE_FRET: vérifier tarif LCL Dakar'
      }
    ],
    ...overrides
  };
}

export function buildClaimPayload(
  listingId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    listingId,
    legalName: 'Guangzhou Sahel Pearl International Freight Co., Ltd.',
    displayName: 'Sahel Pearl Cargo',
    representativeRole: 'Directeur des opérations export',
    businessRegistrationNumber: '91440101MA59TEST88',
    corporateContactEmail: 'ops@sahelpearl.example.com',
    corporatePhoneE164: '+8613800138001',
    ...overrides
  };
}

export function buildReviewPayload(
  listingId: string,
  traceableInteractionId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    listingId,
    traceableInteractionType: 'accepted_request_assignment',
    traceableInteractionId,
    overallRating: 5,
    criteriaRatings: {
      responsiveness: 5,
      transparency: 5,
      accuracy: 4
    },
    comment:
      'Pesée contradictoire conforme et suivi de chargement conteneur très transparent à Baiyun.',
    ...overrides
  };
}

export function buildReportPayload(
  entityId: string,
  overrides: Record<string, unknown> = {}
): CreateReportInput {
  return {
    entityType: 'listing',
    entityId,
    category: 'wrong_contact_or_hours',
    description:
      'Horaires affichés non concordants lors de notre passage au bureau de Shijing.',
    ...overrides
  };
}
