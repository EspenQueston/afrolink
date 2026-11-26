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

const DEFAULT_CREDIT_COST_BY_TYPE: Record<RequestType, number> = {
  sourcing: 15,
  freight: 12,
  business_support: 15,
  office: 10,
  interpretation: 6,
  accommodation: 5
};

export function getLeadCreditCost(requestType: RequestType): number {
  return DEFAULT_CREDIT_COST_BY_TYPE[requestType];
}
