import { z } from 'zod';
import {
  appLocaleSchema,
  contactChannelSchema,
  cursorPaginationSchema,
  pilotCityCodeSchema,
  trustLevelSchema
} from './common';

export const initialCategoryKeySchema = z.enum([
  'markets',
  'hotels',
  'offices',
  'restaurants',
  'freight',
  'sourcing',
  'interpreters',
  'business_services'
]);
export type InitialCategoryKey = z.infer<typeof initialCategoryKeySchema>;

export const openingHourRuleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  opensAt: z.string().regex(/^\d{2}:\d{2}$/),
  closesAt: z.string().regex(/^\d{2}:\d{2}$/),
  isClosed: z.boolean().default(false),
  note: z.string().max(160).optional()
});

export const listingContactPublicSchema = z.object({
  channel: contactChannelSchema,
  displayValue: z.string().min(2).max(120),
  isVerified: z.boolean()
});

export const listingPublicSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(2).max(140),
  officialName: z.string().min(2).max(200),
  commonName: z.string().max(200).nullable(),
  categoryKey: initialCategoryKeySchema,
  cityCode: pilotCityCodeSchema,
  districtSlug: z.string(),
  districtName: z.string(),
  addressZh: z.string().min(2),
  addressTranslated: z.string(),
  nearestMetroOrLandmark: z.string().nullable(),
  coordinatesWgs84: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180)
  }),
  coordinatesGcj02: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180)
    })
    .nullable(),
  spokenLanguages: z.array(appLocaleSchema),
  priceBand: z.number().int().min(1).max(4).nullable(),
  trustLevel: trustLevelSchema,
  lastCheckedAt: z.string().datetime().nullable(),
  isSponsoredPlacement: z.boolean().default(false),
  title: z.string(),
  summary: z.string(),
  servicesTags: z.array(z.string()),
  distanceMeters: z.number().nonnegative().optional(),
  averageScore: z.number().min(0).max(5).nullable().optional(),
  reviewCount: z.number().int().nonnegative().optional()
});
export type ListingPublicSummary = z.infer<typeof listingPublicSummarySchema>;

export const catalogSearchQuerySchema = cursorPaginationSchema
  .extend({
    q: z.string().trim().max(120).optional(),
    city: pilotCityCodeSchema.optional(),
    district: z.string().trim().max(64).optional(),
    category: initialCategoryKeySchema.optional(),
    languages: z
      .union([
        z.array(appLocaleSchema),
        z.string().transform((val) =>
          val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ])
      .pipe(z.array(appLocaleSchema))
      .optional(),
    trustLevels: z
      .union([
        z.array(trustLevelSchema),
        z.string().transform((val) =>
          val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ])
      .pipe(z.array(trustLevelSchema))
      .optional(),
    openNow: z
      .union([
        z.boolean(),
        z.enum(['true', 'false']).transform((v) => v === 'true')
      ])
      .optional(),
    maxPriceBand: z.coerce.number().int().min(1).max(4).optional(),
    minRating: z.coerce.number().min(1).max(5).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusMeters: z.coerce.number().int().min(200).max(50000).default(10000),
    sortBy: z
      .enum(['relevance', 'proximity', 'popular_useful', 'recently_checked', 'highest_rated'])
      .default('relevance')
  })
  .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: 'Both lat and lng must be provided together.',
    path: ['lat']
  });
export type CatalogSearchQuery = z.infer<typeof catalogSearchQuerySchema>;

export const createSourcingTripSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    items: z
      .array(
        z.object({
          listingId: z.string().uuid(),
          sortOrder: z.number().int().min(0),
          privateNote: z.string().max(500).optional()
        })
      )
      .max(50)
      .default([])
  })
  .refine((data) => !data.startDate || !data.endDate || data.startDate <= data.endDate, {
    message: 'startDate must be on or before endDate.',
    path: ['endDate']
  });
export type CreateSourcingTripInput = z.infer<typeof createSourcingTripSchema>;
