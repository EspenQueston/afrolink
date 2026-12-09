import type { PublicLocale } from '@afrolink/i18n';

const fr = {
  tabs: { home: 'Accueil', guides: 'Guides', quote: 'Devis', saved: 'Favoris', me: 'Moi' },
  home: {
    search: 'Marché, transitaire, hôtel…',
    searchCta: 'Chercher',
    popular: ['Canaan', 'Huaqiangbei', 'Meubles Lecong', 'Fret Dakar'],
    quick: { verified: 'Vérifiés', open: 'Ouverts', quote: 'Devis 24 h', map: 'Itinéraires' },
    more: 'Tout voir',
    forYou: 'Pour vous',
    guide: 'Guide',
    askQuote: 'Demander un devis'
  },
  tiles: {
    markets: 'Marchés',
    freight: 'Fret',
    sourcing: 'Sourcing',
    interpreters: 'Interprètes',
    hotels: 'Hôtels',
    offices: 'Bureaux',
    restaurants: 'Restaurants',
    business_services: 'Services',
    guides: 'Guides',
    trips: 'Itinéraires'
  },
  guides: { title: 'Guides pratiques', subtitle: 'Province du Guangdong · 6 villes', all: 'Guangdong', read: 'Lire', empty: 'Aucun guide pour le moment.' },
  me: {
    guest: 'Bienvenue',
    guestHint: 'Connectez-vous pour vos devis et favoris',
    signIn: 'Se connecter',
    signUp: 'Créer un compte',
    member: 'Membre',
    secured: 'Compte protégé',
    unsecured: 'Activez la vérification',
    stats: { favorites: 'Favoris', requests: 'Demandes', trips: 'Voyages', reviews: 'Avis' },
    requests: 'Mes demandes',
    all: 'Tout',
    status: { open: 'En attente', active: 'En cours', done: 'Terminées', all: 'Toutes' },
    tools: { profile: 'Mes infos', security: 'Sécurité', notifications: 'Alertes', language: 'English', help: 'Aide', partner: 'Partenaire', legal: 'Vie privée' },
    phoneMissing: 'Ajoutez votre numéro de téléphone',
    signOut: 'Se déconnecter'
  }
};

export type AppDictionary = typeof fr;

const en: AppDictionary = {
  tabs: { home: 'Home', guides: 'Guides', quote: 'Quote', saved: 'Saved', me: 'Me' },
  home: {
    search: 'Market, freight forwarder, hotel…',
    searchCta: 'Search',
    popular: ['Canaan', 'Huaqiangbei', 'Lecong furniture', 'Freight Dakar'],
    quick: { verified: 'Verified', open: 'Open now', quote: 'Quote 24 h', map: 'Routes' },
    more: 'See all',
    forYou: 'For you',
    guide: 'Guide',
    askQuote: 'Request a quote'
  },
  tiles: {
    markets: 'Markets',
    freight: 'Freight',
    sourcing: 'Sourcing',
    interpreters: 'Interpreters',
    hotels: 'Hotels',
    offices: 'Offices',
    restaurants: 'Restaurants',
    business_services: 'Services',
    guides: 'Guides',
    trips: 'Routes'
  },
  guides: { title: 'Practical guides', subtitle: 'Guangdong Province · 6 cities', all: 'Guangdong', read: 'Read', empty: 'No guides yet.' },
  me: {
    guest: 'Welcome',
    guestHint: 'Sign in for your quotes and favourites',
    signIn: 'Sign in',
    signUp: 'Create account',
    member: 'Member',
    secured: 'Account protected',
    unsecured: 'Turn on verification',
    stats: { favorites: 'Saved', requests: 'Requests', trips: 'Trips', reviews: 'Reviews' },
    requests: 'My requests',
    all: 'All',
    status: { open: 'Pending', active: 'In progress', done: 'Completed', all: 'All' },
    tools: { profile: 'My details', security: 'Security', notifications: 'Alerts', language: 'Français', help: 'Help', partner: 'Partner', legal: 'Privacy' },
    phoneMissing: 'Add your phone number',
    signOut: 'Sign out'
  }
};

export function getAppDictionary(locale: PublicLocale): AppDictionary {
  return locale === 'en' ? en : fr;
}
