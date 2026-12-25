import {
  MAX_ALLOWED_RECIPIENTS,
  type RequestStatus,
  type RequestType
} from '@afrolink/schemas';

const ALLOWED_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  draft: ['contact_verified', 'cancelled'],
  contact_verified: ['consented', 'cancelled'],
  consented: ['qualified', 'invalid', 'cancelled'],
  qualified: ['matched', 'invalid', 'cancelled'],
  matched: ['accepted', 'expired', 'cancelled'],
  accepted: ['contacted', 'invalid', 'cancelled'],
  contacted: ['quoted', 'won', 'lost', 'invalid'],
  quoted: ['won', 'lost'],
  won: [],
  lost: [],
  expired: ['matched', 'cancelled'],
  cancelled: [],
  invalid: []
};

export function canTransitionRequestStatus(from: RequestStatus, to: RequestStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export interface LeadDistributionPreconditions {
  status: RequestStatus;
  contactVerifiedAt: Date | string | null;
  consentGrantedAt: Date | string | null;
  maxConsentedRecipients: number;
  proposedPartnerIds: readonly string[];
}

/**
 * Vérifie toutes les obligations métier avant distribution d'un prospect :
 * 1. Contact vérifié
 * 2. Consentement explicite enregistré
 * 3. Pas de transmission massive (<= maxConsentedRecipients et <= 2)
 */
export function assertLeadReadyForDistribution(input: LeadDistributionPreconditions): void {
  if (!input.contactVerifiedAt) {
    throw new Error('Cannot distribute request: requester contact is not verified.');
  }
  if (!input.consentGrantedAt) {
    throw new Error('Cannot distribute request: explicit sharing consent is missing.');
  }
  if (input.status !== 'qualified' && input.status !== 'expired') {
    throw new Error(`Cannot distribute request from status "${input.status}".`);
  }
  const uniquePartners = new Set(input.proposedPartnerIds);
  if (uniquePartners.size === 0) {
    throw new Error('At least 1 vetted partner must be selected.');
  }
  const effectiveCap = Math.min(input.maxConsentedRecipients, MAX_ALLOWED_RECIPIENTS);
  if (uniquePartners.size > effectiveCap) {
    throw new Error(
      `Recipient count (${uniquePartners.size}) exceeds consented limit (${effectiveCap}).`
    );
  }
}

/** Unified B2B rule: 1 accepted request = 1 credit debited. */
const DEFAULT_CREDIT_COST_BY_TYPE: Record<RequestType, number> = {
  sourcing: 1,
  freight: 1,
  business_support: 1,
  office: 1,
  interpretation: 1,
  accommodation: 1
};

export function getLeadCreditCost(requestType: RequestType): number {
  return DEFAULT_CREDIT_COST_BY_TYPE[requestType];
}

const VALID_REFUND_REASONS = new Set([
  'unreachable_verified_contact',
  'duplicate_request',
  'spam_or_fraudulent_lead',
  'out_of_declared_scope'
]);

/**
 * Politique objective d'invalidation et de restitution de crédits.
 */
export function assertRefundEligibility(params: {
  assignmentStatus: string;
  reason: string;
  creditCost: number;
}): void {
  if (!VALID_REFUND_REASONS.has(params.reason)) {
    throw new Error(`Invalid refund reason "${params.reason}".`);
  }
  if (params.assignmentStatus === 'refunded') {
    throw new Error('Assignment has already been refunded.');
  }
  if (!['accepted', 'contacted', 'quoted', 'lost'].includes(params.assignmentStatus)) {
    throw new Error(
      `Assignment in status "${params.assignmentStatus}" is not eligible for credit refund.`
    );
  }
  if (params.creditCost <= 0) {
    throw new Error('No debited credits to refund on this assignment.');
  }
}

/**
 * Un avis n'est éligible que s'il est adossé à une interaction traçable valide appartenant à l'auteur.
 */
export function assertReviewEligibility(params: {
  interactionExists: boolean;
  interactionBelongsToAuthor: boolean;
  interactionMatchesListing: boolean;
  interactionStatusValid: boolean;
}): void {
  if (!params.interactionExists) {
    throw new Error('Review rejected: traceable interaction not found.');
  }
  if (!params.interactionBelongsToAuthor) {
    throw new Error('Review rejected: traceable interaction does not belong to authenticated user.');
  }
  if (!params.interactionMatchesListing) {
    throw new Error('Review rejected: traceable interaction is not linked to this listing.');
  }
  if (!params.interactionStatusValid) {
    throw new Error('Review rejected: interaction has not reached an eligible state.');
  }
}
