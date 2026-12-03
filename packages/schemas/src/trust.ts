import { z } from 'zod';
import { trustLevelSchema } from './common';

export const createPartnerClaimSchema = z.object({
  listingId: z.string().uuid(),
  legalName: z.string().trim().min(2).max(200),
  displayName: z.string().trim().min(2).max(160),
  representativeRole: z.string().trim().min(2).max(100),
  businessRegistrationNumber: z.string().trim().min(6).max(64),
  corporateContactEmail: z.string().email().optional(),
  corporatePhoneE164: z.string().regex(/^\+[1-9]\d{6,14}$/)
});

export const recordVerificationDecisionSchema = z.object({
  caseId: z.string().uuid(),
  grantedTrustLevel: trustLevelSchema,
  verificationMethod: z.enum([
    'business_license_registry_check',
    'on_site_visit',
    'video_walkthrough',
    'corporate_rep_id_match',
    'sla_performance_audit'
  ]),
  decisionOutcome: z.enum(['approved', 'more_info_required', 'rejected', 'suspended']),
  internalNotes: z.string().trim().min(10).max(2000),
  expiresAt: z.string().datetime(),
  consultedDocumentIds: z.array(z.string().uuid()).min(1)
});

export const createVerifiedReviewSchema = z.object({
  listingId: z.string().uuid(),
  traceableInteractionType: z.enum(['accepted_request_assignment', 'logged_contact_event', 'partner_qr_scan']),
  traceableInteractionId: z.string().uuid(),
  overallRating: z.number().int().min(1).max(5).optional(),
  criteriaRatings: z.object({
    responsiveness: z.number().int().min(1).max(5),
    transparency: z.number().int().min(1).max(5),
    accuracy: z.number().int().min(1).max(5)
  }),
  comment: z.string().trim().min(20).max(1500)
});

export const createReportSchema = z.object({
  entityType: z.enum(['listing', 'review', 'guide', 'partner']),
  entityId: z.string().uuid(),
  category: z.enum([
    'closed_or_moved',
    'wrong_contact_or_hours',
    'scam_or_hidden_fees',
    'impersonation',
    'inappropriate_content'
  ]),
  description: z.string().trim().min(10).max(1200)
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const kybDocumentTypeSchema = z.enum([
  'business_license',
  'lease_or_premise_proof',
  'corporate_authorization',
  'other'
]);
export type KybDocumentType = z.infer<typeof kybDocumentTypeSchema>;
