import type { SupportedLocale } from './index';

/**
 * Copy for the public information website (desktop), the app download page and the
 * "get the app" prompts shown in the mobile web app. Content follows the product spec
 * (docs/product/CAHIER_DES_CHARGES.md): positioning §1, trust levels §5.7, qualified
 * requests §5.6, B2B model §5.10. No invented figures or testimonials.
 */
export interface MarketingDictionary {
  nav: {
    features: string;
    howItWorks: string;
    services: string;
    partners: string;
    guides: string;
    about: string;
    openWebApp: string;
    download: string;
  };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    scanToInstall: string;
    points: string[];
  };
  problem: { title: string; items: Array<{ title: string; text: string }> };
  howItWorks: { title: string; subtitle: string; steps: Array<{ title: string; text: string }> };
  services: { title: string; subtitle: string; exploreCta: string };
  featured: { title: string; subtitle: string; seeAll: string };
  trust: {
    title: string;
    subtitle: string;
    levels: Array<{ key: string; label: string; text: string }>;
    sponsoredNote: string;
  };
  partners: { title: string; subtitle: string; items: string[]; cta: string };
  about: { title: string; paragraphs: string[]; notTitle: string; notItems: string[] };
  faq: { title: string; items: Array<{ q: string; a: string }> };
  finalCta: { title: string; subtitle: string };
  download: {
    title: string;
    subtitle: string;
    androidTitle: string;
    androidText: string;
    androidButton: string;
    androidChinaNote: string;
    iosTitle: string;
    iosText: string;
    iosSteps: string[];
    pwaTitle: string;
    pwaText: string;
    pwaButton: string;
    installed: string;
    continueWeb: string;
    qrTitle: string;
    qrText: string;
  };
  banner: { text: string; cta: string; dismiss: string };
  footer: { tagline: string; product: string; company: string; legal: string; rights: string };
  viewSwitch: { toSite: string; toApp: string };
}

const fr: MarketingDictionary = {
  nav: {
    features: 'Fonctionnalités',
    howItWorks: 'Comment ça marche',
    services: 'Services',
    partners: 'Partenaires',
    guides: 'Guides',
    about: 'À propos',
    openWebApp: 'Ouvrir la version web',
    download: 'Télécharger l’app'
  },
  hero: {
    eyebrow: 'Guangzhou · Foshan',
    title: 'Trouvez des prestataires fiables en Chine, depuis votre téléphone.',
    subtitle:
      'AfroLink aide les commerçants, entrepreneurs et voyageurs d’affaires africains à trouver marchés, transitaires, interprètes, hôtels et bureaux vérifiés, puis à obtenir des devis de partenaires qualifiés.',
    primaryCta: 'Télécharger l’application',
    secondaryCta: 'Comment ça marche',
    scanToInstall: 'Scannez avec votre téléphone pour installer AfroLink',
    points: [
      'Fiches contrôlées, avec date du dernier contrôle',
      'Adresses en chinois à montrer au chauffeur',
      'Demandes transmises à 2 partenaires maximum, avec votre accord'
    ]
  },
  problem: {
    title: 'Pourquoi AfroLink ?',
    items: [
      {
        title: 'Moins de temps perdu',
        text: 'Plus besoin de chercher sur dix groupes WeChat : marchés, quartiers et prestataires sont classés par ville, catégorie et proximité.'
      },
      {
        title: 'Moins de risque',
        text: 'Chaque fiche affiche son niveau de vérification et la date du dernier contrôle. Le sponsoring ne change jamais ce niveau.'
      },
      {
        title: 'Des contacts sérieux',
        text: 'Votre demande de devis n’est envoyée qu’à un ou deux partenaires choisis, jamais diffusée en masse.'
      }
    ]
  },
  howItWorks: {
    title: 'Comment ça marche',
    subtitle: 'De la recherche au devis, en quatre étapes.',
    steps: [
      { title: 'Cherchez', text: 'Par catégorie, ville, quartier ou mot-clé, en français ou en anglais, même avec une faute de frappe.' },
      { title: 'Vérifiez', text: 'Consultez le niveau de confiance, les horaires, les langues parlées et l’adresse en chinois.' },
      { title: 'Demandez un devis', text: 'Décrivez votre besoin (fret, sourcing, interprète…), vérifiez votre contact et donnez votre accord.' },
      { title: 'Échangez', text: 'Un ou deux partenaires acceptent et vous contactent par WhatsApp, WeChat ou téléphone, avec une référence AfroLink.' }
    ]
  },
  services: {
    title: 'Tous les services du corridor Guangzhou–Foshan',
    subtitle: 'Huit catégories pensées pour les voyages d’affaires et le sourcing.',
    exploreCta: 'Explorer les adresses'
  },
  featured: {
    title: 'Quelques adresses vérifiées',
    subtitle: 'Un aperçu du catalogue pilote. Retrouvez toutes les fiches dans l’application.',
    seeAll: 'Voir toutes les adresses'
  },
  trust: {
    title: 'Une confiance graduée et transparente',
    subtitle: 'Chaque fiche indique clairement ce qui a été vérifié, et quand.',
    levels: [
      { key: 'unclaimed', label: 'Fiche publique', text: 'Informations publiques, pas encore revendiquées par l’établissement.' },
      { key: 'claimed', label: 'Revendiquée', text: 'Un représentant identifié gère la fiche.' },
      { key: 'identity_checked', label: 'Identité contrôlée', text: 'Existence légale et identité de l’entreprise vérifiées.' },
      { key: 'location_checked', label: 'Adresse contrôlée', text: 'Présence sur place ou adresse vérifiée par l’équipe AfroLink.' },
      { key: 'performance_observed', label: 'Réactivité observée', text: 'Qualité de réponse mesurée sur de vraies demandes.' }
    ],
    sponsoredNote:
      'Les fiches sponsorisées portent le libellé « Sponsorisé ». Payer ne donne jamais un meilleur niveau de confiance.'
  },
  partners: {
    title: 'Vous êtes prestataire à Guangzhou ou Foshan ?',
    subtitle: 'Recevez des demandes qualifiées de clients africains, sans prospection à l’aveugle.',
    items: [
      'Revendiquez votre fiche et faites vérifier votre entreprise',
      'Recevez des demandes avec budget, dates et besoin précis',
      'Acceptez ou refusez chaque demande ; les crédits sont remboursés si la demande est invalide',
      'Suivez vos résultats : demandes reçues, devis envoyés, affaires gagnées'
    ],
    cta: 'Rejoindre l’espace partenaire'
  },
  about: {
    title: 'À propos d’AfroLink',
    paragraphs: [
      'AfroLink est une plateforme de découverte locale et de mise en relation pour les voyageurs d’affaires, commerçants, entrepreneurs et résidents africains à Guangzhou et Foshan.',
      'Notre rôle : référencer des lieux et prestataires fiables, qualifier les demandes, les transmettre avec votre consentement et mesurer leur traitement, pour que chaque contact ait de la valeur, pour vous comme pour les partenaires.'
    ],
    notTitle: 'Ce qu’AfroLink n’est pas',
    notItems: [
      'Une banque, un bureau de change ou un service de paiement',
      'Une plateforme de réservation avec encaissement',
      'Un cabinet juridique ou une agence d’immigration',
      'Une garantie de résultat commercial'
    ]
  },
  faq: {
    title: 'Questions fréquentes',
    items: [
      { q: 'L’application est-elle gratuite ?', a: 'Oui, la recherche, les favoris et les demandes de devis sont gratuits pour les utilisateurs.' },
      { q: 'Fonctionne-t-elle en Chine ?', a: 'Oui. L’application Android peut être installée directement (sans Google Play) et la version web s’installe depuis le navigateur.' },
      { q: 'Qui reçoit mes coordonnées ?', a: 'Seulement le ou les partenaires (2 au maximum) que vous acceptez, après vérification de votre contact. Vos coordonnées restent masquées avant leur acceptation.' },
      { q: 'Comment une fiche est-elle vérifiée ?', a: 'L’équipe contrôle l’identité de l’entreprise, l’adresse ou la présence sur place, puis la réactivité réelle. Chaque contrôle a une date et expire.' },
      { q: 'Dans quelles langues ?', a: 'Français et anglais aujourd’hui ; le portugais suivra.' }
    ]
  },
  finalCta: {
    title: 'Votre prochain voyage d’affaires commence dans votre poche',
    subtitle: 'Installez AfroLink et gardez adresses, favoris et parcours sous la main, même hors connexion.'
  },
  download: {
    title: 'Installer AfroLink',
    subtitle: 'Choisissez l’option adaptée à votre téléphone.',
    androidTitle: 'Android',
    androidText: 'Téléchargez l’application AfroLink pour Android.',
    androidButton: 'Télécharger pour Android (APK)',
    androidChinaNote:
      'Sans Google Play : après le téléchargement, ouvrez le fichier et autorisez l’installation depuis votre navigateur.',
    iosTitle: 'iPhone',
    iosText: 'L’application iPhone arrive bientôt. En attendant, installez la version web :',
    iosSteps: [
      'Ouvrez cette page dans Safari',
      'Touchez le bouton Partager',
      'Choisissez « Sur l’écran d’accueil »'
    ],
    pwaTitle: 'Version web installable',
    pwaText: 'Ajoutez AfroLink à votre écran d’accueil, sans passer par une boutique.',
    pwaButton: 'Installer la version web',
    installed: 'AfroLink est déjà installé sur cet appareil.',
    continueWeb: 'Continuer dans le navigateur',
    qrTitle: 'Sur ordinateur ?',
    qrText: 'Scannez ce code avec l’appareil photo de votre téléphone.'
  },
  banner: {
    text: 'Pour une meilleure expérience, utilisez l’application AfroLink.',
    cta: 'Installer',
    dismiss: 'Fermer'
  },
  footer: {
    tagline: 'Découverte vérifiée et mise en relation qualifiée à Guangzhou et Foshan.',
    product: 'Produit',
    company: 'AfroLink',
    legal: 'Légal',
    rights: 'Tous droits réservés.'
  },
  viewSwitch: { toSite: 'Voir le site d’information', toApp: 'Ouvrir l’application web' }
};

const en: MarketingDictionary = {
  nav: {
    features: 'Features',
    howItWorks: 'How it works',
    services: 'Services',
    partners: 'Partners',
    guides: 'Guides',
    about: 'About',
    openWebApp: 'Open the web version',
    download: 'Get the app'
  },
  hero: {
    eyebrow: 'Guangzhou · Foshan',
    title: 'Find reliable service providers in China, from your phone.',
    subtitle:
      'AfroLink helps African traders, entrepreneurs and business travellers find verified markets, freight forwarders, interpreters, hotels and offices, then get quotes from qualified partners.',
    primaryCta: 'Download the app',
    secondaryCta: 'How it works',
    scanToInstall: 'Scan with your phone to install AfroLink',
    points: [
      'Checked listings, with the date of the last check',
      'Addresses in Chinese to show your taxi driver',
      'Requests sent to 2 partners at most, with your consent'
    ]
  },
  problem: {
    title: 'Why AfroLink?',
    items: [
      {
        title: 'Less time wasted',
        text: 'No more searching ten WeChat groups: markets, districts and providers are sorted by city, category and distance.'
      },
      {
        title: 'Less risk',
        text: 'Every listing shows its verification level and the date of its last check. Sponsoring never changes that level.'
      },
      {
        title: 'Serious contacts',
        text: 'Your quote request goes to one or two chosen partners only, never broadcast to everyone.'
      }
    ]
  },
  howItWorks: {
    title: 'How it works',
    subtitle: 'From search to quote in four steps.',
    steps: [
      { title: 'Search', text: 'By category, city, district or keyword, in English or French, even with a typo.' },
      { title: 'Check', text: 'See the trust level, opening hours, spoken languages and the address in Chinese.' },
      { title: 'Request a quote', text: 'Describe your need (freight, sourcing, interpreter…), verify your contact and give your consent.' },
      { title: 'Talk', text: 'One or two partners accept and contact you on WhatsApp, WeChat or phone, with an AfroLink reference.' }
    ]
  },
  services: {
    title: 'Every service in the Guangzhou–Foshan corridor',
    subtitle: 'Eight categories built for business trips and sourcing.',
    exploreCta: 'Explore places'
  },
  featured: {
    title: 'A few verified places',
    subtitle: 'A preview of the pilot catalogue. Find every listing in the app.',
    seeAll: 'See all places'
  },
  trust: {
    title: 'Graduated, transparent trust',
    subtitle: 'Each listing clearly shows what was checked, and when.',
    levels: [
      { key: 'unclaimed', label: 'Public listing', text: 'Public information, not yet claimed by the business.' },
      { key: 'claimed', label: 'Claimed', text: 'An identified representative manages the listing.' },
      { key: 'identity_checked', label: 'Identity checked', text: 'The company’s legal existence and identity are verified.' },
      { key: 'location_checked', label: 'Location checked', text: 'On-site presence or address verified by the AfroLink team.' },
      { key: 'performance_observed', label: 'Responsiveness observed', text: 'Response quality measured on real requests.' }
    ],
    sponsoredNote:
      'Sponsored listings carry a “Sponsored” label. Paying never buys a higher trust level.'
  },
  partners: {
    title: 'Are you a service provider in Guangzhou or Foshan?',
    subtitle: 'Receive qualified requests from African clients, without cold prospecting.',
    items: [
      'Claim your listing and get your business verified',
      'Receive requests with budget, dates and a precise need',
      'Accept or decline each request; credits are refunded if a request is invalid',
      'Track results: requests received, quotes sent, deals won'
    ],
    cta: 'Join the partner space'
  },
  about: {
    title: 'About AfroLink',
    paragraphs: [
      'AfroLink is a local discovery and matchmaking platform for African business travellers, traders, entrepreneurs and residents in Guangzhou and Foshan.',
      'Our role: list reliable places and providers, qualify requests, pass them on with your consent and track how they are handled, so every contact is worth it for you and for partners.'
    ],
    notTitle: 'What AfroLink is not',
    notItems: [
      'A bank, currency exchange or payment service',
      'A booking platform that takes payments',
      'A law firm or immigration agency',
      'A guarantee of business results'
    ]
  },
  faq: {
    title: 'Frequently asked questions',
    items: [
      { q: 'Is the app free?', a: 'Yes. Search, favourites and quote requests are free for users.' },
      { q: 'Does it work in China?', a: 'Yes. The Android app can be installed directly (no Google Play) and the web version installs from the browser.' },
      { q: 'Who gets my contact details?', a: 'Only the partner(s) you accept (2 at most), after your contact is verified. Your details stay hidden until they accept.' },
      { q: 'How is a listing verified?', a: 'The team checks the company’s identity, the address or on-site presence, then real responsiveness. Every check is dated and expires.' },
      { q: 'Which languages?', a: 'French and English today; Portuguese will follow.' }
    ]
  },
  finalCta: {
    title: 'Your next business trip starts in your pocket',
    subtitle: 'Install AfroLink and keep addresses, favourites and trips at hand, even offline.'
  },
  download: {
    title: 'Install AfroLink',
    subtitle: 'Choose the option that suits your phone.',
    androidTitle: 'Android',
    androidText: 'Download the AfroLink app for Android.',
    androidButton: 'Download for Android (APK)',
    androidChinaNote:
      'No Google Play needed: after downloading, open the file and allow installs from your browser.',
    iosTitle: 'iPhone',
    iosText: 'The iPhone app is coming soon. Meanwhile, install the web version:',
    iosSteps: ['Open this page in Safari', 'Tap the Share button', 'Choose “Add to Home Screen”'],
    pwaTitle: 'Installable web version',
    pwaText: 'Add AfroLink to your home screen, no app store needed.',
    pwaButton: 'Install the web version',
    installed: 'AfroLink is already installed on this device.',
    continueWeb: 'Continue in the browser',
    qrTitle: 'On a computer?',
    qrText: 'Scan this code with your phone’s camera.'
  },
  banner: {
    text: 'For the best experience, use the AfroLink app.',
    cta: 'Install',
    dismiss: 'Close'
  },
  footer: {
    tagline: 'Verified discovery and qualified matchmaking in Guangzhou and Foshan.',
    product: 'Product',
    company: 'AfroLink',
    legal: 'Legal',
    rights: 'All rights reserved.'
  },
  viewSwitch: { toSite: 'View the information site', toApp: 'Open the web app' }
};

export function getMarketingDictionary(locale: SupportedLocale): MarketingDictionary {
  return locale === 'en' ? en : fr;
}
