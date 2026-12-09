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
    tools: { profile: 'Mes infos', security: 'Sécurité', language: 'English', help: 'Aide', partner: 'Partenaire', legal: 'Vie privée' },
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
    tools: { profile: 'My details', security: 'Security', language: '中文', help: 'Help', partner: 'Partner', legal: 'Privacy' },
    phoneMissing: 'Add your phone number',
    signOut: 'Sign out'
  }
};

const zh: AppDictionary = {
  tabs: { home: '首页', guides: '指南', quote: '报价', saved: '收藏', me: '我的' },
  home: {
    search: '批发市场、货代、商务酒店…',
    searchCta: '搜索',
    popular: ['迦南服装城', '华强北', '乐从家具', '非洲货代'],
    quick: { verified: '已核验', open: '营业中', quote: '24h 报价', map: '行程' },
    more: '查看全部',
    forYou: '精选推荐',
    guide: '指南',
    askQuote: '提交报价需求'
  },
  tiles: {
    markets: '批发市场',
    freight: '国际货代',
    sourcing: '采购代理',
    interpreters: '商务翻译',
    hotels: '商务酒店',
    offices: '办公空间',
    restaurants: '餐饮',
    business_services: '商事服务',
    guides: '指南',
    trips: '采购行程'
  },
  guides: { title: '广东商贸实用指南', subtitle: '广东省 · 6 大商贸城市', all: '全广东', read: '阅读', empty: '暂无指南。' },
  me: {
    guest: '欢迎使用 AfroLink',
    guestHint: '登录以管理您的询盘与收藏',
    signIn: '登录',
    signUp: '注册账号',
    member: '会员',
    secured: '账号已保护',
    unsecured: '开启安全验证',
    stats: { favorites: '收藏', requests: '询盘', trips: '行程', reviews: '评价' },
    requests: '我的询盘',
    all: '全部',
    status: { open: '待处理', active: '进行中', done: '已完成', all: '全部' },
    tools: { profile: '个人资料', security: '账号安全', language: 'Français', help: '帮助', partner: '合作商', legal: '隐私合规' },
    phoneMissing: '请补充您的联系电话',
    signOut: '退出登录'
  }
};

export function getAppDictionary(locale: PublicLocale): AppDictionary {
  if (locale === 'zh-CN') return zh;
  return locale === 'en' ? en : fr;
}
