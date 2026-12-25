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

const PRIVATE_HOST_RE =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1\]?|172\.(1[6-9]|2\d|3[01])\.)/i;

const SAFE_UPLOAD_PATH_RE = /^\/uploads\/[a-zA-Z0-9._/-]+$/;

export const safeHttpsImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (raw) => {
      if (SAFE_UPLOAD_PATH_RE.test(raw) && !raw.includes('..')) {
        return true;
      }
      try {
        const u = new URL(raw);
        return u.protocol === 'https:' && !PRIVATE_HOST_RE.test(u.hostname);
      } catch {
        return false;
      }
    },
    { message: 'Image URL must use https:// (public host) or an uploaded /uploads/... path.' }
  );

export const accommodationUnitSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    nameFr: z.string().trim().min(2).max(160),
    nameEn: z.string().trim().min(2).max(160),
    areaSqm: z.number().int().min(8).max(2000),
    bedConfigFr: z.string().trim().min(2).max(120),
    bedConfigEn: z.string().trim().min(2).max(120),
    maxGuests: z.number().int().min(1).max(12),
    hasWindow: z.boolean().default(true),
    breakfastIncluded: z.boolean().default(false),
    freeCancellation: z.boolean().default(true),
    pricePerNightCny: z.number().int().min(20).max(100_000),
    monthlyRateCny: z.number().int().min(500).max(500_000).optional(),
    imageUrl: safeHttpsImageUrlSchema
  })
  .strict();
export type AccommodationUnit = z.infer<typeof accommodationUnitSchema>;

export const accommodationPoliciesSchema = z
  .object({
    checkInFrom: z.string().regex(/^\d{2}:\d{2}$/).default('12:00'),
    checkOutUntil: z.string().regex(/^\d{2}:\d{2}$/).default('14:00'),
    allowed: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
    notAllowed: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
    conditionsFr: z.string().trim().max(300).default(''),
    conditionsEn: z.string().trim().max(300).default('')
  })
  .strict();
export type AccommodationPolicies = z.infer<typeof accommodationPoliciesSchema>;

export const accommodationProfileSchema = z
  .object({
    propertyType: z.enum(['hotel', 'serviced_apartment', 'residence']),
    foreignGuestRegistration: z.boolean().default(true),
    checkInTime: z.string().regex(/^\d{2}:\d{2}$/).default('12:00'),
    checkOutTime: z.string().regex(/^\d{2}:\d{2}$/).default('14:00'),
    startingPriceCny: z.number().int().min(20).max(100_000),
    monthlyRateFromCny: z.number().int().min(500).max(500_000).optional(),
    depositPolicyFr: z.string().trim().max(240),
    depositPolicyEn: z.string().trim().max(240),
    policies: accommodationPoliciesSchema.optional(),
    amenities: z.array(z.string().trim().min(1).max(48)).max(20).default([]),
    units: z.array(accommodationUnitSchema).max(30).default([])
  })
  .strict();
export type AccommodationProfile = z.infer<typeof accommodationProfileSchema>;

export const restaurantDishSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    nameFr: z.string().trim().min(2).max(160),
    nameEn: z.string().trim().min(2).max(160),
    nameZh: z.string().trim().min(1).max(120),
    category: z.enum(['signature', 'set_menu', 'grill', 'drink']),
    priceCny: z.number().int().min(1).max(50_000),
    isSignature: z.boolean().default(false),
    servesCount: z.number().int().min(1).max(20).optional(),
    imageUrl: safeHttpsImageUrlSchema
  })
  .strict();
export type RestaurantDish = z.infer<typeof restaurantDishSchema>;

export const restaurantProfileSchema = z
  .object({
    cuisineTags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    halalCertified: z.boolean().default(false),
    avgSpendCny: z.number().int().min(5).max(50_000),
    privateRoomAvailable: z.boolean().default(false),
    deliveryAvailable: z.boolean().default(false),
    seatingCapacity: z.number().int().min(1).max(2000).optional(),
    reservationTimeSlots: z
      .array(z.string().regex(/^\d{2}:\d{2}$/))
      .max(24)
      .default(['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30']),
    dishes: z.array(restaurantDishSchema).max(60).default([])
  })
  .strict();
export type RestaurantProfile = z.infer<typeof restaurantProfileSchema>;

export const freightModeSchema = z.enum(['sea_lcl', 'air_cargo', 'express']);
export type FreightMode = z.infer<typeof freightModeSchema>;

export const freightCurrencySchema = z.enum(['USD', 'XAF', 'XOF', 'CNY', 'EUR']);
export type FreightCurrency = z.infer<typeof freightCurrencySchema>;

export const freightUnitSchema = z.enum(['kg', 'cbm', 'piece', 'carton']);
export type FreightUnit = z.infer<typeof freightUnitSchema>;

export const freightTariffItemSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    countryCode: z.string().trim().min(2).max(4).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    productCategoryFr: z.string().trim().min(2).max(120),
    productCategoryEn: z.string().trim().min(2).max(120),
    mode: freightModeSchema,
    unit: freightUnitSchema,
    price: z.number().positive().max(10_000_000),
    currency: freightCurrencySchema.default('USD'),
    transitDays: z.string().trim().min(1).max(60),
    destinationNote: z.string().trim().max(80).optional()
  })
  .strict();
export type FreightTariffItem = z.infer<typeof freightTariffItemSchema>;

export const freightAfricaOfficeSchema = z
  .object({
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(2).max(200),
    phone: z.string().trim().min(5).max(40),
    contactName: z.string().trim().max(80).optional()
  })
  .strict();
export type FreightAfricaOffice = z.infer<typeof freightAfricaOfficeSchema>;

export const freightCityRateSchema = z
  .object({
    city: z.string().trim().min(2).max(80),
    seaRatePerCbm: z.number().positive().max(10_000_000).optional(),
    airRatePerKg: z.number().positive().max(1_000_000).optional(),
    expressRatePerKg: z.number().positive().max(1_000_000).optional(),
    seaTransitDays: z.string().trim().max(32).optional(),
    airTransitDays: z.string().trim().max(32).optional()
  })
  .strict();
export type FreightCityRate = z.infer<typeof freightCityRateSchema>;

export const freightCorridorSchema = z
  .object({
    countryCode: z.string().trim().min(2).max(4),
    countryNameFr: z.string().trim().min(2).max(80),
    countryNameEn: z.string().trim().min(2).max(80),
    portOrHub: z.string().trim().min(2).max(80),
    currency: freightCurrencySchema.optional(),
    seaRatePerCbm: z.number().positive().max(10_000_000).optional(),
    airRatePerKg: z.number().positive().max(1_000_000).optional(),
    expressRatePerKg: z.number().positive().max(1_000_000).optional(),
    seaUsdPerCbm: z.number().min(10).max(10_000).optional(),
    airUsdPerKg: z.number().min(1).max(200).optional(),
    seaTransitDays: z.string().trim().max(32).optional(),
    airTransitDays: z.string().trim().max(32).optional(),
    frequencyFr: z.string().trim().max(60).default('Hebdomadaire'),
    frequencyEn: z.string().trim().max(60).default('Weekly'),
    directRoute: z.boolean().default(true),
    cityRates: z.array(freightCityRateSchema).max(20).optional()
  })
  .strict();
export type FreightCorridor = z.infer<typeof freightCorridorSchema>;

export const freightProfileSchema = z
  .object({
    modes: z.array(freightModeSchema).min(1).max(6),
    currency: freightCurrencySchema.default('USD'),
    ddpAvailable: z.boolean().default(true),
    freeStorageDays: z.number().int().min(0).max(90).default(15),
    minWeightKg: z.number().min(0).max(10_000).default(1),
    minVolumeCbm: z.number().min(0).max(100).default(0.5),
    docFeeUsd: z.number().min(0).max(2000).default(35),
    warehouseCity: z.string().trim().min(2).max(80),
    secondaryWarehouseZh: z.string().trim().max(240).optional(),
    roundingRulesFr: z.string().trim().max(300).optional(),
    roundingRulesEn: z.string().trim().max(300).optional(),
    paymentTermsFr: z.string().trim().max(240).optional(),
    paymentTermsEn: z.string().trim().max(240).optional(),
    acceptedGoods: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
    restrictedGoods: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
    corridors: z.array(freightCorridorSchema).max(30).default([]),
    tariffGrid: z.array(freightTariffItemSchema).max(40).default([]),
    africaOffices: z.array(freightAfricaOfficeSchema).max(10).default([])
  })
  .strict();
export type FreightProfile = z.infer<typeof freightProfileSchema>;

export const sourcingServiceKeySchema = z.enum([
  'factory_search',
  'negotiation_samples',
  'qc_inspection',
  'container_loading',
  'oem_branding'
]);
export type SourcingServiceKey = z.infer<typeof sourcingServiceKeySchema>;

export const sourcingServiceSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    key: sourcingServiceKeySchema,
    nameFr: z.string().trim().min(2).max(120),
    nameEn: z.string().trim().min(2).max(120),
    pricingLabelFr: z.string().trim().min(2).max(80),
    pricingLabelEn: z.string().trim().min(2).max(80),
    turnaroundFr: z.string().trim().max(60).optional(),
    turnaroundEn: z.string().trim().max(60).optional()
  })
  .strict();
export type SourcingService = z.infer<typeof sourcingServiceSchema>;

export const sourcingProfileSchema = z
  .object({
    sectors: z.array(z.string().trim().min(1).max(60)).min(1).max(15),
    citiesCovered: z.array(z.string().trim().min(2).max(60)).min(1).max(10),
    minOrderUsd: z.number().int().min(100).max(1_000_000).default(2000),
    commissionPercentMin: z.number().min(0).max(25).default(3),
    commissionPercentMax: z.number().min(0).max(30).default(5),
    qcInspectionFeeCny: z.number().int().min(100).max(50_000).default(800),
    containerLoadingFeeCny: z.number().int().min(100).max(50_000).optional(),
    factoryAuditAvailable: z.boolean().default(true),
    sampleConsolidationAvailable: z.boolean().default(true),
    services: z.array(sourcingServiceSchema).max(12).default([])
  })
  .strict();
export type SourcingProfile = z.infer<typeof sourcingProfileSchema>;

export const interpreterMissionKeySchema = z.enum([
  'canton_fair',
  'market_tour',
  'factory_visit',
  'technical_negotiation'
]);
export type InterpreterMissionKey = z.infer<typeof interpreterMissionKeySchema>;

export const interpreterMissionSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    key: interpreterMissionKeySchema,
    nameFr: z.string().trim().min(2).max(120),
    nameEn: z.string().trim().min(2).max(120),
    rateCny: z.number().int().min(100).max(20_000),
    hoursIncluded: z.number().int().min(4).max(12).default(8)
  })
  .strict();
export type InterpreterMission = z.infer<typeof interpreterMissionSchema>;

export const interpreterProfileSchema = z
  .object({
    languagePairs: z.array(z.string().trim().min(3).max(32)).min(1).max(10),
    dailyRateCny: z.number().int().min(100).max(20_000),
    outOfCitySupplementCny: z.number().int().min(0).max(5_000).default(200),
    baseCity: z.string().trim().min(2).max(60),
    citiesCovered: z.array(z.string().trim().min(2).max(60)).min(1).max(10),
    specialties: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
    yearsExperience: z.number().int().min(0).max(50).default(4),
    standardHoursPerDay: z.number().int().min(4).max(12).default(8),
    cantonFairExperienced: z.boolean().default(true),
    missions: z.array(interpreterMissionSchema).max(10).default([])
  })
  .strict();
export type InterpreterProfile = z.infer<typeof interpreterProfileSchema>;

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
    .optional(),
  freightSummary: z
    .object({
      modes: z.array(freightModeSchema).default([]),
      currency: freightCurrencySchema.optional(),
      ddpAvailable: z.boolean(),
      startingSeaUsdPerCbm: z.number().positive().optional(),
      startingAirUsdPerKg: z.number().positive().optional(),
      startingRateLabel: z.string().max(48).optional(),
      corridorCountries: z.array(z.string()).default([])
    })
    .nullable()
    .optional(),
  sourcingSummary: z
    .object({
      sectors: z.array(z.string()).default([]),
      minOrderUsd: z.number().int().positive(),
      commissionPercentMin: z.number().nonnegative(),
      qcInspectionFeeCny: z.number().int().positive(),
      factoryAuditAvailable: z.boolean()
    })
    .nullable()
    .optional(),
  interpreterSummary: z
    .object({
      languagePairs: z.array(z.string()).default([]),
      dailyRateCny: z.number().int().positive(),
      specialties: z.array(z.string()).default([]),
      cantonFairExperienced: z.boolean()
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

const isoDateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const directHotelBookingSchema = z
  .object({
    bookingType: z.literal('hotel'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    unitId: z.string().trim().min(1).max(80),
    unitName: z.string().trim().min(2).max(160),
    roomCount: z.number().int().min(1).max(10),
    checkIn: isoDateString,
    checkOut: isoDateString,
    guests: z.number().int().min(1).max(20).optional().default(1)
  })
  .strict();

export const directRestaurantBookingSchema = z
  .object({
    bookingType: z.literal('restaurant'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    reservationDate: isoDateString,
    reservationTime: z.string().regex(/^\d{2}:\d{2}$/).default('19:00'),
    partySize: z.number().int().min(1).max(30).optional().default(2)
  })
  .strict();

export const directFreightBookingSchema = z
  .object({
    bookingType: z.literal('freight'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    destinationCountry: z.string().trim().min(2).max(80),
    shippingMode: freightModeSchema.default('sea_lcl'),
    volumeOrWeight: z.string().trim().min(1).max(60),
    goodsType: z.string().trim().min(2).max(120),
    estimatedCostUsd: z.number().nonnegative().max(1_000_000).optional()
  })
  .strict();

export const directSourcingBookingSchema = z
  .object({
    bookingType: z.literal('sourcing'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    productCategory: z.string().trim().min(2).max(100),
    serviceType: sourcingServiceKeySchema.default('factory_search'),
    estimatedBudgetUsd: z.number().nonnegative().max(10_000_000).optional(),
    notes: z.string().trim().max(300).optional()
  })
  .strict();

export const directInterpreterBookingSchema = z
  .object({
    bookingType: z.literal('interpreter'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    missionType: interpreterMissionKeySchema.default('market_tour'),
    targetCity: z.string().trim().min(2).max(80),
    startDate: isoDateString,
    days: z.number().int().min(1).max(14).default(1),
    languagePair: z.string().trim().min(3).max(40),
    estimatedCostCny: z.number().nonnegative().max(500_000).optional()
  })
  .strict();

export const directOfficeBookingSchema = z
  .object({
    bookingType: z.literal('office'),
    listingSlug: z.string().trim().min(2).max(140),
    guestName: z.string().trim().min(2).max(100),
    phoneOrWhatsapp: z.string().trim().min(6).max(32),
    visitType: z
      .enum(['private_office', 'meeting_room', 'coworking_desk', 'advisory_consultation'])
      .default('private_office'),
    visitDate: isoDateString,
    teamSize: z.number().int().min(1).max(50).default(2),
    notes: z.string().trim().max(300).optional()
  })
  .strict();

export const directBookingRequestSchema = z
  .discriminatedUnion('bookingType', [
    directHotelBookingSchema,
    directRestaurantBookingSchema,
    directFreightBookingSchema,
    directSourcingBookingSchema,
    directInterpreterBookingSchema,
    directOfficeBookingSchema
  ])
  .refine(
    (d) => (d.bookingType === 'hotel' ? d.checkOut > d.checkIn : true),
    {
      message: 'Check-out date must be after check-in date.',
      path: ['checkOut']
    }
  );
export type DirectBookingRequestInput = z.infer<typeof directBookingRequestSchema>;
