import type { PublicLocale } from '@afrolink/i18n';
import type { IconName } from '@afrolink/ui-web';

export type LegalDocKey = 'mentions' | 'terms' | 'privacy';

export interface LegalSection {
  id: string;
  icon: IconName;
  title: string;
  intro?: string;
  bullets?: string[];
  twoCols?: {
    leftTitle: string;
    leftTone: 'emerald' | 'gold' | 'ink';
    leftItems: string[];
    rightTitle: string;
    rightTone: 'emerald' | 'gold' | 'ink';
    rightItems: string[];
  };
  callout?: {
    title: string;
    body: string;
  };
}

export interface LegalDocumentData {
  key: LegalDocKey;
  badge: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  sections: LegalSection[];
}

export const LEGAL_TABS: Record<
  'fr' | 'en',
  Array<{ key: LegalDocKey; label: string; href: string }>
> = {
  fr: [
    { key: 'mentions', label: 'Mentions légales', href: '/legal/mentions' },
    { key: 'terms', label: 'Conditions (CGU)', href: '/legal/terms' },
    { key: 'privacy', label: 'Confidentialité', href: '/legal/privacy' }
  ],
  en: [
    { key: 'mentions', label: 'Legal Notice', href: '/legal/mentions' },
    { key: 'terms', label: 'Terms of Use', href: '/legal/terms' },
    { key: 'privacy', label: 'Privacy Policy', href: '/legal/privacy' }
  ]
};

const DOCS_FR: Record<LegalDocKey, LegalDocumentData> = {
  mentions: {
    key: 'mentions',
    badge: 'AFROLINK · CADRE LÉGAL',
    title: 'Mentions légales',
    subtitle:
      'Qui édite AfroLink, quel est notre rôle exact dans la province du Guangdong, et quelles sont les limites claires de notre intervention.',
    updatedAt: 'Dernière mise à jour : Décembre 2026',
    sections: [
      {
        id: 'editeur',
        icon: 'offices',
        title: '1. Éditeur de la plateforme',
        intro:
          'AfroLink est une plateforme numérique de découverte B2B et de mise en relation dédiée aux entrepreneurs africains, voyageurs d’affaires, résidents et prestataires opérant dans les 6 pôles de la province du Guangdong (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing).',
        bullets: [
          'Nom du service : AfroLink (Web, PWA, iOS, Android & Portail Partenaire).',
          'Éditeur : AfroLink Operations — Équipe produit & modération Guangdong.',
          'Contact officiel & demandes légales : contact@afrolink.app.',
          'Support modération & signalement : accessible depuis chaque fiche via le bouton « Signaler ».'
        ]
      },
      {
        id: 'role',
        icon: 'check',
        title: '2. Ce que fait AfroLink — et ce que nous ne faisons pas',
        twoCols: {
          leftTitle: 'Ce que fait AfroLink',
          leftTone: 'emerald',
          leftItems: [
            'Référencer marchés de gros, transitaires, hôtels, restaurants, bureaux, agents sourcing et interprètes.',
            'Afficher des repères de confiance transparents (badge vérifié KYB, date de contrôle, avis vérifiés).',
            'Faciliter la prise de contact structurée (demandes de devis, réservations directes, WhatsApp/WeChat).',
            'Modérer les fiches, traiter les signalements et maintenir des informations à jour.'
          ],
          rightTitle: 'Ce que AfroLink ne fait pas',
          rightTone: 'gold',
          rightItems: [
            'Aucun service de change de devises, transfert d’argent ou assistance bancaire.',
            'Aucun séquestre (escrow), portefeuille d’achat ni assurance de transaction.',
            'Aucune prestation juridique directe ou enregistrement d’entreprise en son nom propre.',
            'Aucune exécution physique de fret ni garantie sur le résultat commercial d’un prestataire.'
          ]
        },
        callout: {
          title: 'Principe de transparence',
          body: 'La vérification KYB confirme les éléments contrôlés à une date donnée (identité, licence, présence sur site). Elle ne constitue jamais une garantie financière ni une promesse de résultat sur une transaction conclue hors d’AfroLink.'
        }
      },
      {
        id: 'sponsoring',
        icon: 'check',
        title: '3. Vérification KYB vs Promotion sponsorisée',
        intro:
          'Nous séparons strictement la confiance éditoriale de la visibilité commerciale.',
        bullets: [
          'Un abonnement payant ou une campagne sponsorisée n’octroie jamais automatiquement un badge Vérifié.',
          'Tout emplacement financé par un partenaire porte visiblement la mention « Sponsorisé ».',
          'Tout retrait ou expiration d’un dossier KYB rétrograde immédiatement le niveau de confiance affiché.'
        ]
      },
      {
        id: 'hebergement',
        icon: 'book',
        title: '4. Hébergement, sécurité & propriété intellectuelle',
        bullets: [
          'Infrastructure cloud sécurisée (chiffrement HTTPS/TLS, contrôle d’accès par ligne RLS, journaux d’audit).',
          'Les marques, interfaces, logos, guides éditoriaux et bases structurées AfroLink restent la propriété exclusive d’AfroLink.',
          'Les partenaires restent responsables des photos, grilles tarifaires et descriptions qu’ils publient sur leurs fiches.'
        ]
      }
    ]
  },

  terms: {
    key: 'terms',
    badge: 'AFROLINK · RÈGLES D’UTILISATION',
    title: 'Conditions générales d’utilisation',
    subtitle:
      'Des règles simples, humaines et équilibrées pour protéger les acheteurs, les voyageurs et les prestataires sérieux sur AfroLink.',
    updatedAt: 'Dernière mise à jour : Décembre 2026',
    sections: [
      {
        id: 'acces',
        icon: 'user',
        title: '1. Accès et création de compte',
        bullets: [
          'La consultation de l’annuaire public, des marchés et des guides est ouverte sans inscription.',
          'Un compte est requis pour synchroniser vos favoris, créer des itinéraires Sourcing Trips, envoyer des devis qualifiés, publier un avis ou gérer un espace partenaire.',
          'Chaque utilisateur s’engage à fournir des informations exactes et à protéger ses identifiants de connexion.'
        ]
      },
      {
        id: 'valeurs',
        icon: 'check',
        title: '2. Ce que la plateforme promeut — et ce qu’elle refuse',
        twoCols: {
          leftTitle: 'Ce que nous promouvons',
          leftTone: 'emerald',
          leftItems: [
            'Le commerce B2B licite, transparent et durable entre l’Afrique et le Guangdong.',
            'Des fiches honnêtes : prix clairs par pays/ville, adresses chinoises exactes et horaires réels.',
            'Des demandes de devis précises et des réponses professionnelles sous des délais raisonnables.',
            'Des avis constructifs fondés sur une interaction réelle et vérifiable.'
          ],
          rightTitle: 'Ce que nous ne promouvons pas',
          rightTone: 'gold',
          rightItems: [
            'La contrefaçon, les marchandises interdites ou toute activité illégale en Chine ou à destination.',
            'Les circuits financiers parallèles, le change non autorisé ou les promesses trompeuses.',
            'L’achat de faux avis, le dénigrement abusif ou la concurrence déloyale.',
            'Le démarchage agressif (spam) envers les acheteurs ou les prestataires.'
          ]
        }
      },
      {
        id: 'usage',
        icon: 'check',
        title: '3. Utilisation normale vs Utilisation non normale',
        twoCols: {
          leftTitle: 'Utilisation normale',
          leftTone: 'emerald',
          leftItems: [
            'Rechercher des marchés, transitaires, hôtels, restaurants ou interprètes pour vos besoins réels.',
            'Comparer les offres, enregistrer vos favoris en listes et préparer vos visites terrain.',
            'Contacter un prestataire via WhatsApp, WeChat ou formulaire structuré en toute courtoisie.',
            'Signaler une fiche erronée, fermée ou suspecte afin d’aider la communauté.'
          ],
          rightTitle: 'Utilisation non normale (interdite)',
          rightTone: 'ink',
          rightItems: [
            'Créer plusieurs faux comptes, usurper l’identité d’une entreprise ou falsifier une licence KYB.',
            'Soumettre une fausse preuve de paiement QR (WeChat Pay / Alipay) pour activer un plan.',
            'Extraire massivement la base de données (scraping), automatiser des requêtes ou tenter de contourner la sécurité.',
            'Harceler, menacer ou diffuser des contenus offensants dans les avis ou messages.'
          ]
        }
      },
      {
        id: 'bannissement',
        icon: 'book',
        title: '4. Modération, suspension et conditions de bannissement',
        intro:
          'Pour protéger la confiance de toute la communauté, AfroLink applique une politique de sanction claire et proportionnée :',
        bullets: [
          'Niveau 1 — Avertissement & masquage : fiche incomplète, tarif trompeur ou propos inappropriés dans un avis.',
          'Niveau 2 — Suspension temporaire : non-respect répété des règles, signalements sérieux en cours d’enquête ou dossier KYB expiré/incohérent.',
          'Niveau 3 — Bannissement définitif immédiat : fraude ou escroquerie avérée, faux document KYB, fausse preuve de paiement, usurpation d’identité, attaque technique ou récidive après suspension.',
          'Recours : tout utilisateur ou partenaire sanctionné peut demander un réexamen motivé par e-mail à contact@afrolink.app sous 15 jours.'
        ]
      },
      {
        id: 'partenaires',
        icon: 'briefcase',
        title: '5. Règles spécifiques aux Partenaires B2B',
        bullets: [
          'Chaque demande de devis qualifiée est transmise au maximum à 2 partenaires vérifiés pertinents.',
          'Les plans payants (Verified, Growth, Business) sont activés après vérification de la preuve de paiement QR WeChat Pay / Alipay dans l’Admin Panel.',
          'Les partenaires bénéficient d’un droit de réponse publique et courtoise sous les avis clients concernant leurs fiches.',
          'Les contrats, paiements de marchandises, transports et réservations restent conclus directement entre l’utilisateur et le prestataire.'
        ]
      }
    ]
  },

  privacy: {
    key: 'privacy',
    badge: 'AFROLINK · PROTECTION DES DONNÉES',
    title: 'Politique de confidentialité',
    subtitle:
      'Quelles données nous collectons, pourquoi nous en avons besoin, comment nous les protégeons et comment vous gardez le contrôle total.',
    updatedAt: 'Dernière mise à jour : Décembre 2026',
    sections: [
      {
        id: 'donnees',
        icon: 'book',
        title: '1. Données que nous collectons',
        bullets: [
          'Compte utilisateur : nom affiché, adresse e-mail, numéro de téléphone/WhatsApp et langue préférée.',
          'Activité sur la plateforme : favoris et listes nommées, itinéraires Sourcing Trips, demandes de devis, réservations et avis publiés.',
          'Partenaires B2B : informations d’entreprise, justificatifs KYB privés (licence commerciale, photo de bureau) et preuves de paiement d’abonnement.',
          'Géolocalisation (optionnelle) : utilisée uniquement avec votre autorisation explicite pour calculer les distances vers les marchés et prestataires.'
        ]
      },
      {
        id: 'engagements',
        icon: 'check',
        title: '2. Ce que nous faisons — et ne faisons jamais — de vos données',
        twoCols: {
          leftTitle: 'Nos engagements',
          leftTone: 'emerald',
          leftItems: [
            'Utiliser vos données uniquement pour faire fonctionner AfroLink et améliorer votre expérience.',
            'Stocker les documents KYB dans un espace privé chiffré, accessible uniquement via lien temporaire audité.',
            'Séparer les notifications essentielles (compte, devis) des alertes promotionnelles (opt-in libre).'
          ],
          rightTitle: 'Ce que nous ne faisons jamais',
          rightTone: 'gold',
          rightItems: [
            'Nous ne vendons jamais vos coordonnées ni votre historique à des courtiers de données.',
            'Nous ne publions jamais vos documents d’identité, licences privées ou notes de voyage privées.',
            'Nous ne partageons pas vos coordonnées hors des prestataires concernés par votre demande.'
          ]
        }
      },
      {
        id: 'conservation',
        icon: 'clock',
        title: '3. Sécurité et durées de conservation',
        bullets: [
          'Chiffrement en transit (HTTPS/TLS), mots de passe sécurisés, isolation stricte des données par utilisateur (Row-Level Security).',
          'Données de compte conservées tant que le compte est actif ; supprimées ou anonymisées à la suite d’une demande de suppression.',
          'Documents KYB conservés 365 jours pour les besoins de contrôle, puis purgés selon notre politique de rétention.'
        ]
      },
      {
        id: 'droits',
        icon: 'user',
        title: '4. Vos droits (accès, export, suppression)',
        intro:
          'Conformément aux standards internationaux de protection des données (RGPD / PIPL), vous gardez la maîtrise complète de vos informations :',
        bullets: [
          'Droit d’accès et de rectification depuis votre espace « Mon compte ».',
          'Droit à la portabilité : téléchargez une copie structurée de vos données personnelles à tout moment.',
          'Droit à l’effacement : supprimez définitivement votre compte depuis la page dédiée « Supprimer mon compte » ou via contact@afrolink.app.'
        ],
        callout: {
          title: 'Besoin d’exercer un droit ?',
          body: 'Rendez-vous dans Mon compte → Confidentialité & Suppression, ou écrivez directement à contact@afrolink.app.'
        }
      }
    ]
  }
};

const DOCS_EN: Record<LegalDocKey, LegalDocumentData> = {
  mentions: {
    key: 'mentions',
    badge: 'AFROLINK · LEGAL FRAMEWORK',
    title: 'Legal Notice',
    subtitle:
      'Who operates AfroLink, what our exact role is across Guangdong Province, and the clear boundaries of our service.',
    updatedAt: 'Last updated: December 2026',
    sections: [
      {
        id: 'editeur',
        icon: 'offices',
        title: '1. Platform Publisher',
        intro:
          'AfroLink is a B2B discovery and connection platform serving African entrepreneurs, business travelers, residents, and providers across 6 cities in Guangdong Province (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing).',
        bullets: [
          'Service name: AfroLink (Web, PWA, iOS, Android & Partner Hub).',
          'Operator: AfroLink Operations — Guangdong Product & Trust Team.',
          'Official legal & privacy contact: contact@afrolink.app.',
          'Abuse reporting: available on every listing via the “Report” button.'
        ]
      },
      {
        id: 'role',
        icon: 'check',
        title: '2. What AfroLink does — and does not do',
        twoCols: {
          leftTitle: 'What AfroLink does',
          leftTone: 'emerald',
          leftItems: [
            'Directory of wholesale markets, freight forwarders, hotels, restaurants, offices, sourcing agents, and interpreters.',
            'Clear trust signals (KYB verification status, check date, verified buyer reviews).',
            'Structured inquiries, direct booking requests, and verified WhatsApp/WeChat contacts.',
            'Ongoing moderation, listing accuracy reviews, and abuse handling.'
          ],
          rightTitle: 'What AfroLink does NOT do',
          rightTone: 'gold',
          rightItems: [
            'No currency exchange, money transfer, or banking services.',
            'No escrow, payment wallet, or buyer-protection insurance.',
            'No direct legal representation or company-registration filing.',
            'No end-to-end freight execution or guarantee of off-platform commercial outcomes.'
          ]
        },
        callout: {
          title: 'Transparency boundary',
          body: 'KYB verification confirms the evidence checked on a given date (identity, license, premise). It is never a financial guarantee of a commercial transaction completed outside AfroLink.'
        }
      },
      {
        id: 'sponsoring',
        icon: 'check',
        title: '3. KYB Verification vs Sponsored Visibility',
        intro: 'Editorial trust and paid promotion are strictly separated.',
        bullets: [
          'Paid subscriptions or sponsored campaigns never automatically grant a Verified badge.',
          'Every paid placement is clearly labeled “Sponsored”.',
          'Expired or revoked KYB checks immediately downgrade the displayed trust level.'
        ]
      },
      {
        id: 'hebergement',
        icon: 'book',
        title: '4. Hosting, Security & Intellectual Property',
        bullets: [
          'Encrypted cloud infrastructure (HTTPS/TLS, Row-Level Security, immutable audit logs).',
          'AfroLink trademarks, UI, editorial guides, and curated data remain AfroLink property.',
          'Partners remain solely responsible for the photos, rate cards, and descriptions they publish.'
        ]
      }
    ]
  },

  terms: {
    key: 'terms',
    badge: 'AFROLINK · TERMS OF USE',
    title: 'Terms of Use',
    subtitle:
      'Clear, fair, human-readable rules designed to protect buyers, travelers, and legitimate business providers.',
    updatedAt: 'Last updated: December 2026',
    sections: [
      {
        id: 'acces',
        icon: 'user',
        title: '1. Access & Accounts',
        bullets: [
          'Public browsing of markets, providers, and guides is open without registration.',
          'An account is required to sync favorites, build Sourcing Trips, send qualified quotes, post reviews, or manage a partner profile.',
          'Users must provide accurate information and keep their login credentials secure.'
        ]
      },
      {
        id: 'valeurs',
        icon: 'check',
        title: '2. What we promote — and what we reject',
        twoCols: {
          leftTitle: 'What we promote',
          leftTone: 'emerald',
          leftItems: [
            'Lawful, transparent, long-term B2B trade between Africa and Guangdong.',
            'Accurate listings: clear country/city rate cards, verified Chinese addresses, real hours.',
            'Well-structured quote requests and professional responses.',
            'Constructive reviews grounded in real, verifiable interactions.'
          ],
          rightTitle: 'What we do NOT promote',
          rightTone: 'gold',
          rightItems: [
            'Counterfeit goods, illegal products, or unlawful trade practices.',
            'Unauthorized money-transfer schemes or misleading financial promises.',
            'Fake reviews, defamation, or unfair manipulation.',
            'Unsolicited spam or aggressive solicitation.'
          ]
        }
      },
      {
        id: 'usage',
        icon: 'check',
        title: '3. Acceptable Use vs Prohibited Use',
        twoCols: {
          leftTitle: 'Normal use',
          leftTone: 'emerald',
          leftItems: [
            'Discovering markets, freight forwarders, hotels, restaurants, and interpreters.',
            'Comparing options, organizing named favorite lists, and planning sourcing visits.',
            'Contacting providers respectfully via WhatsApp, WeChat, or structured requests.',
            'Reporting outdated, closed, or suspicious listings.'
          ],
          rightTitle: 'Prohibited use',
          rightTone: 'ink',
          rightItems: [
            'Creating fake accounts, impersonating a company, or submitting forged KYB licenses.',
            'Uploading fake WeChat Pay / Alipay payment proofs to activate a plan.',
            'Scraping the directory, automating bulk traffic, or probing security boundaries.',
            'Harassment, threats, or abusive content in reviews or messages.'
          ]
        }
      },
      {
        id: 'bannissement',
        icon: 'book',
        title: '4. Moderation, Suspension & Account Banning',
        intro: 'To safeguard community trust, AfroLink applies a transparent graduated enforcement policy:',
        bullets: [
          'Level 1 — Warning & content hiding: incomplete listing, misleading pricing, or inappropriate review.',
          'Level 2 — Temporary suspension: repeated rule breaches, active fraud investigation, or expired KYB dossier.',
          'Level 3 — Immediate permanent ban: confirmed fraud or scam, forged KYB documents, fake payment proof, identity theft, security attack, or repeat violation.',
          'Appeal: sanctioned users or partners may request a review within 15 days at contact@afrolink.app.'
        ]
      },
      {
        id: 'partenaires',
        icon: 'briefcase',
        title: '5. B2B Partner Terms',
        bullets: [
          'Each qualified quote request is matched to at most 2 relevant verified partners.',
          'Paid plans (Verified, Growth, Business) are activated after Admin review of WeChat Pay / Alipay QR payment proof.',
          'Partners may post a courteous public reply under buyer reviews of their listings.',
          'Commercial agreements, payments, shipping, and stays are concluded directly between users and providers.'
        ]
      }
    ]
  },

  privacy: {
    key: 'privacy',
    badge: 'AFROLINK · DATA PROTECTION',
    title: 'Privacy Policy',
    subtitle:
      'What data we collect, why we need it, how we safeguard it, and how you stay in full control.',
    updatedAt: 'Last updated: December 2026',
    sections: [
      {
        id: 'donnees',
        icon: 'book',
        title: '1. Data We Collect',
        bullets: [
          'Account details: display name, email address, phone/WhatsApp number, preferred language.',
          'Platform activity: favorites & named lists, Sourcing Trips, quote requests, bookings, and reviews.',
          'B2B partners: business details, private KYB verification documents, and subscription payment proofs.',
          'Location (optional): used only with your explicit permission to compute distances to nearby markets and providers.'
        ]
      },
      {
        id: 'engagements',
        icon: 'check',
        title: '2. What we do — and never do — with your data',
        twoCols: {
          leftTitle: 'Our commitments',
          leftTone: 'emerald',
          leftItems: [
            'Use your data strictly to operate AfroLink and improve your experience.',
            'Store KYB documents in encrypted private storage accessed only via audited short-lived links.',
            'Keep operational alerts (quotes, security) separate from optional promotional alerts.'
          ],
          rightTitle: 'What we NEVER do',
          rightTone: 'gold',
          rightItems: [
            'We never sell your contact details or browsing history to data brokers.',
            'We never expose private identity documents, licenses, or private trip notes publicly.',
            'We never share your details outside the providers relevant to your request.'
          ]
        }
      },
      {
        id: 'conservation',
        icon: 'clock',
        title: '3. Security & Retention',
        bullets: [
          'HTTPS/TLS encryption, hashed credentials, and per-user Row-Level Security (RLS).',
          'Account data is retained while active and erased or anonymized upon account deletion.',
          'KYB verification files are retained for 365 days for compliance audits, then purged.'
        ]
      },
      {
        id: 'droits',
        icon: 'user',
        title: '4. Your Rights (Access, Export, Deletion)',
        intro: 'Under international privacy standards (GDPR / PIPL), you remain in full control:',
        bullets: [
          'Access and edit your profile anytime from “My Account”.',
          'Export a portable copy of your personal data.',
          'Permanently delete your account via the dedicated “Delete Account” page or by emailing contact@afrolink.app.'
        ],
        callout: {
          title: 'Need help with a privacy request?',
          body: 'Visit My Account → Privacy & Deletion, or contact contact@afrolink.app directly.'
        }
      }
    ]
  }
};

export function getLegalDocument(locale: PublicLocale, key: LegalDocKey): LegalDocumentData {
  return locale === 'en' ? DOCS_EN[key] : DOCS_FR[key];
}
