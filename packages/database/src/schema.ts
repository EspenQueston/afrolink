import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid
} from 'drizzle-orm/pg-core';

export const appLocaleEnum = pgEnum('app_locale', ['fr', 'en', 'pt', 'zh-CN']);
export const contactChannelEnum = pgEnum('contact_channel', [
  'whatsapp',
  'wechat',
  'phone',
  'email'
]);
export const trustLevelEnum = pgEnum('trust_level', [
  'unclaimed',
  'claimed',
  'identity_checked',
  'location_checked',
  'performance_observed',
  'suspended',
  'expired'
]);
export const listingStatusEnum = pgEnum('listing_status', [
  'draft',
  'in_review',
  'published',
  'suspended',
  'archived'
]);
export const requestTypeEnum = pgEnum('request_type', [
  'sourcing',
  'freight',
  'interpretation',
  'office',
  'accommodation',
  'business_support'
]);
export const requestStatusEnum = pgEnum('request_status', [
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
export const staffRoleKeyEnum = pgEnum('staff_role_key', [
  'verifier',
  'moderator',
  'sales',
  'editor',
  'admin'
]);

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  displayName: text('display_name').notNull().default(''),
  preferredLocale: appLocaleEnum('preferred_locale').notNull().default('fr'),
  countryCode: text('country_code'),
  preferredChannel: contactChannelEnum('preferred_channel').notNull().default('whatsapp'),
  notificationPreferences: jsonb('notification_preferences').notNull(),
  isBlocked: boolean('is_blocked').notNull().default(false),
  deletionRequestedAt: timestamp('deletion_requested_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  legalName: text('legal_name').notNull(),
  displayName: text('display_name').notNull(),
  orgType: text('org_type').notNull(),
  registrationNoEncrypted: text('registration_no_encrypted'),
  trustStatus: trustLevelEnum('trust_status').notNull().default('claimed'),
  lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
  verificationExpiresAt: timestamp('verification_expires_at', { withTimezone: true }),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const listings = pgTable('listings', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id),
  primaryCategoryId: uuid('primary_category_id').notNull(),
  slug: text('slug').notNull().unique(),
  officialName: text('official_name').notNull(),
  commonName: text('common_name'),
  status: listingStatusEnum('status').notNull().default('draft'),
  trustStatus: trustLevelEnum('trust_status').notNull().default('unclaimed'),
  cityCode: text('city_code').notNull(),
  districtId: uuid('district_id').notNull(),
  addressZh: text('address_zh').notNull(),
  nearestMetroOrLandmark: text('nearest_metro_or_landmark'),
  gcj02Lat: numeric('gcj02_lat', { precision: 9, scale: 6 }),
  gcj02Lng: numeric('gcj02_lng', { precision: 9, scale: 6 }),
  spokenLanguages: appLocaleEnum('spoken_languages').array().notNull(),
  priceBand: smallint('price_band'),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
  verificationExpiresAt: timestamp('verification_expires_at', { withTimezone: true }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const listingTranslations = pgTable(
  'listing_translations',
  {
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    locale: appLocaleEnum('locale').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    description: text('description').notNull(),
    addressTranslated: text('address_translated').notNull(),
    servicesTags: text('services_tags').array().notNull()
  },
  (table) => [primaryKey({ columns: [table.listingId, table.locale] })]
);

export const serviceRequests = pgTable('service_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  referenceCode: text('reference_code').notNull().unique(),
  requesterId: uuid('requester_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  requestType: requestTypeEnum('request_type').notNull(),
  cityCode: text('city_code').notNull(),
  targetDateStart: date('target_date_start').notNull(),
  targetDateEnd: date('target_date_end'),
  budgetMinUsd: numeric('budget_min_usd', { precision: 12, scale: 2 }),
  budgetMaxUsd: numeric('budget_max_usd', { precision: 12, scale: 2 }),
  preferredLanguage: appLocaleEnum('preferred_language').notNull().default('fr'),
  preferredChannel: contactChannelEnum('preferred_channel').notNull().default('whatsapp'),
  urgencyDays: smallint('urgency_days').notNull().default(7),
  summaryNeed: text('summary_need').notNull(),
  businessPayload: jsonb('business_payload').notNull(),
  contactVerifiedAt: timestamp('contact_verified_at', { withTimezone: true }),
  status: requestStatusEnum('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const creditWallets = pgTable('credit_wallets', {
  organizationId: uuid('organization_id')
    .primaryKey()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  balance: integer('balance').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const creditLedger = pgTable('credit_ledger', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id),
  delta: integer('delta').notNull(),
  entryReason: text('entry_reason').notNull(),
  requestAssignmentId: uuid('request_assignment_id'),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  externalRef: text('external_ref'),
  createdBy: uuid('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: uuid('actor_id'),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  requestId: text('request_id').notNull(),
  ipTruncated: text('ip_truncated'),
  beforeRedacted: jsonb('before_redacted'),
  afterRedacted: jsonb('after_redacted'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
