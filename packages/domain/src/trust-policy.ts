import type { PartnerTier, TrustLevel } from '@afrolink/schemas';

const EXPIRABLE_TRUST_LEVELS = new Set<TrustLevel>([
  'identity_checked',
  'location_checked',
  'performance_observed'
]);

/**
 * Calcule le niveau de confiance effectif publié.
 * Règle absolue (Section 5.7 & 5.10) :
 * - Un contrôle dont la date d'expiration est dépassée bascule automatiquement en `expired`.
 * - Une offre commerciale (`partnerTier` ou `isSponsored`) ne modifie JAMAIS le niveau de confiance.
 */
export function evaluateEffectiveTrustLevel(params: {
  storedTrustLevel: TrustLevel;
  verificationExpiresAt: Date | string | null;
  isOrganizationSuspended?: boolean;
  partnerTier?: PartnerTier;
  isSponsored?: boolean;
  now?: Date;
}): TrustLevel {
  const { storedTrustLevel, verificationExpiresAt, isOrganizationSuspended = false } = params;
  const now = params.now ?? new Date();

  if (isOrganizationSuspended || storedTrustLevel === 'suspended') {
    return 'suspended';
  }

  if (EXPIRABLE_TRUST_LEVELS.has(storedTrustLevel) && verificationExpiresAt) {
    const expiry =
      typeof verificationExpiresAt === 'string'
        ? new Date(verificationExpiresAt)
        : verificationExpiresAt;
    if (expiry.getTime() <= now.getTime()) {
      return 'expired';
    }
  }

  return storedTrustLevel;
}

/**
 * Indique si une fiche est éligible à recevoir des demandes qualifiées distribuées.
 */
export function isEligibleForLeadMatching(effectiveTrust: TrustLevel): boolean {
  return (
    effectiveTrust === 'identity_checked' ||
    effectiveTrust === 'location_checked' ||
    effectiveTrust === 'performance_observed'
  );
}
