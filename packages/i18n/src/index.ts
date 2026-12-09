export const DICTIONARY_VERSION = '2026.11.2' as const;

export const PUBLIC_LOCALES = ['fr', 'en', 'zh-CN'] as const;
export const ALL_SUPPORTED_LOCALES = ['fr', 'en', 'pt', 'zh-CN'] as const;

export type PublicLocale = (typeof PUBLIC_LOCALES)[number];
export type SupportedLocale = (typeof ALL_SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: PublicLocale = 'fr';

export const frMessages = {
  common: {
    appName: 'AfroLink',
    corridorTagline: 'Annuaire vérifié & devis B2B — Province du Guangdong (6 villes)',
    sponsoredLabel: 'Sponsorisé',
    verifiedInteraction: 'Interaction vérifiée',
    showToDriver: 'Adresse en chinois (à montrer au chauffeur)',
    offlineModeBanner: 'Mode hors connexion : affichage des fiches enregistrées sur cet appareil.',
    reportListing: 'Signaler ou suggérer une correction',
    lastCheckedPrefix: 'Dernier contrôle :',
    openNow: 'Ouvert maintenant',
    closedNow: 'Fermé actuellement',
    emptySearchTitle: 'Aucun lieu ne correspond exactement à votre recherche',
    emptySearchHint: 'Essayez une reformulation ou élargissez vos filtres sur la province du Guangdong.'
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
    corridorTagline: 'Verified B2B discovery & quotes — Guangdong Province (6 cities)',
    sponsoredLabel: 'Sponsored',
    verifiedInteraction: 'Verified interaction',
    showToDriver: 'Chinese address (show to taxi driver)',
    offlineModeBanner: 'Offline mode: showing saved places cached on this device.',
    reportListing: 'Report or suggest an edit',
    lastCheckedPrefix: 'Last verified:',
    openNow: 'Open now',
    closedNow: 'Currently closed',
    emptySearchTitle: 'No places match your exact query',
    emptySearchHint: 'Try a broader keyword or relax your filters across Guangdong Province.'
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

export const ptMessages: TranslationDictionary = {
  common: {
    appName: 'AfroLink',
    corridorTagline: 'Diretório B2B verificado e orçamentos — Província de Guangdong (6 cidades)',
    sponsoredLabel: 'Patrocinado',
    verifiedInteraction: 'Interação verificada',
    showToDriver: 'Endereço em chinês (mostrar ao motorista)',
    offlineModeBanner: 'Modo offline: exibindo fichas salvas neste dispositivo.',
    reportListing: 'Denunciar ou sugerir correção',
    lastCheckedPrefix: 'Última verificação:',
    openNow: 'Aberto agora',
    closedNow: 'Fechado no momento',
    emptySearchTitle: 'Nenhum local corresponde exatamente à sua pesquisa',
    emptySearchHint: 'Tente outra palavra-chave ou amplie os filtros na província de Guangdong.'
  },
  nav: {
    explore: 'Explorar',
    search: 'Pesquisar',
    guides: 'Guias práticos',
    saved: 'Favoritos e Roteiros',
    requests: 'Pedidos de orçamento',
    partnerPortal: 'Área do Parceiro',
    account: 'Minha conta',
    signIn: 'Entrar'
  },
  trust: {
    unclaimed: 'Ficha pública não reivindicada',
    claimed: 'Representante declarado',
    identity_checked: 'Identidade legal verificada',
    location_checked: 'Presença no local verificada',
    performance_observed: 'Reatividade comercial observada',
    expired: 'Verificação expirada — renovação necessária',
    suspended: 'Ficha temporariamente suspensa'
  },
  categories: {
    markets: 'Mercados atacadistas',
    hotels: 'Hotéis e apartamentos',
    offices: 'Escritórios e coworking',
    restaurants: 'Restaurantes e cafés',
    freight: 'Fretes e logística',
    sourcing: 'Agentes de sourcing',
    interpreters: 'Intérpretes comerciais',
    business_services: 'Serviços empresariais'
  },
  requests: {
    ctaTitle: 'Enviar pedido qualificado',
    maxRecipientsNotice:
      'Com seu consentimento explícito, seu pedido é compartilhado com no máximo 2 parceiros verificados.',
    consentCheckbox:
      'Autorizo a AfroLink a compartilhar meu contato verificado com até 2 parceiros selecionados exclusivamente para este pedido.',
    status_draft: 'Rascunho',
    status_contact_verified: 'Contato verificado',
    status_consented: 'Consentimento registrado',
    status_qualified: 'Qualificado',
    status_matched: 'Parceiros solicitados',
    status_accepted: 'Aceito pelo parceiro',
    status_contacted: 'Contato iniciado',
    status_quoted: 'Orçamento enviado',
    status_won: 'Negócio fechado',
    status_lost: 'Não selecionado',
    status_expired: 'Expirado',
    status_cancelled: 'Cancelado',
    status_invalid: 'Invalidado'
  },
  legal: {
    mentionsTitle: 'Aviso legal',
    privacyTitle: 'Política de privacidade e conformidade PIPL',
    termsTitle: 'Termos de uso',
    consentTitle: 'Gestão de consentimentos'
  }
};

export const zhCnMessages: TranslationDictionary = {
  common: {
    appName: 'AfroLink',
    corridorTagline: '广东省六城非洲商贸实地核验名录与精准询盘对接',
    sponsoredLabel: '推广',
    verifiedInteraction: '已核验互动',
    showToDriver: '中文地址（向司机出示）',
    offlineModeBanner: '离线模式：正在显示本机缓存的商户信息。',
    reportListing: '举报或纠错',
    lastCheckedPrefix: '最近核验：',
    openNow: '营业中',
    closedNow: '休息中',
    emptySearchTitle: '未找到完全匹配的商户或市场',
    emptySearchHint: '请尝试更换关键词或放宽广东省筛选条件。'
  },
  nav: {
    explore: '探索名录',
    search: '搜索',
    guides: '实用指南',
    saved: '收藏与采购行程',
    requests: 'B2B 询盘报价',
    partnerPortal: '合作伙伴中心',
    account: '我的账号',
    signIn: '登录'
  },
  trust: {
    unclaimed: '未认领公开词条',
    claimed: '已认领代表',
    identity_checked: '主体资质已核验',
    location_checked: '经营地址已实地核验',
    performance_observed: '商业响应表现已追踪',
    expired: '核验已过期 — 需续期',
    suspended: '已暂停展示'
  },
  categories: {
    markets: '专业批发市场',
    hotels: '商务酒店与公寓',
    offices: '办公室与联合办公',
    restaurants: '餐饮与社区空间',
    freight: '国际货代与物流',
    sourcing: '采购代理与品控',
    interpreters: '商务翻译与陪同',
    business_services: '企业设立与商事服务'
  },
  requests: {
    ctaTitle: '提交精准 B2B 询盘',
    maxRecipientsNotice: '经您明确授权，询盘最多分发给 2 家已通过 KYB 核验的合作伙伴。',
    consentCheckbox: '本人授权 AfroLink 仅针对本次需求将已核验联系方式提供给最多 2 家匹配合作伙伴。',
    status_draft: '草稿',
    status_contact_verified: '联系方式已核验',
    status_consented: '已签署授权',
    status_qualified: '已审核通过',
    status_matched: '已匹配服务商',
    status_accepted: '服务商已接单',
    status_contacted: '已建立联系',
    status_quoted: '已发送报价',
    status_won: '已成交',
    status_lost: '未成交',
    status_expired: '已过期',
    status_cancelled: '已取消',
    status_invalid: '已作废'
  },
  legal: {
    mentionsTitle: '法律声明',
    privacyTitle: '隐私政策与个人信息保护（PIPL）',
    termsTitle: '用户服务条款',
    consentTitle: '授权偏好管理'
  }
};

const dictionaries: Partial<Record<SupportedLocale, TranslationDictionary>> = {
  fr: frMessages,
  en: enMessages,
  pt: ptMessages,
  'zh-CN': zhCnMessages
};

export function resolvePublicLocale(candidate: string | null | undefined): PublicLocale {
  if (candidate === 'en') return 'en';
  if (candidate === 'zh-CN' || candidate === 'zh' || candidate === 'zh-cn') return 'zh-CN';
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
