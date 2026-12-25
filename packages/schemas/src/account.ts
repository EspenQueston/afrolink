import { z } from 'zod';
import { appLocaleSchema, contactChannelSchema, staffRoleKeySchema } from './common';

export const orgMemberRoleSchema = z.enum(['owner', 'manager', 'staff', 'responder']);
export type OrgMemberRole = z.infer<typeof orgMemberRoleSchema>;

export const sessionSignInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128).optional(),
  userId: z.string().uuid().optional(),
  displayName: z.string().trim().min(1).max(120).optional(),
  isBlocked: z.boolean().optional(),
  staffRoles: z.array(staffRoleKeySchema).optional(),
  orgMemberships: z
    .array(
      z.object({
        organizationId: z.string().uuid(),
        role: orgMemberRoleSchema
      })
    )
    .optional()
});
export type SessionSignInInput = z.infer<typeof sessionSignInSchema>;

const avatarUrlSchema = z
  .string()
  .trim()
  .max(350_000, 'Avatar image must be smaller than 250 KB')
  .refine(
    (val) =>
      /^https:\/\/[^\s]+$/i.test(val) ||
      (/^\/uploads\/[a-zA-Z0-9._/-]+$/i.test(val) && !val.includes('..')) ||
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(val),
    { message: 'Avatar must be a valid HTTPS URL, uploaded image path, or JPEG/PNG/WebP data URI.' }
  );

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    preferredLocale: appLocaleSchema.optional(),
    countryCode: z
      .string()
      .trim()
      .length(2)
      .transform((s) => s.toUpperCase())
      .nullable()
      .optional(),
    avatarUrl: avatarUrlSchema.nullable().optional(),
    preferredChannel: contactChannelSchema.optional(),
    notificationPreferences: z.record(z.string(), z.unknown()).optional()
  })
  .strict();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const deleteAccountSchema = z.object({
  confirm: z.literal(true).optional(),
  reason: z.string().trim().max(300).optional()
});

export const upsertFavoriteSchema = z.object({
  listingId: z.string().uuid(),
  collectionName: z.string().trim().min(1).max(80).default('default')
});
export type UpsertFavoriteInput = z.infer<typeof upsertFavoriteSchema>;

export const deleteFavoriteSchema = z.object({
  listingId: z.string().uuid()
});

export const updateTripSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  isPublicReadonly: z.boolean().optional(),
  regenerateShareToken: z.boolean().optional()
});
export type UpdateTripInput = z.infer<typeof updateTripSchema>;

export const addTripItemSchema = z.object({
  listingId: z.string().uuid(),
  sortOrder: z.number().int().min(0).optional(),
  privateNote: z.string().max(500).optional()
});
export type AddTripItemInput = z.infer<typeof addTripItemSchema>;

export const reorderTripItemsSchema = z.object({
  itemIds: z.array(z.string().uuid()).min(1).max(50)
});
export type ReorderTripItemsInput = z.infer<typeof reorderTripItemsSchema>;
