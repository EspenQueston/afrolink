export const DICTIONARY_VERSION = '2026.11.2' as const;

export const PUBLIC_LOCALES = ['fr', 'en'] as const;
export const ALL_SUPPORTED_LOCALES = ['fr', 'en', 'pt', 'zh-CN'] as const;

export type PublicLocale = (typeof PUBLIC_LOCALES)[number];
export type SupportedLocale = (typeof ALL_SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: PublicLocale = 'fr';

export const frMessages = {
  common: {
    appName: 'AfroLink',
    corridorTagline: 'Découverte vérifiée & mise en relation qualifiée — Guangzhou & Foshan',
    sponsoredLabel: 'Sponsorisé',
    verifiedInteraction: 'Interaction vérifiée',
    showToDriver: 'Adresse en chinois (à montrer au chauffeur)',
    offlineModeBanner: 'Mode hors connexion : affichage des fiches enregistrées sur cet appareil.',
    reportListing: 'Signaler ou suggérer une correction',
    lastCheckedPrefix: 'Dernier contrôle :',
    openNow: 'Ouvert maintenant',
    closedNow: 'Fermé actuellement',
    emptySearchTitle: 'Aucun lieu ne correspond exactement à votre recherche',
    emptySearchHint: 'Essayez une reformulation ou élargissez vos filtres sur Guangzhou et Foshan.'
  },
  nav: {
    explore: 'Explorer',
    search: 'Rechercher',
    guides: 'Guides pratiques',
    saved: 'Favoris & Parcours',
    requests: 'Demandes de devis',
    partnerPortal: 'Espace Partenaire',
    account: 'Mon compte',
    signIn: 'Connexion'
  },
  trust: {
    unclaimed: 'Fiche publique non revendiquée',
    claimed: 'Représentant déclaré',
    identity_checked: 'Identité & entité légale contrôlées',
    location_checked: 'Présence sur site contrôlée',
    performance_observed: 'Réactivité commerciale observée',
    expired: 'Contrôle expiré — renouvellement requis',
    suspended: 'Fiche temporairement suspendue'
  },
  categories: {
    markets: 'Marchés & centres spécialisés',
    hotels: 'Hôtels & hébergements pro',
    offices: 'Bureaux, coworkings & salles',
    restaurants: 'Restaurants, cafés & lieux communautaires',
    freight: 'Transitaires & logistique',
    sourcing: 'Agents d’achat & sourcing',
    interpreters: 'Interprètes & accompagnateurs',
    business_services: 'Services aux entreprises'
  },
  requests: {
    ctaTitle: 'Soumettre une demande qualifiée',
    maxRecipientsNotice:
      'Votre demande sera transmise avec votre accord explicite à un maximum de 2 partenaires qualifiés.',
    consentCheckbox:
      'J’autorise AfroLink à transmettre mes coordonnées vérifiées à au plus 2 partenaires sélectionnés pour répondre à ce besoin précis.',
    status_draft: 'Brouillon',
    status_contact_verified: 'Coordonnées vérifiées',
    status_consented: 'Consentement enregistré',
    status_qualified: 'Demande qualifiée',
    status_matched: 'Partenaires sollicités',
    status_accepted: 'Prise en charge confirmée',
    status_contacted: 'Contact établi',
    status_quoted: 'Devis envoyé',
    status_won: 'Affaire conclue',
    status_lost: 'Non retenu',
    status_expired: 'Expirée',
    status_cancelled: 'Annulée',
    status_invalid: 'Invalidée'
  },
  legal: {
    mentionsTitle: 'Mentions légales',
    privacyTitle: 'Politique de confidentialité & conformité PIPL',
    termsTitle: 'Conditions générales d’utilisation',
    consentTitle: 'Gestion de vos consentements'
  }
} as const;

export type TranslationDictionary = {
  [Section in keyof typeof frMessages]: {
    [Key in keyof (typeof frMessages)[Section]]: string;
  };
};

export const enMessages: TranslationDictionary = {
  common: {
    appName: 'AfroLink',
    corridorTagline: 'Trusted local discovery & qualified B2B matching — Guangzhou & Foshan',
    sponsoredLabel: 'Sponsored',
    verifiedInteraction: 'Verified interaction',
    showToDriver: 'Chinese address (show to taxi driver)',
    offlineModeBanner: 'Offline mode: showing saved places cached on this device.',
    reportListing: 'Report or suggest an edit',
    lastCheckedPrefix: 'Last verified:',
    openNow: 'Open now',
    closedNow: 'Currently closed',
    emptySearchTitle: 'No places match your exact query',
    emptySearchHint: 'Try a broader keyword or relax your filters across Guangzhou and Foshan.'
  },
  nav: {
    explore: 'Explore',
    search: 'Search',
    guides: 'Practical Guides',
    saved: 'Saved & Sourcing Trips',
    requests: 'Quote Requests',
    partnerPortal: 'Partner Hub',
    account: 'My Account',
    signIn: 'Sign in'
  },
  trust: {
    unclaimed: 'Unclaimed public listing',
    claimed: 'Claimed representative',
    identity_checked: 'Legal identity verified',
    location_checked: 'On-site location verified',
    performance_observed: 'Observed response track record',
    expired: 'Verification expired — renewal pending',
    suspended: 'Temporarily suspended'
  },
  categories: {
    markets: 'Wholesale markets & trade plazas',
    hotels: 'Business hotels & stays',
    offices: 'Offices, coworking & meeting rooms',
    restaurants: 'Restaurants, cafés & community hubs',
    freight: 'Freight forwarders & logistics',
    sourcing: 'Sourcing & purchasing agents',
    interpreters: 'Interpreters & trade guides',
    business_services: 'Corporate & business support'
  },
  requests: {
    ctaTitle: 'Submit a qualified request',
    maxRecipientsNotice:
      'With your explicit consent, your request is shared with at most 2 vetted partners.',
    consentCheckbox:
      'I authorize AfroLink to share my verified contact details with up to 2 matched partners strictly for this request.',
    status_draft: 'Draft',
    status_contact_verified: 'Contact verified',
    status_consented: 'Consent recorded',
    status_qualified: 'Qualified',
    status_matched: 'Matched with partners',
    status_accepted: 'Accepted by partner',
    status_contacted: 'Contact initiated',
    status_quoted: 'Quote sent',
    status_won: 'Won',
    status_lost: 'Closed / Not selected',
    status_expired: 'Expired',
    status_cancelled: 'Cancelled',
    status_invalid: 'Invalidated'
  },
  legal: {
    mentionsTitle: 'Legal Notice',
    privacyTitle: 'Privacy Policy & PIPL Compliance',
    termsTitle: 'Terms of Use',
    consentTitle: 'Consent Preferences'
  }
};

const dictionaries: Partial<Record<SupportedLocale, TranslationDictionary>> = {
  fr: frMessages,
  en: enMessages
};

export function resolvePublicLocale(candidate: string | null | undefined): PublicLocale {
  if (candidate === 'en') return 'en';
  return 'fr';
}

export function getDictionary(locale: SupportedLocale): TranslationDictionary {
  return dictionaries[locale] ?? dictionaries.en ?? frMessages;
}

export function pickLocalizedContent<T extends { locale: SupportedLocale }>(
  items: readonly T[],
  requestedLocale: SupportedLocale
): { item: T | undefined; isFallback: boolean } {
  const exact = items.find((entry) => entry.locale === requestedLocale);
  if (exact) return { item: exact, isFallback: false };

  const fallbackOrder: SupportedLocale[] = ['en', 'fr'];
  for (const fallback of fallbackOrder) {
    const match = items.find((entry) => entry.locale === fallback);
    if (match) return { item: match, isFallback: true };
  }
  return { item: items[0], isFallback: true };
}

export function formatLocalizedDate(isoDate: string | Date, locale: SupportedLocale): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  }).format(date);
}
export * from './marketing';
export * from './auth';
