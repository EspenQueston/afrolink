import { z } from 'zod';
import {
  appLocaleSchema,
  contactChannelSchema,
  listingStatusSchema,
  pilotCityCodeSchema,
  staffRoleKeySchema,
  translationStatusSchema,
  trustLevelSchema
} from './common';
import {
  accommodationProfileSchema,
  freightProfileSchema,
  initialCategoryKeySchema,
  interpreterProfileSchema,
  restaurantProfileSchema,
  safeHttpsImageUrlSchema,
  sourcingProfileSchema
} from './catalog';
import { creditRefundReasonSchema, MAX_ALLOWED_RECIPIENTS, requestStatusSchema } from './requests';

export const verifyContactRequestSchema = z.union([
  z.object({
    action: z.literal('send'),
    channel: contactChannelSchema,
    contactValue: z.string().trim().min(5).max(160)
  }),
  z.object({
    action: z.literal('confirm'),
    channel: contactChannelSchema.optional(),
    contactValue: z.string().trim().min(5).max(160).optional(),
    challengeId: z.string().min(4).max(128).optional(),
    code: z.string().trim().min(4).max(12)
  }),
  z.object({
    action: z.undefined().optional(),
    channel: contactChannelSchema,
    contactValue: z.string().trim().min(5).max(160),
    otpCode: z.string().trim().min(4).max(12)
  })
]);
export type VerifyContactRequestInput = z.infer<typeof verifyContactRequestSchema>;

export const transitionRequestSchema = z.object({
  toStatus: requestStatusSchema,
  note: z.string().trim().max(500).optional()
});
export type TransitionRequestInput = z.infer<typeof transitionRequestSchema>;

export const requestFeedbackSchema = z.object({
  outcomeRating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1200).optional(),
  wouldRecommend: z.boolean().optional()
});
export type RequestFeedbackInput = z.infer<typeof requestFeedbackSchema>;

export const partnerAssignmentStatusUpdateSchema = z.object({
  status: z.enum(['contacted', 'quoted', 'won', 'lost']),
  note: z.string().trim().max(500).optional()
});
export type PartnerAssignmentStatusUpdateInput = z.infer<
  typeof partnerAssignmentStatusUpdateSchema
>;

export const partnerListingUpdateSchema = z.object({
  listingId: z.string().uuid(),
  commonName: z.string().trim().min(2).max(200).optional(),
  nearestMetroOrLandmark: z.string().trim().max(200).nullable().optional(),
  websiteUrl: z.string().url().max(300).optional(),
  spokenLanguages: z.array(appLocaleSchema).min(1).optional(),
  summaryFr: z.string().trim().min(10).max(600).optional(),
  summaryEn: z.string().trim().min(10).max(600).optional(),
  servicesTagsFr: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  mediaUrls: z.array(safeHttpsImageUrlSchema).max(12).optional(),
  wechatQrUrl: safeHttpsImageUrlSchema.nullable().optional(),
  accommodationProfile: accommodationProfileSchema.nullable().optional(),
  restaurantProfile: restaurantProfileSchema.nullable().optional(),
  freightProfile: freightProfileSchema.nullable().optional(),
  sourcingProfile: sourcingProfileSchema.nullable().optional(),
  interpreterProfile: interpreterProfileSchema.nullable().optional()
});

export const adminMfaVerifySchema = z.object({
  code: z.string().trim().min(6).max(12),
  method: z.enum(['totp', 'webauthn', 'recovery']).default('totp')
});

export const adminListingTranslationSchema = z.object({
  title: z.string().trim().min(2).max(220),
  summary: z.string().trim().min(5).max(800),
  description: z.string().trim().min(5).max(5000).optional().default(''),
  addressTranslated: z.string().trim().min(2).max(300),
  servicesTags: z.array(z.string().trim().min(1).max(60)).optional().default([]),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  translationStatus: translationStatusSchema.optional().default('draft')
});

export const adminListingCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(140)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  officialName: z.string().trim().min(2).max(200),
  commonName: z.string().trim().max(200).nullable().optional(),
  primaryCategoryId: z.string().uuid().optional(),
  categoryKey: initialCategoryKeySchema,
  cityCode: pilotCityCodeSchema,
  districtId: z.string().uuid().optional(),
  districtSlug: z.string().trim().min(2).max(80).optional(),
  addressZh: z.string().trim().min(2).max(300),
  nearestMetroOrLandmark: z.string().trim().max(200).nullable().optional(),
  coordinatesWgs84: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }),
  spokenLanguages: z.array(appLocaleSchema).min(1).default(['fr', 'en']),
  priceBand: z.number().int().min(1).max(4).nullable().optional(),
  organizationId: z.string().uuid().nullable().optional(),
  trustLevel: trustLevelSchema.optional().default('unclaimed'),
  contacts: z
    .array(
      z.object({
        channel: z.enum(['whatsapp', 'wechat', 'phone', 'email']),
        contactValue: z.string().trim().min(2).max(160),
        isPublic: z.boolean().optional().default(true),
        isVerified: z.boolean().optional().default(false)
      })
    )
    .optional(),
  hours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        opensAt: z.string().nullable(),
        closesAt: z.string().nullable(),
        isClosed: z.boolean().default(false)
      })
    )
    .optional(),
  mediaUrls: z.array(safeHttpsImageUrlSchema).max(12).optional(),
  wechatQrUrl: safeHttpsImageUrlSchema.nullable().optional(),
  accommodationProfile: accommodationProfileSchema.nullable().optional(),
  restaurantProfile: restaurantProfileSchema.nullable().optional(),
  freightProfile: freightProfileSchema.nullable().optional(),
  sourcingProfile: sourcingProfileSchema.nullable().optional(),
  interpreterProfile: interpreterProfileSchema.nullable().optional(),
  translations: z.record(appLocaleSchema, adminListingTranslationSchema)
});
export type AdminListingCreateInput = z.infer<typeof adminListingCreateSchema>;

export const adminListingPatchSchema = z.object({
  officialName: z.string().trim().min(2).max(200).optional(),
  commonName: z.string().trim().max(200).nullable().optional(),
  categoryKey: initialCategoryKeySchema.optional(),
  cityCode: pilotCityCodeSchema.optional(),
  districtSlug: z.string().trim().min(2).max(80).optional(),
  addressZh: z.string().trim().min(2).max(300).optional(),
  nearestMetroOrLandmark: z.string().trim().max(200).nullable().optional(),
  coordinatesWgs84: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180)
    })
    .optional(),
  spokenLanguages: z.array(appLocaleSchema).min(1).optional(),
  priceBand: z.number().int().min(1).max(4).nullable().optional(),
  trustLevel: trustLevelSchema.optional(),
  verificationExpiresAt: z.string().datetime().nullable().optional(),
  contacts: z
    .array(
      z.object({
        channel: z.enum(['whatsapp', 'wechat', 'phone', 'email']),
        contactValue: z.string().trim().min(2).max(160),
        isPublic: z.boolean().optional().default(true),
        isVerified: z.boolean().optional().default(false)
      })
    )
    .optional(),
  hours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        opensAt: z.string().nullable(),
        closesAt: z.string().nullable(),
        isClosed: z.boolean().default(false)
      })
    )
    .optional(),
  mediaUrls: z.array(safeHttpsImageUrlSchema).max(12).optional(),
  wechatQrUrl: safeHttpsImageUrlSchema.nullable().optional(),
  accommodationProfile: accommodationProfileSchema.nullable().optional(),
  restaurantProfile: restaurantProfileSchema.nullable().optional(),
  freightProfile: freightProfileSchema.nullable().optional(),
  sourcingProfile: sourcingProfileSchema.nullable().optional(),
  interpreterProfile: interpreterProfileSchema.nullable().optional(),
  translations: z.record(appLocaleSchema, adminListingTranslationSchema).optional()
});
export type AdminListingPatchInput = z.infer<typeof adminListingPatchSchema>;

export const partnerKybSubmissionSchema = z
  .object({
    businessLicenseNo: z.string().trim().min(4).max(80),
    licenseDocUrl: safeHttpsImageUrlSchema,
    officePhotoUrl: safeHttpsImageUrlSchema,
    notes: z.string().trim().max(400).optional()
  })
  .strict();
export type PartnerKybSubmissionInput = z.infer<typeof partnerKybSubmissionSchema>;

export const adminListingStatusActionSchema = z.object({
  action: z.enum(['publish', 'suspend', 'expire', 'archive', 'draft']),
  reason: z.string().trim().min(3).max(500).optional(),
  status: listingStatusSchema.optional()
});
export type AdminListingStatusActionInput = z.infer<typeof adminListingStatusActionSchema>;

export const adminAssignRequestSchema = z.object({
  organizationIds: z.array(z.string().uuid()).min(1).max(MAX_ALLOWED_RECIPIENTS)
});
export type AdminAssignRequestInput = z.infer<typeof adminAssignRequestSchema>;

export const adminInvalidateRefundSchema = z.object({
  reason: creditRefundReasonSchema,
  assignmentId: z.string().uuid().optional(),
  notes: z.string().trim().max(1000).optional()
});
export type AdminInvalidateRefundInput = z.infer<typeof adminInvalidateRefundSchema>;

export const adminCreditTopupSchema = z
  .object({
    organizationId: z.string().uuid(),
    credits: z.number().int().min(1).max(100_000).optional(),
    delta: z.number().int().min(1).max(100_000).optional(),
    externalInvoiceRef: z.string().trim().min(3).max(120).optional(),
    externalRef: z.string().trim().min(3).max(120).optional(),
    reason: z.string().trim().max(80).optional(),
    note: z.string().trim().max(500).optional()
  })
  .refine((d) => (d.credits ?? d.delta) !== undefined, {
    message: 'credits or delta is required.',
    path: ['credits']
  })
  .refine((d) => (d.externalInvoiceRef ?? d.externalRef) !== undefined, {
    message: 'externalInvoiceRef or externalRef is required.',
    path: ['externalInvoiceRef']
  })
  .transform((d) => ({
    organizationId: d.organizationId,
    credits: (d.credits ?? d.delta)!,
    externalInvoiceRef: (d.externalInvoiceRef ?? d.externalRef)!,
    note: d.note
  }));
export type AdminCreditTopupInput = z.infer<typeof adminCreditTopupSchema>;

export const adminModerationDecisionSchema = z
  .object({
    targetType: z.enum(['report', 'review', 'listing', 'guide', 'partner']).optional(),
    targetEntityType: z.enum(['report', 'review', 'listing', 'guide', 'partner']).optional(),
    targetId: z.string().uuid().optional(),
    targetEntityId: z.string().uuid().optional(),
    reportId: z.string().uuid().optional(),
    decision: z.enum([
      'approve',
      'approve_review',
      'reject',
      'reject_review',
      'hide_temporarily',
      'restore',
      'suspend_listing',
      'resolve_report',
      'dismiss_report'
    ]),
    reason: z.string().trim().min(5).max(1000)
  })
  .refine((d) => Boolean(d.targetType ?? d.targetEntityType), {
    message: 'targetType or targetEntityType is required.',
    path: ['targetType']
  })
  .refine((d) => Boolean(d.targetId ?? d.targetEntityId ?? d.reportId), {
    message: 'targetId or targetEntityId is required.',
    path: ['targetId']
  })
  .transform((d) => {
    const rawType = (d.targetType ?? d.targetEntityType)!;
    const normalizedType: 'report' | 'review' = rawType === 'review' ? 'review' : 'report';
    const normalizedDecision =
      d.decision === 'approve'
        ? 'approve_review'
        : d.decision === 'reject'
          ? 'reject_review'
          : d.decision;
    return {
      targetType: normalizedType,
      targetId: (d.targetId ?? d.targetEntityId ?? d.reportId)!,
      decision: normalizedDecision as
        | 'approve_review'
        | 'reject_review'
        | 'hide_temporarily'
        | 'restore'
        | 'suspend_listing'
        | 'resolve_report'
        | 'dismiss_report',
      reason: d.reason
    };
  });
export type AdminModerationDecisionInput = z.infer<typeof adminModerationDecisionSchema>;

export const adminGuideTranslationSchema = z.object({
  title: z.string().trim().min(3).max(220),
  excerpt: z.string().trim().min(10).max(500),
  bodyMdx: z.string().trim().min(20).max(20_000),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  relatedListingIds: z.array(z.string().uuid()).optional().default([]),
  translationStatus: translationStatusSchema.optional().default('draft')
});

export const adminGuideUpsertSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(140)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  cityCode: pilotCityCodeSchema.nullable().optional(),
  status: z.enum(['draft', 'in_review', 'scheduled', 'published', 'archived']).default('draft'),
  isSponsored: z.boolean().default(false),
  expiresAt: z.string().datetime().nullable().optional(),
  translations: z.record(appLocaleSchema, adminGuideTranslationSchema)
});
export type AdminGuideUpsertInput = z.infer<typeof adminGuideUpsertSchema>;

export const adminGuidePatchSchema = z.object({
  cityCode: pilotCityCodeSchema.nullable().optional(),
  status: z.enum(['draft', 'in_review', 'scheduled', 'published', 'archived']).optional(),
  isSponsored: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  translations: z.record(appLocaleSchema, adminGuideTranslationSchema).optional()
});
export type AdminGuidePatchInput = z.infer<typeof adminGuidePatchSchema>;

export const adminRoleGrantSchema = z
  .object({
    userId: z.string().uuid(),
    roleKey: staffRoleKeySchema.optional(),
    action: z.enum(['grant', 'revoke', 'offboard']).default('grant'),
    expiresAt: z.string().datetime().nullable().optional()
  })
  .superRefine((val, ctx) => {
    if (val.action !== 'offboard' && !val.roleKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['roleKey'],
        message: 'roleKey is required for grant and revoke actions.'
      });
    }
    if (val.action === 'grant' && val.expiresAt) {
      const ts = Date.parse(val.expiresAt);
      if (!Number.isFinite(ts) || ts <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expiresAt'],
          message: 'expiresAt must be a future ISO timestamp.'
        });
      }
    }
  });

export const analyticsEventInputSchema = z.object({
  name: z.enum([
    'app_visited',
    'search_performed',
    'listing_viewed',
    'favorite_saved',
    'trip_created',
    'contact_action_clicked',
    'request_started',
    'request_consented_submitted',
    'partner_assigned',
    'partner_contact_confirmed',
    'request_outcome_declared'
  ]),
  listingId: z.string().uuid().optional(),
  properties: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).default({})
});

export const markNotificationReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  read: z.boolean().optional(),
  markAll: z.boolean().optional()
});
