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

export const accommodationUnitSchema = z.object({
  id: z.string().min(1).max(80),
  nameFr: z.string().min(2).max(160),
  nameEn: z.string().min(2).max(160),
  areaSqm: z.number().int().positive(),
  bedConfigFr: z.string().min(2).max(120),
  bedConfigEn: z.string().min(2).max(120),
  maxGuests: z.number().int().min(1).max(12),
  hasWindow: z.boolean().default(true),
  breakfastIncluded: z.boolean().default(false),
  freeCancellation: z.boolean().default(true),
  pricePerNightCny: z.number().int().positive(),
  monthlyRateCny: z.number().int().positive().optional(),
  imageUrl: z.string().url()
});
export type AccommodationUnit = z.infer<typeof accommodationUnitSchema>;

export const accommodationProfileSchema = z.object({
  propertyType: z.enum(['hotel', 'serviced_apartment', 'residence']),
  foreignGuestRegistration: z.boolean().default(true),
  checkInTime: z.string().default('14:00'),
  checkOutTime: z.string().default('12:00'),
  startingPriceCny: z.number().int().positive(),
  monthlyRateFromCny: z.number().int().positive().optional(),
  depositPolicyFr: z.string().max(240),
  depositPolicyEn: z.string().max(240),
  amenities: z.array(z.string()).default([]),
  units: z.array(accommodationUnitSchema).default([])
});
export type AccommodationProfile = z.infer<typeof accommodationProfileSchema>;

export const restaurantDishSchema = z.object({
  id: z.string().min(1).max(80),
  nameFr: z.string().min(2).max(160),
  nameEn: z.string().min(2).max(160),
  nameZh: z.string().min(1).max(120),
  category: z.enum(['signature', 'set_menu', 'grill', 'drink']),
  priceCny: z.number().int().positive(),
  isSignature: z.boolean().default(false),
  servesCount: z.number().int().min(1).max(12).optional(),
  imageUrl: z.string().url()
});
export type RestaurantDish = z.infer<typeof restaurantDishSchema>;

export const restaurantProfileSchema = z.object({
  cuisineTags: z.array(z.string()).default([]),
  halalCertified: z.boolean().default(false),
  avgSpendCny: z.number().int().positive(),
  privateRoomAvailable: z.boolean().default(false),
  deliveryAvailable: z.boolean().default(false),
  seatingCapacity: z.number().int().positive().optional(),
  dishes: z.array(restaurantDishSchema).default([])
});
export type RestaurantProfile = z.infer<typeof restaurantProfileSchema>;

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
  reviewCount: z.number().int().nonnegative().optional(),
  accommodationSummary: z
    .object({
      propertyType: z.enum(['hotel', 'serviced_apartment', 'residence']),
      foreignGuestRegistration: z.boolean(),
      startingPriceCny: z.number().int().positive(),
      monthlyRateFromCny: z.number().int().positive().optional(),
      amenities: z.array(z.string()).default([])
    })
    .nullable()
    .optional(),
  restaurantSummary: z
    .object({
      cuisineTags: z.array(z.string()).default([]),
      halalCertified: z.boolean(),
      avgSpendCny: z.number().int().positive(),
      privateRoomAvailable: z.boolean(),
      deliveryAvailable: z.boolean()
    })
    .nullable()
    .optional()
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
