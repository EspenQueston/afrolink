import { z } from 'zod';
import { appLocaleSchema, contactChannelSchema, pilotCityCodeSchema } from './common';

export const MAX_ALLOWED_RECIPIENTS = 2 as const;

export const requestTypeSchema = z.enum([
  'sourcing',
  'freight',
  'interpretation',
  'office',
  'accommodation',
  'business_support'
]);
export type RequestType = z.infer<typeof requestTypeSchema>;

export const requestStatusSchema = z.enum([
  'draft',
  'contact_verified',
  'consented',
  'qualified',
  'matched',
  'accepted',
  'expired',
  'contacted',
  'quoted',
  'won',
  'lost',
  'cancelled',
  'invalid'
]);
export type RequestStatus = z.infer<typeof requestStatusSchema>;

const baseQualifiedRequestFields = {
  city: pilotCityCodeSchema,
  targetDateStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetDateEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  budgetMinUsd: z.number().nonnegative().max(10_000_000).optional(),
  budgetMaxUsd: z.number().positive().max(10_000_000).optional(),
  preferredLanguage: appLocaleSchema,
  preferredChannel: contactChannelSchema,
  urgencyDays: z.number().int().min(1).max(180),
  summaryNeed: z.string().trim().min(15).max(1200)
};

export const freightDetailsSchema = z.object({
  requestType: z.literal('freight'),
  ...baseQualifiedRequestFields,
  details: z.object({
    weightKg: z.number().positive().max(500_000),
    volumeCbm: z.number().positive().max(5_000),
    destinationCountryCode: z.string().length(2),
    destinationCity: z.string().trim().min(2).max(100),
    transportMode: z.enum(['air', 'sea_fcl', 'sea_lcl', 'express']),
    hasBatteriesOrLiquids: z.boolean().default(false)
  })
});

export const sourcingDetailsSchema = z.object({
  requestType: z.literal('sourcing'),
  ...baseQualifiedRequestFields,
  details: z.object({
    productSector: z.string().trim().min(3).max(120),
    estimatedPurchaseUsd: z.number().positive().max(10_000_000),
    needsFactoryInspection: z.boolean().default(false),
    needsConsolidation: z.boolean().default(false)
  })
});

export const interpretationDetailsSchema = z.object({
  requestType: z.literal('interpretation'),
  ...baseQualifiedRequestFields,
  details: z.object({
    sourceLanguage: appLocaleSchema,
    targetLanguage: z.enum(['zh-CN', 'en', 'fr', 'pt']),
    durationDays: z.number().int().min(1).max(60),
    missionContext: z.enum(['wholesale_market', 'factory_visit', 'trade_fair', 'business_negotiation'])
  })
});

export const officeDetailsSchema = z.object({
  requestType: z.literal('office'),
  ...baseQualifiedRequestFields,
  details: z.object({
    surfaceSqmMin: z.number().positive().max(10_000),
    workstationsCount: z.number().int().min(1).max(200),
    durationMonths: z.number().int().min(1).max(60),
    needsWarehouseAttachment: z.boolean().default(false)
  })
});

export const accommodationDetailsSchema = z.object({
  requestType: z.literal('accommodation'),
  ...baseQualifiedRequestFields,
  details: z.object({
    guestsCount: z.number().int().min(1).max(20),
    nightsCount: z.number().int().min(1).max(365),
    preferredDistrict: z.string().trim().max(80).optional()
  })
});

export const businessSupportDetailsSchema = z.object({
  requestType: z.literal('business_support'),
  ...baseQualifiedRequestFields,
  details: z.object({
    entityStage: z.enum(['exploratory', 'existing_foreign_company', 'existing_hk_or_cn_entity']),
    declaredAdministrativeNeed: z.enum([
      'company_registration_orientation',
      'accounting_tax_partner',
      'trade_compliance_check',
      'chamber_or_b2b_intro'
    ])
  })
});

export const createQualifiedRequestSchema = z.discriminatedUnion('requestType', [
  freightDetailsSchema,
  sourcingDetailsSchema,
  interpretationDetailsSchema,
  officeDetailsSchema,
  accommodationDetailsSchema,
  businessSupportDetailsSchema
]);
export type CreateQualifiedRequestInput = z.infer<typeof createQualifiedRequestSchema>;

export const submitRequestSharingConsentSchema = z.object({
  requestId: z.string().uuid(),
  maxRecipients: z.number().int().min(1).max(MAX_ALLOWED_RECIPIENTS),
  policyVersion: z.string().min(3).max(32),
  explicitConsentAccepted: z.literal(true)
});
export type SubmitRequestSharingConsentInput = z.infer<typeof submitRequestSharingConsentSchema>;

export const creditRefundReasonSchema = z.enum([
  'unreachable_verified_contact',
  'duplicate_request',
  'spam_or_fraudulent_lead',
  'out_of_declared_scope'
]);
export type CreditRefundReason = z.infer<typeof creditRefundReasonSchema>;
