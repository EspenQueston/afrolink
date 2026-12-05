'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon, type IconName } from '@afrolink/ui-web';
import { appHomePath, downloadPath } from '@/lib/app-links';

type SectionId = 'mission' | 'audience' | 'platform' | 'trust' | 'access' | 'faq';

interface NavSection {
  id: SectionId;
  label: string;
  icon: IconName;
}

interface MiniCard {
  icon: IconName;
  title: string;
  body: string;
}

interface FaqEntry {
  q: string;
  a: string;
}

/**
 * Truncates text strictly on mobile (< 640px) by word count with an inline
 * "View more / Show less" toggle. Desktop (>= 640px) always displays full text.
 */
function MobileExpandableText({
  text,
  maxWords,
  locale,
  className = ''
}: {
  text: string;
  maxWords: number;
  locale: PublicLocale;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const words = text.trim().split(/\s+/);
  const needsClamp = words.length > maxWords;
  const preview = needsClamp ? `${words.slice(0, maxWords).join(' ')}…` : text;
  const isEn = locale === 'en';

  if (!needsClamp) {
    return <p className={className}>{text}</p>;
  }

  return (
    <div className="min-w-0">
      {/* Desktop (>= sm): full text without truncation */}
      <p className={`hidden sm:block ${className}`}>{text}</p>

      {/* Mobile (< sm): word-budgeted text with View more / Show less toggle */}
      <p className={`sm:hidden ${className}`}>
        {expanded ? text : preview}{' '}
        <button
          type="button"
          data-no-liquid="true"
          onClick={() => setExpanded((v) => !v)}
          className="ml-1 inline font-extrabold text-[#064E3B] underline decoration-[#F59E0B] decoration-2 underline-offset-2 dark:text-[#F59E0B]"
        >
          {expanded
            ? isEn
              ? 'Show less'
              : 'Réduire'
            : isEn
              ? 'View more'
              : 'Lire la suite'}
        </button>
      </p>
    </div>
  );
}

const CONTENT: Record<
  'fr' | 'en',
  {
    breadcrumbHome: string;
    breadcrumbCurrent: string;
    heroBadge: string;
    heroTitle: string;
    heroLead: string;
    tocTitle: string;
    nav: NavSection[];
    mission: {
      title: string;
      p1: string;
      quote: string;
      p2: string;
      solved: Array<{ title: string; detail: string }>;
    };
    audience: {
      title: string;
      intro: string;
      cards: MiniCard[];
      note: string;
    };
    platform: {
      title: string;
      intro: string;
      cards: MiniCard[];
    };
    trust: {
      title: string;
      intro: string;
      points: string[];
      boundaryTitle: string;
      boundaryBody: string;
    };
    access: {
      title: string;
      intro: string;
      points: string[];
      highlight: string;
    };
    faq: {
      kicker: string;
      title: string;
      subtitle: string;
      items: FaqEntry[];
    };
    cta: {
      title: string;
      subtitle: string;
      primary: string;
      secondary: string;
      partner: string;
    };
  }
> = {
  fr: {
    breadcrumbHome: 'Accueil',
    breadcrumbCurrent: 'À propos d’AfroLink',
    heroBadge: 'AFROLINK · GUANGDONG, CHINE',
    heroTitle: 'À propos d’AfroLink',
    heroLead:
      'La plateforme de découverte et de mise en relation conçue pour les entrepreneurs africains, voyageurs d’affaires, résidents et prestataires opérant dans la province du Guangdong.',
    tocTitle: 'SOMMAIRE',
    nav: [
      { id: 'mission', label: 'Mission', icon: 'compass' },
      { id: 'audience', label: 'Pour qui ?', icon: 'user' },
      { id: 'platform', label: 'Plateforme', icon: 'markets' },
      { id: 'trust', label: 'Confiance', icon: 'check' },
      { id: 'access', label: 'Terrain & Accès', icon: 'phone' },
      { id: 'faq', label: 'FAQ', icon: 'book' }
    ],
    mission: {
      title: 'Notre mission',
      p1: 'Faire des affaires ou s’installer dans le Guangdong repose encore trop souvent sur des contacts dispersés, des groupes de messagerie et des recommandations difficiles à vérifier. AfroLink réunit au même endroit les marchés de gros, les prestataires spécialisés, les hébergements, les bureaux et les repères pratiques pour vous aider à répondre clairement à une question essentielle :',
      quote:
        '« Où aller, à qui faire confiance et comment obtenir la bonne aide pour faire des affaires ou s’installer dans le Guangdong ? »',
      p2: 'Notre objectif n’est pas simplement de lister des adresses, mais de relier découverte fiable, signaux de confiance transparents et prise de contact structurée à travers les 6 pôles clés du Guangdong : Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan et Zhaoqing.',
      solved: [
        {
          title: 'Fini l’information dispersée',
          detail:
            'Marchés, hébergements, espaces de travail, services B2B et guides pratiques réunis dans un annuaire structuré et consultable par ville et par métier.'
        },
        {
          title: 'Des prestataires plus lisibles',
          detail:
            'Profils détaillés avec spécialités, langues parlées, zones couvertes et statut de vérification explicite — sans confusion avec la publicité.'
        },
        {
          title: 'Des séjours mieux organisés',
          detail:
            'Adresses en chinois pour chauffeurs, distances GPS, favoris et parcours Sourcing Trip pour éviter les déplacements improvisés.'
        },
        {
          title: 'Des échanges clairs dès le départ',
          detail:
            'Demandes de devis structurées (service, ville, dates, volume) pour éviter de répéter votre besoin et recevoir des réponses pertinentes.'
        }
      ]
    },
    audience: {
      title: 'À qui s’adresse AfroLink ?',
      intro:
        'Que vous veniez pour une semaine d’achats ou que vous développiez une activité durable en Chine, AfroLink s’adapte à votre rôle.',
      cards: [
        {
          icon: 'markets',
          title: 'Acheteurs & Entrepreneurs',
          body: 'Repérez les bons marchés de gros, préparez votre Sourcing Trip, identifiez des transitaires ou agents QC et comparez vos options.'
        },
        {
          icon: 'compass',
          title: 'Voyageurs & Nouveaux arrivants',
          body: 'Comprenez les quartiers clés, accédez aux adresses chinoises prêtes pour taxi et trouvez des repères pratiques fiables.'
        },
        {
          icon: 'user',
          title: 'Résidents & Communauté',
          body: 'Découvrez les commerces, restaurants, services de proximité et informations utiles au quotidien dans le Guangdong.'
        },
        {
          icon: 'briefcase',
          title: 'Prestataires, Agents & Hébergeurs',
          body: 'Disposez d’une fiche professionnelle durable, valorisez votre vérification et recevez des demandes B2B mieux qualifiées.'
        }
      ],
      note: 'Un même utilisateur peut combiner plusieurs rôles — par exemple être résident et accompagner des acheteurs sur le terrain.'
    },
    platform: {
      title: 'Ce que permet AfroLink',
      intro:
        'Un parcours simple : découvrir un lieu ou un prestataire pertinent, évaluer les informations de confiance, enregistrer vos repères, puis initier un contact clair.',
      cards: [
        {
          icon: 'markets',
          title: 'Annuaire des marchés',
          body: 'Plus de 160 marchés de gros classés par spécialité et par ville, avec adresse en chinois, repères métro, photos et date de mise à jour.'
        },
        {
          icon: 'map',
          title: 'Parcours Sourcing Trip',
          body: 'Enregistrez vos marchés et prestataires autour d’un objectif d’achat et gardez vos fiches chauffeur accessibles pendant vos déplacements.'
        },
        {
          icon: 'freight',
          title: 'Services B2B & Logistique',
          body: 'Fret & cargo, sourcing usine, contrôle qualité, interprétation professionnelle et accompagnement d’entreprise.'
        },
        {
          icon: 'hotels',
          title: 'Hôtels, Résidences & Bureaux',
          body: 'Explorez les hébergements et espaces de travail adaptés aux séjours professionnels et contactez directement le gestionnaire.'
        },
        {
          icon: 'phone',
          title: 'Devis & Contact WhatsApp / WeChat',
          body: 'Décrivez votre besoin une seule fois via une demande structurée, puis poursuivez l’échange sur WhatsApp, WeChat, téléphone ou e-mail.'
        },
        {
          icon: 'book',
          title: 'Guides pratiques & Favoris',
          body: 'Guides locaux par ville, favoris synchronisés entre vos appareils et partage facile de fiches avec vos associés.'
        }
      ]
    },
    trust: {
      title: 'Confiance, vérification & cadre clair',
      intro:
        'La crédibilité est au cœur d’AfroLink. Nous rendons visibles les éléments vérifiés tout en fixant un cadre honnête sur notre rôle.',
      points: [
        'Chaque statut de vérification précise ce qui a été contrôlé (identité d’entreprise, adresse physique ou activité suivie).',
        'Séparation stricte entre vérification et mise en avant sponsorisée : aucun abonnement payant n’achète un badge vérifié.',
        'Avis encadrés liés à des interactions traçables et bouton de signalement présent sur chaque fiche pour corriger toute information inexacte.',
        'Navigation libre sans compte obligatoire pour explorer l’annuaire ; l’inscription n’est demandée que pour synchroniser vos favoris, parcours ou devis.'
      ],
      boundaryTitle: 'Un rôle transparent, sans ambiguïté',
      boundaryBody:
        'AfroLink est une plateforme de découverte et de mise en relation avec des acteurs indépendants. AfroLink n’est ni un bureau de change, ni une banque, ni un service d’entiercement (escrow), ni un cabinet juridique, ni un transporteur. La vérification atteste des informations contrôlées mais ne remplace jamais vos propres diligences commerciales.'
    },
    access: {
      title: 'Pensé pour le terrain : multiplateforme & multilingue',
      intro:
        'Conçu pour fonctionner aussi bien depuis votre bureau avant le départ que dans les allées d’un marché à Guangzhou ou Foshan.',
      points: [
        'Disponible sur le Web, en application Web installable (PWA) ainsi que sur Android et iOS pour retrouver vos repères partout.',
        'Accès partiel hors ligne : vos marchés consultés, parcours Sourcing Trip enregistrés et cartes d’adresse en chinois restent lisibles même sur réseau faible.',
        'Interface multilingue (français et anglais) associée aux adresses officielles en chinois et aux langues parlées par chaque prestataire.',
        'Contrôles clairs sur vos notifications, vos préférences de confidentialité, l’export de vos données et la suppression de compte.'
      ],
      highlight:
        'Basé sur les réalités du terrain dans le Guangdong : Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan et Zhaoqing.'
    },
    faq: {
      kicker: 'FAQ AFROLINK',
      title: 'Questions fréquentes',
      subtitle: 'Tout ce qu’il faut savoir pour utiliser AfroLink sereinement.',
      items: [
        {
          q: 'Dois-je créer un compte pour explorer AfroLink ?',
          a: 'Non. Vous pouvez librement parcourir les marchés, les prestataires, les hébergements et les guides pratiques sans inscription. Un compte est uniquement requis pour enregistrer vos favoris, créer un Sourcing Trip, déposer un devis ou laisser un avis.'
        },
        {
          q: 'Que signifie le badge de vérification sur une fiche ?',
          a: 'Il indique que certaines informations de l’entreprise (identité, localisation ou activité suivie) ont été vérifiées. Toutefois, la vérification n’est pas une garantie de résultat commercial et ne remplace pas vos contrôles contractuels.'
        },
        {
          q: 'Un prestataire peut-il payer pour obtenir le badge vérifié ?',
          a: 'Non. Les emplacements sponsorisés sont toujours clairement étiquetés « Sponsorisé » et sont totalement indépendants du processus de vérification.'
        },
        {
          q: 'Comment fonctionne une demande de devis sur AfroLink ?',
          a: 'Vous décrivez votre besoin une seule fois (service, ville du Guangdong, délais, volume). Votre contact reste protégé jusqu’à ce que 1 à 2 partenaires vérifiés acceptent de vous répondre, puis vous échangez sur votre canal préféré.'
        },
        {
          q: 'AfroLink gère-t-il les paiements, le change ou le transport ?',
          a: 'Non. AfroLink vous met en relation avec des prestataires et hébergeurs indépendants, mais n’effectue ni change de devises, ni transfert d’argent, ni paiement d’hôtel, ni exécution logistique directe.'
        },
        {
          q: 'Puis-je consulter mes adresses avec une faible connexion ?',
          a: 'Oui, partiellement : les fiches consultées, vos parcours Sourcing Trip mis en cache et les cartes d’adresse en chinois pour taxi restent accessibles hors ligne. L’envoi d’un nouveau devis ou la mise à jour de compte nécessite une connexion.'
        },
        {
          q: 'Comment référencer mon entreprise ou revendiquer ma fiche ?',
          a: 'Rendez-vous dans l’Espace Partenaire ou cliquez sur « Revendiquer cette fiche » depuis une page existante afin de soumettre votre profil professionnel et votre dossier de vérification.'
        },
        {
          q: 'Comment signaler une adresse fermée ou une fiche suspecte ?',
          a: 'Chaque fiche dispose d’un bouton « Signaler ». Les signalements sont transmis à notre modération pour mettre à jour ou suspendre les informations problématiques.'
        }
      ]
    },
    cta: {
      title: 'Prêt à préparer votre projet dans le Guangdong ?',
      subtitle:
        'Explorez gratuitement plus de 160 marchés et prestataires vérifiés, ou créez votre compte pour sauvegarder vos parcours.',
      primary: 'Explorer l’annuaire',
      secondary: 'Créer un compte',
      partner: 'Devenir partenaire'
    }
  },
  en: {
    breadcrumbHome: 'Home',
    breadcrumbCurrent: 'About AfroLink',
    heroBadge: 'AFROLINK · GUANGDONG, CHINA',
    heroTitle: 'About AfroLink',
    heroLead:
      'The discovery and business-connection platform built for African entrepreneurs, business travelers, residents, and service providers operating across Guangdong Province, China.',
    tocTitle: 'CONTENTS',
    nav: [
      { id: 'mission', label: 'Mission', icon: 'compass' },
      { id: 'audience', label: 'Who It’s For', icon: 'user' },
      { id: 'platform', label: 'Platform', icon: 'markets' },
      { id: 'trust', label: 'Trust & Clarity', icon: 'check' },
      { id: 'access', label: 'Field & Access', icon: 'phone' },
      { id: 'faq', label: 'FAQ', icon: 'book' }
    ],
    mission: {
      title: 'Our mission',
      p1: 'Doing business or settling in Guangdong still relies far too often on scattered personal contacts, messaging groups, and unverified referrals. AfroLink brings wholesale markets, specialist providers, accommodation, workspaces, and practical guides into one clear platform built around one core question:',
      quote:
        '“Where should I go, who can I trust, and how can I get the right help to do business or settle in Guangdong?”',
      p2: 'Our goal is not simply to put businesses in a list—it is to connect reliable discovery, transparent trust signals, and structured action across all 6 key hubs of Guangdong Province: Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, and Zhaoqing.',
      solved: [
        {
          title: 'Less time hunting fragmented info',
          detail:
            'Markets, stays, workspaces, B2B providers, and city guides organized in one searchable directory by city and specialty.'
        },
        {
          title: 'Clearer provider credibility',
          detail:
            'Structured business profiles showing specialties, spoken languages, coverage areas, and explicit verification status—kept strictly separate from ads.'
        },
        {
          title: 'Organized sourcing visits',
          detail:
            'Chinese driver address cards, live GPS distances, favorites, and Sourcing Trips so you spend time comparing options instead of improvising.'
        },
        {
          title: 'Structured, relevant inquiries',
          detail:
            'Share your service type, city, timeline, and specs once so qualified providers can respond accurately without endless back-and-forth.'
        }
      ]
    },
    audience: {
      title: 'Who uses AfroLink?',
      intro:
        'Whether you are visiting for a one-week buying trip or building a long-term presence in South China, AfroLink adapts to how you work.',
      cards: [
        {
          icon: 'markets',
          title: 'Visiting Buyers & Entrepreneurs',
          body: 'Find the right wholesale markets, prepare sourcing trips, identify freight or QC partners, and compare suitable options.'
        },
        {
          icon: 'compass',
          title: 'Business Travelers & Newcomers',
          body: 'Understand key districts, carry taxi-ready Chinese addresses, and access practical local orientation.'
        },
        {
          icon: 'user',
          title: 'African Residents & Community',
          body: 'Discover local businesses, restaurants, practical services, and helpful community information across Guangdong.'
        },
        {
          icon: 'briefcase',
          title: 'Providers, Agents & Hosts',
          body: 'Maintain a persistent business profile, showcase verified credentials, and receive structured B2B inquiries.'
        }
      ],
      note: 'One person can wear multiple hats—for instance, a local resident who also runs a sourcing or interpretation practice.'
    },
    platform: {
      title: 'What AfroLink offers',
      intro:
        'One straightforward journey: discover a relevant place or provider, review clear trust signals, save or compare, and start a focused conversation.',
      cards: [
        {
          icon: 'markets',
          title: 'Wholesale Market Directory',
          body: '160+ wholesale markets organized by product category and city, complete with Chinese addresses, metro landmarks, photos, and update dates.'
        },
        {
          icon: 'map',
          title: 'Sourcing Trip Planning',
          body: 'Group saved markets and providers around your buying goal and keep Chinese taxi address cards ready on the move.'
        },
        {
          icon: 'freight',
          title: 'B2B Services & Logistics',
          body: 'Freight & cargo forwarders, factory sourcing, quality inspection, trade interpreters, and company-orientation specialists.'
        },
        {
          icon: 'hotels',
          title: 'Stays & Workspaces',
          body: 'Browse business hotels, residences, offices, and coworking spaces and reach providers directly about availability.'
        },
        {
          icon: 'phone',
          title: 'Structured Quotes & Direct Channels',
          body: 'Submit a clear quote request once and continue directly via WhatsApp, WeChat, phone, or email.'
        },
        {
          icon: 'book',
          title: 'Practical Guides & Synced Favorites',
          body: 'City-by-city practical guides, cross-device saved lists, and instant shareable listing links for your team.'
        }
      ]
    },
    trust: {
      title: 'Trust, verification & clear boundaries',
      intro:
        'Trust starts with clarity. We explain what has been checked on every profile and state honestly where AfroLink’s role begins and ends.',
      points: [
        'Verification badges explain clearly what was checked—such as business identity, physical address, or observed service activity.',
        'Strict separation between verification and sponsored visibility: paid promotion never buys a verified badge and is always labeled clearly.',
        'Reviews are linked to traceable interactions, and every listing includes a reporting tool to flag outdated or misleading details.',
        'Guest browsing works without registration; accounts are only needed for favorites, Sourcing Trips, quote requests, and cross-device sync.'
      ],
      boundaryTitle: 'Honest boundaries by design',
      boundaryBody:
        'AfroLink connects you with independent local businesses and professionals. AfroLink is not a currency exchange, bank, escrow or payment guarantor, legal firm, booking engine, or freight carrier. Verification confirms checked profile details—it does not guarantee commercial outcomes and never replaces your own business due diligence.'
    },
    access: {
      title: 'Built for the field: cross-platform & multilingual',
      intro:
        'Designed to work smoothly from your laptop before departure and on your phone inside busy markets in Guangzhou or Foshan.',
      points: [
        'Available on the public web, as an installable PWA, and via native Android & iOS apps so your saved places follow you everywhere.',
        'Partial offline support: previously loaded listings, cached Sourcing Trips, and Chinese taxi address cards remain readable on weak networks.',
        'French and English interfaces paired with official Chinese addresses and clear provider spoken-language tags.',
        'Transparent account controls covering notification preferences, privacy settings, personal data export, and account deletion.'
      ],
      highlight:
        'Built around real field workflows across all 6 Guangdong hubs: Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, and Zhaoqing.'
    },
    faq: {
      kicker: 'AFROLINK FAQ',
      title: 'Frequently asked questions',
      subtitle: 'Quick, straightforward answers on how AfroLink works.',
      items: [
        {
          q: 'Do I need an account to browse AfroLink?',
          a: 'No. Public discovery of markets, providers, accommodation, workspaces, and guides is open without signing in. An account is only needed to save favorites, build Sourcing Trips, send quote requests, or post verified reviews.'
        },
        {
          q: 'What does a verification badge mean?',
          a: 'It shows which profile details were checked (such as business identity, location, or observed responsiveness). Verification is a transparency signal—not a guarantee of transaction outcomes.'
        },
        {
          q: 'Can a provider pay to become verified?',
          a: 'No. Sponsored visibility is always clearly labeled as “Sponsored” and is completely separate from verification review.'
        },
        {
          q: 'How do structured quote requests work?',
          a: 'You describe your need once (service, Guangdong city, dates, volume). Your contact stays protected until up to 2 verified partners accept, after which you continue on WhatsApp, WeChat, phone, or email.'
        },
        {
          q: 'Does AfroLink handle payments, currency exchange, or shipping?',
          a: 'No. AfroLink connects you with independent local providers and hosts—we do not operate currency exchange, banking, escrow, legal services, or freight execution.'
        },
        {
          q: 'Can I use AfroLink with weak connectivity or offline?',
          a: 'Yes, for saved field essentials: cached Sourcing Trips, viewed listings, and Chinese taxi address cards stay readable offline. Sending new inquiries or updating account details requires an active connection.'
        },
        {
          q: 'How can a service provider or host join AfroLink?',
          a: 'Visit the Partner Hub or tap “Claim this listing” on an existing business page to submit your business profile and verification details.'
        },
        {
          q: 'How do I report an inaccurate or suspicious listing?',
          a: 'Every listing page includes a Report button. Reports are reviewed by our moderation workflow so inaccurate details can be corrected or removed.'
        }
      ]
    },
    cta: {
      title: 'Ready to navigate Guangdong with clarity?',
      subtitle:
        'Browse 160+ wholesale markets and verified partners for free, or create an account to save your sourcing trips.',
      primary: 'Explore directory',
      secondary: 'Create account',
      partner: 'Become a partner'
    }
  }
};

export function AboutPageInteractive({ locale }: { locale: PublicLocale }) {
  const t = CONTENT[locale === 'en' ? 'en' : 'fr'];
  const isEn = locale === 'en';
  const [activeId, setActiveId] = useState<SectionId>('mission');
  const [progress, setProgress] = useState(0);

  // Mobile (< sm) progressive disclosure state for multi-card / multi-item sections
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    const sectionIds: SectionId[] = ['mission', 'audience', 'platform', 'trust', 'access', 'faq'];

    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      setProgress(pct);

      let current: SectionId = 'mission';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 160) {
          current = id;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const jumpTo = (id: SectionId) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#07140F] dark:text-[#F3F6F1]">
      {/* Fixed Reading Progress Bar directly beneath the sticky header */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[56px] z-20 h-[3px] bg-transparent sm:top-[61px]"
      >
        <div
          className="h-full bg-gradient-to-r from-[#064E3B] via-[#0B1F17] to-[#F59E0B] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* 1. Full-Bleed Gradient Hero with Architectural Grid + Curved Bottom Wave */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1F17] via-[#064E3B] to-[#043629] pb-16 pt-10 text-white sm:pb-28 sm:pt-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '52px 52px',
            maskImage: 'radial-gradient(ellipse at 50% 35%, black 35%, transparent 80%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 50% 35%, black 35%, transparent 80%)'
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#F59E0B]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-[340px] w-[340px] rounded-full bg-[#064E3B]/60 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-white/75">
            <Link href={`/${locale}`} className="transition hover:text-[#F59E0B]">
              {t.breadcrumbHome}
            </Link>
            <span aria-hidden="true" className="text-white/40">
              ›
            </span>
            <span className="text-white/60">{t.breadcrumbCurrent}</span>
          </nav>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-4 py-1.5 text-[11px] font-extrabold tracking-[0.08em] text-[#F59E0B] backdrop-blur-md">
            <Icon name="compass" className="h-3.5 w-3.5" />
            <span>{t.heroBadge}</span>
          </div>

          <h1 className="mt-4 max-w-3xl text-3xl font-black tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
            {t.heroTitle}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90 sm:mt-4 sm:text-base sm:leading-7">
            {t.heroLead}
          </p>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-[1px] overflow-hidden leading-none"
        >
          <svg
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className="h-10 w-full fill-[#F3F5EE] dark:fill-[#07140F] sm:h-16"
          >
            <path d="M0,32 C320,82 640,0 960,36 C1180,60 1330,44 1440,22 L1440,72 L0,72 Z" />
          </svg>
        </div>
      </section>

      {/* 2. Two-Column Layout: Sticky Sommaire Sidebar (Desktop) / Horizontal Pills (Mobile) + Content Cards */}
      <div className="mx-auto max-w-6xl px-3 pb-24 pt-5 sm:px-6 sm:pb-24 sm:pt-9">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-7">
          {/* Left Sticky Sommaire Navigation */}
          <aside className="min-w-0 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-[20px] border border-[#E2E7DC] bg-white p-3 shadow-[0_12px_36px_rgba(11,31,23,0.06)] dark:border-[#223D32] dark:bg-[#0D2119] lg:p-4">
              <p className="hidden px-3 pb-2.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#64748B] dark:text-[#94A89F] lg:block">
                {t.tocTitle}
              </p>
              <nav
                aria-label={t.tocTitle}
                className="no-scrollbar flex gap-1.5 overflow-x-auto lg:flex-col lg:gap-1 lg:overflow-visible"
              >
                {t.nav.map((item) => {
                  const active = activeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-no-liquid="true"
                      onClick={() => jumpTo(item.id)}
                      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition sm:text-[13px] ${
                        active
                          ? 'bg-gradient-to-r from-[#0B1F17] to-[#064E3B] text-white shadow-[0_8px_20px_rgba(6,78,59,0.22)]'
                          : 'text-[#334155] hover:bg-[#F3F5EE] hover:text-[#064E3B] dark:text-[#CBD5E1] dark:hover:bg-[#122B22] dark:hover:text-[#F59E0B]'
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#F59E0B]' : 'text-[#064E3B] dark:text-[#F59E0B]/80'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Right Stacked Section Cards */}
          <div className="min-w-0 space-y-5">
            {/* SECTION 1: Mission */}
            <article
              id="mission"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-8"
            >
              <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name="compass" className="h-5 w-5" />
                </span>
                <span>{t.mission.title}</span>
              </h2>

              <MobileExpandableText
                text={t.mission.p1}
                maxWords={24}
                locale={locale}
                className="mt-4 text-sm leading-7 text-[#475569] dark:text-[#CBD5E1] sm:text-[15px]"
              />

              <blockquote className="my-4 rounded-2xl border border-[#064E3B]/15 bg-[#F3F5EE] px-4 py-4 text-sm font-extrabold leading-relaxed text-[#064E3B] dark:border-[#F59E0B]/25 dark:bg-[#091812] dark:text-[#F59E0B] sm:my-5 sm:px-5 sm:text-base">
                {t.mission.quote}
              </blockquote>

              <MobileExpandableText
                text={t.mission.p2}
                maxWords={24}
                locale={locale}
                className="text-sm leading-7 text-[#475569] dark:text-[#CBD5E1] sm:text-[15px]"
              />

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {t.mission.solved.map((row, idx) => (
                  <div
                    key={row.title}
                    className={`rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 dark:border-[#223D32] dark:bg-[#091812] ${
                      !expandedSections.mission && idx >= 2 ? 'hidden sm:block' : 'block'
                    }`}
                  >
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#064E3B] dark:text-[#F59E0B]">
                      {row.title}
                    </p>
                    <MobileExpandableText
                      text={row.detail}
                      maxWords={14}
                      locale={locale}
                      className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1] sm:text-[13px]"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('mission')}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-[#F3F5EE] px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.mission
                    ? isEn
                      ? 'Show fewer highlights ↑'
                      : 'Afficher moins ↑'
                    : isEn
                      ? `Load ${t.mission.solved.length - 2} more highlights ↓`
                      : `Voir ${t.mission.solved.length - 2} autres points ↓`}
                </span>
              </button>
            </article>

            {/* SECTION 2: Who uses AfroLink? */}
            <article
              id="audience"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-8"
            >
              <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name="user" className="h-5 w-5" />
                </span>
                <span>{t.audience.title}</span>
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475569] dark:text-[#CBD5E1]">
                {t.audience.intro}
              </p>

              <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                {t.audience.cards.map((card, idx) => (
                  <div
                    key={card.title}
                    className={`group rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 transition hover:-translate-y-0.5 hover:border-[#064E3B]/40 hover:shadow-[0_10px_28px_rgba(6,78,59,0.09)] dark:border-[#223D32] dark:bg-[#091812] sm:p-5 ${
                      !expandedSections.audience && idx >= 2 ? 'hidden sm:block' : 'block'
                    }`}
                  >
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                        idx % 2 === 0
                          ? 'bg-[#064E3B] text-[#F59E0B]'
                          : 'bg-[#F59E0B] text-[#0B1F17]'
                      }`}
                    >
                      <Icon name={card.icon} className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-[#0B1F17] dark:text-white">
                      {card.title}
                    </h3>
                    <MobileExpandableText
                      text={card.body}
                      maxWords={14}
                      locale={locale}
                      className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1] sm:text-[13px]"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('audience')}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-[#F3F5EE] px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.audience
                    ? isEn
                      ? 'Show fewer roles ↑'
                      : 'Afficher moins ↑'
                    : isEn
                      ? `View ${t.audience.cards.length - 2} more roles ↓`
                      : `Voir ${t.audience.cards.length - 2} autres profils ↓`}
                </span>
              </button>

              <p className="mt-4 text-xs font-medium text-[#64748B] dark:text-[#94A89F]">
                {t.audience.note}
              </p>
            </article>

            {/* SECTION 3: Platform Pillars (Mini-Cards Grid) */}
            <article
              id="platform"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-8"
            >
              <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name="markets" className="h-5 w-5" />
                </span>
                <span>{t.platform.title}</span>
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475569] dark:text-[#CBD5E1]">
                {t.platform.intro}
              </p>

              <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {t.platform.cards.map((card, idx) => (
                  <div
                    key={card.title}
                    className={`rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 transition hover:-translate-y-0.5 hover:border-[#064E3B]/40 hover:shadow-[0_10px_28px_rgba(6,78,59,0.09)] dark:border-[#223D32] dark:bg-[#091812] sm:p-5 ${
                      !expandedSections.platform && idx >= 3 ? 'hidden sm:block' : 'block'
                    }`}
                  >
                    <div
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                        idx % 3 === 0
                          ? 'bg-[#064E3B] text-[#F59E0B]'
                          : idx % 3 === 1
                            ? 'bg-[#F59E0B] text-[#0B1F17]'
                            : 'bg-[#0B1F17] text-[#F59E0B] dark:bg-[#133327]'
                      }`}
                    >
                      <Icon name={card.icon} className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-[#0B1F17] dark:text-white">
                      {card.title}
                    </h3>
                    <MobileExpandableText
                      text={card.body}
                      maxWords={14}
                      locale={locale}
                      className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1] sm:text-[13px]"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('platform')}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-[#F3F5EE] px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.platform
                    ? isEn
                      ? 'Show fewer features ↑'
                      : 'Afficher moins ↑'
                    : isEn
                      ? `Load ${t.platform.cards.length - 3} more features ↓`
                      : `Voir ${t.platform.cards.length - 3} autres fonctionnalités ↓`}
                </span>
              </button>
            </article>

            {/* SECTION 4: Trust, Verification & Clear Boundaries */}
            <article
              id="trust"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-8"
            >
              <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name="check" className="h-5 w-5" />
                </span>
                <span>{t.trust.title}</span>
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475569] dark:text-[#CBD5E1]">
                {t.trust.intro}
              </p>

              <ul className="mt-4 divide-y divide-dashed divide-[#E2E7DC] dark:divide-[#223D32]">
                {t.trust.points.map((point, idx) => (
                  <li
                    key={point}
                    className={`items-start gap-3 py-3 text-sm leading-6 text-[#334155] dark:text-[#E2E8F0] ${
                      !expandedSections.trust && idx >= 2 ? 'hidden sm:flex' : 'flex'
                    }`}
                  >
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/50 dark:text-[#F59E0B]">
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    <MobileExpandableText text={point} maxWords={18} locale={locale} className="min-w-0 flex-1" />
                  </li>
                ))}
              </ul>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('trust')}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-[#F3F5EE] px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.trust
                    ? isEn
                      ? 'Show fewer points ↑'
                      : 'Afficher moins ↑'
                    : isEn
                      ? `View ${t.trust.points.length - 2} more commitments ↓`
                      : `Voir ${t.trust.points.length - 2} autres engagements ↓`}
                </span>
              </button>

              {/* Transparent Scope Callout Box — crisp padding on mobile & desktop */}
              <div className="mt-5 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 sm:p-5">
                <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#92400E] dark:text-[#F59E0B]">
                  {t.trust.boundaryTitle}
                </p>
                <MobileExpandableText
                  text={t.trust.boundaryBody}
                  maxWords={22}
                  locale={locale}
                  className="mt-2 text-xs leading-6 text-[#0B1F17] dark:text-[#E2E8F0] sm:text-sm"
                />
              </div>
            </article>

            {/* SECTION 5: Cross-Platform, Offline & Multilingual */}
            <article
              id="access"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-8"
            >
              <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name="phone" className="h-5 w-5" />
                </span>
                <span>{t.access.title}</span>
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#475569] dark:text-[#CBD5E1]">
                {t.access.intro}
              </p>

              <ul className="mt-4 divide-y divide-dashed divide-[#E2E7DC] dark:divide-[#223D32]">
                {t.access.points.map((point, idx) => (
                  <li
                    key={point}
                    className={`items-start gap-3 py-3 text-sm leading-6 text-[#334155] dark:text-[#E2E8F0] ${
                      !expandedSections.access && idx >= 2 ? 'hidden sm:flex' : 'flex'
                    }`}
                  >
                    <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/50 dark:text-[#F59E0B]">
                      <Icon name="check" className="h-3.5 w-3.5" />
                    </span>
                    <MobileExpandableText text={point} maxWords={18} locale={locale} className="min-w-0 flex-1" />
                  </li>
                ))}
              </ul>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('access')}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-[#F3F5EE] px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.access
                    ? isEn
                      ? 'Show fewer points ↑'
                      : 'Afficher moins ↑'
                    : isEn
                      ? `View ${t.access.points.length - 2} more capabilities ↓`
                      : `Voir ${t.access.points.length - 2} autres avantages ↓`}
                </span>
              </button>

              <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#064E3B]/15 bg-[#064E3B]/10 px-4 py-3.5 text-xs font-bold text-[#064E3B] dark:border-[#F59E0B]/20 dark:bg-[#064E3B]/30 dark:text-[#F59E0B] sm:text-sm">
                <Icon name="pin" className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                <span>{t.access.highlight}</span>
              </div>
            </article>

            {/* SECTION 6: 2-Column Accordion FAQ */}
            <section
              id="faq"
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-gradient-to-br from-white via-[#F3F5EE] to-[#064E3B]/10 p-5 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:from-[#0D2119] dark:via-[#091812] dark:to-[#064E3B]/25 sm:p-8"
            >
              <div className="mx-auto max-w-xl text-center">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#064E3B] dark:text-[#F59E0B]">
                  {t.faq.kicker}
                </p>
                <h2 className="mt-1.5 text-2xl font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-3xl">
                  {t.faq.title}
                </h2>
                <p className="mt-2 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {t.faq.subtitle}
                </p>
              </div>

              <div className="mt-6 grid gap-3.5 md:grid-cols-2">
                {t.faq.items.map((item, idx) => (
                  <details
                    key={item.q}
                    open={idx === 0}
                    className={`group rounded-[20px] border border-[#064E3B]/15 bg-white p-4 shadow-[0_8px_24px_rgba(6,78,59,0.06)] transition open:border-[#064E3B]/35 dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5 ${
                      !expandedSections.faq && idx >= 4 ? 'hidden sm:block' : 'block'
                    }`}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold leading-snug text-[#0B1F17] marker:content-none dark:text-white">
                      <span>{item.q}</span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1F17] to-[#064E3B] text-base font-black leading-none text-[#F59E0B] transition group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <div className="mt-3 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
                      <MobileExpandableText
                        text={item.a}
                        maxWords={24}
                        locale={locale}
                        className="text-xs leading-6 text-[#475569] dark:text-[#CBD5E1] sm:text-[13px]"
                      />
                    </div>
                  </details>
                ))}
              </div>

              <button
                type="button"
                data-no-liquid="true"
                onClick={() => toggleSection('faq')}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/20 bg-white px-4 py-3 text-xs font-extrabold text-[#064E3B] shadow-sm transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F59E0B] sm:hidden"
              >
                <span>
                  {expandedSections.faq
                    ? isEn
                      ? 'Show fewer questions ↑'
                      : 'Afficher moins de questions ↑'
                    : isEn
                      ? `Load ${t.faq.items.length - 4} more questions ↓`
                      : `Voir ${t.faq.items.length - 4} autres questions ↓`}
                </span>
              </button>
            </section>

            {/* SECTION 7: Bottom Gradient CTA Banner */}
            <section className="rounded-[22px] bg-gradient-to-r from-[#0B1F17] via-[#064E3B] to-[#043629] p-5 text-white shadow-[0_20px_50px_rgba(6,78,59,0.22)] sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-lg">
                  <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                    {t.cta.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/85 sm:text-sm">
                    {t.cta.subtitle}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={appHomePath(locale)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-3 text-xs font-black text-[#0B1F17] transition hover:bg-[#FBBF24] sm:text-sm"
                  >
                    <Icon name="compass" className="h-4 w-4" />
                    <span>{t.cta.primary}</span>
                  </Link>
                  <Link
                    href={`/${locale}/partner/join`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-extrabold text-white backdrop-blur-sm transition hover:border-[#F59E0B] hover:text-[#F59E0B] sm:text-sm"
                  >
                    <Icon name="briefcase" className="h-4 w-4" />
                    <span>{t.cta.partner}</span>
                  </Link>
                  <Link
                    href={downloadPath(locale)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-3 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#F3F5EE] sm:text-sm"
                  >
                    <Icon name="download" className="h-4 w-4" />
                    <span>APK / PWA</span>
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
