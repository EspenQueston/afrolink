import { z } from 'zod';

export const appLocaleSchema = z.enum(['fr', 'en', 'pt', 'zh-CN']);
export type AppLocale = z.infer<typeof appLocaleSchema>;

export const pilotCityCodeSchema = z.enum([
  'guangzhou',
  'foshan',
  'shenzhen',
  'dongguan',
  'zhongshan',
  'zhaoqing'
]);
export type PilotCityCode = z.infer<typeof pilotCityCodeSchema>;
export const guangdongCityCodeSchema = pilotCityCodeSchema;
export type GuangdongCityCode = PilotCityCode;

export const contactChannelSchema = z.enum(['whatsapp', 'wechat', 'phone', 'email']);
export type ContactChannel = z.infer<typeof contactChannelSchema>;

export const trustLevelSchema = z.enum([
  'unclaimed',
  'claimed',
  'identity_checked',
  'location_checked',
  'performance_observed',
  'suspended',
  'expired'
]);
export type TrustLevel = z.infer<typeof trustLevelSchema>;

export const listingStatusSchema = z.enum([
  'draft',
  'in_review',
  'published',
  'suspended',
  'archived'
]);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

export const translationStatusSchema = z.enum([
  'draft',
  'in_review',
  'published',
  'outdated'
]);
export type TranslationStatus = z.infer<typeof translationStatusSchema>;

export const staffRoleKeySchema = z.enum([
  'verifier',
  'moderator',
  'sales',
  'editor',
  'admin'
]);
export type StaffRoleKey = z.infer<typeof staffRoleKeySchema>;

export const partnerTierSchema = z.enum(['starter', 'verified', 'growth', 'business']);
export type PartnerTier = z.infer<typeof partnerTierSchema>;

export const cursorPaginationSchema = z.object({
  cursor: z.string().max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const consentTypeSchema = z.enum([
  'terms',
  'privacy_pipl',
  'cross_border_transfer',
  'marketing',
  'search_history_sync'
]);

export const recordUserConsentSchema = z.object({
  consentType: consentTypeSchema,
  policyVersion: z.string().min(3).max(32),
  granted: z.boolean()
});
