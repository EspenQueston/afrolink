/**
 * Guangdong Province Wholesale Market Sourcing Directory — 159 Markets across 6 cities
 * (Guangzhou, Foshan, Shenzhen, Dongguan, Zhongshan, Zhaoqing) + 11 high-yield routes
 * + Chinese naming keywords & search combinations.
 *
 * Shared cleanly by Server (@afrolink/database), Web (apps/web), and Mobile (apps/mobile).
 */

export type GuangdongCityKey =
  | 'guangzhou'
  | 'foshan'
  | 'shenzhen'
  | 'dongguan'
  | 'zhongshan'
  | 'zhaoqing';

export type MarketVisibility = 'High' | 'Medium' | 'Niche';
export type MarketSourceList = 'Core' | 'Added';

export type MarketSubCategoryKey =
  | 'apparel_textiles'
  | 'childrenswear_baby'
  | 'shoes_bags_leather'
  | 'jewellery_jade_watches'
  | 'beauty_personal_care'
  | 'toys_gifts_stationery'
  | 'general_merchandise'
  | 'food_tea_flowers'
  | 'electronics_computers'
  | 'auto_motorcycle'
  | 'furniture_building'
  | 'lighting'
  | 'hardware_machinery';

export interface GuangdongCityMeta {
  code: GuangdongCityKey;
  name: string;
  zhName: string;
  specialtyFr: string;
  specialtyEn: string;
  center: { lat: number; lng: number };
}

export const GUANGDONG_CITIES: readonly GuangdongCityMeta[] = [
  {
    code: 'guangzhou',
    name: 'Guangzhou',
    zhName: '广州',
    specialtyFr: 'Textile, maroquinerie, beauté, jouets, fret Afrique',
    specialtyEn: 'Apparel, leather, beauty, toys & Africa cargo hubs',
    center: { lat: 23.1291, lng: 113.2644 }
  },
  {
    code: 'foshan',
    name: 'Foshan',
    zhName: '佛山',
    specialtyFr: 'Mobilier Lecong, céramique, aluminium & électroménager',
    specialtyEn: 'Lecong furniture, ceramics, aluminium & appliances',
    center: { lat: 23.0218, lng: 113.1219 }
  },
  {
    code: 'shenzhen',
    name: 'Shenzhen',
    zhName: '深圳',
    specialtyFr: 'Électronique Huaqiangbei, smartphones & joaillerie Shuibei',
    specialtyEn: 'Huaqiangbei electronics, mobile devices & Shuibei jewellery',
    center: { lat: 22.5431, lng: 114.0579 }
  },
  {
    code: 'dongguan',
    name: 'Dongguan',
    zhName: '东莞',
    specialtyFr: 'Mode Humen, mobilier Houjie, moules & plastiques',
    specialtyEn: 'Humen fashion, Houjie furniture, tooling & plastics',
    center: { lat: 23.0207, lng: 113.7518 }
  },
  {
    code: 'zhongshan',
    name: 'Zhongshan',
    zhName: '中山',
    specialtyFr: 'Capitale du luminaire Guzhen, quincaillerie & textile Shaxi',
    specialtyEn: 'Guzhen lighting capital, hardware & Shaxi fabrics',
    center: { lat: 22.5176, lng: 113.3926 }
  },
  {
    code: 'zhaoqing',
    name: 'Zhaoqing',
    zhName: '肇庆',
    specialtyFr: 'Capitale de la sculpture sur jade Sihui',
    specialtyEn: 'Sihui jade carving & jadeite wholesale hub',
    center: { lat: 23.3324, lng: 112.7341 }
  }
] as const;

export const GUANGDONG_CITY_LABELS: Record<GuangdongCityKey, string> = {
  guangzhou: 'Guangzhou',
  foshan: 'Foshan',
  shenzhen: 'Shenzhen',
  dongguan: 'Dongguan',
  zhongshan: 'Zhongshan',
  zhaoqing: 'Zhaoqing'
};

export function formatCityLabel(cityCode: string): string {
  return GUANGDONG_CITY_LABELS[cityCode as GuangdongCityKey] ?? cityCode;
}

export interface MarketSubCategoryMeta {
  key: MarketSubCategoryKey;
  rawLabel: string;
  labelFr: string;
  labelEn: string;
  shortFr: string;
  shortEn: string;
  mediaCategory: string;
}

export const GUANGDONG_MARKET_CATEGORIES: readonly MarketSubCategoryMeta[] = [
  { key: 'apparel_textiles', rawLabel: 'Apparel & textiles', labelFr: 'Mode & Textiles', labelEn: 'Apparel & Textiles', shortFr: 'Mode & Tissus', shortEn: 'Apparel', mediaCategory: 'markets' },
  { key: 'furniture_building', rawLabel: 'Furniture & building materials', labelFr: 'Mobilier & Matériaux', labelEn: 'Furniture & Building', shortFr: 'Mobilier', shortEn: 'Furniture', mediaCategory: 'sourcing' },
  { key: 'electronics_computers', rawLabel: 'Electronics & computers', labelFr: 'Électronique & Tech', labelEn: 'Electronics & Tech', shortFr: 'Électronique', shortEn: 'Electronics', mediaCategory: 'offices' },
  { key: 'jewellery_jade_watches', rawLabel: 'Jewellery, jade & watches', labelFr: 'Bijoux, Jade & Montres', labelEn: 'Jewellery & Watches', shortFr: 'Bijoux & Jade', shortEn: 'Jewellery', mediaCategory: 'markets' },
  { key: 'shoes_bags_leather', rawLabel: 'Shoes, bags & leather', labelFr: 'Chaussures, Sacs & Cuir', labelEn: 'Shoes, Bags & Leather', shortFr: 'Cuir & Chaussures', shortEn: 'Shoes & Bags', mediaCategory: 'markets' },
  { key: 'food_tea_flowers', rawLabel: 'Food, tea, flowers & agricultural', labelFr: 'Thé, Fleurs & Alimentaire', labelEn: 'Food, Tea & Flowers', shortFr: 'Thé & Fleurs', shortEn: 'Food & Tea', mediaCategory: 'restaurants' },
  { key: 'general_merchandise', rawLabel: 'General merchandise & small commodities', labelFr: 'Bazar & Équipement Hôtel', labelEn: 'General & Hotel Supply', shortFr: 'Hôtellerie & Bazar', shortEn: 'General Goods', mediaCategory: 'hotels' },
  { key: 'toys_gifts_stationery', rawLabel: 'Toys, gifts & stationery', labelFr: 'Jouets, Cadeaux & Papeterie', labelEn: 'Toys, Gifts & Stationery', shortFr: 'Jouets & Cadeaux', shortEn: 'Toys & Gifts', mediaCategory: 'markets' },
  { key: 'beauty_personal_care', rawLabel: 'Beauty & personal care', labelFr: 'Beauté & Cosmétiques', labelEn: 'Beauty & Cosmetics', shortFr: 'Beauté', shortEn: 'Beauty', mediaCategory: 'business_services' },
  { key: 'lighting', rawLabel: 'Lighting', labelFr: 'Luminaire & LED (Guzhen)', labelEn: 'Lighting & LEDs', shortFr: 'Luminaires', shortEn: 'Lighting', mediaCategory: 'sourcing' },
  { key: 'auto_motorcycle', rawLabel: 'Auto & motorcycle parts', labelFr: 'Pièces Auto & Moto', labelEn: 'Auto & Moto Parts', shortFr: 'Pièces Auto', shortEn: 'Auto Parts', mediaCategory: 'freight' },
  { key: 'childrenswear_baby', rawLabel: 'Childrenswear & baby goods', labelFr: 'Enfant & Puériculture', labelEn: 'Childrenswear & Baby', shortFr: 'Enfant', shortEn: 'Kids & Baby', mediaCategory: 'markets' },
  { key: 'hardware_machinery', rawLabel: 'Hardware, machinery & industrial materials', labelFr: 'Quincaillerie & Machines', labelEn: 'Hardware & Machinery', shortFr: 'Industrie', shortEn: 'Hardware', mediaCategory: 'freight' }
] as const;

const RAW_TO_SUBCAT: Record<string, MarketSubCategoryKey> = Object.fromEntries(
  GUANGDONG_MARKET_CATEGORIES.map((c) => [c.rawLabel, c.key])
) as Record<string, MarketSubCategoryKey>;

/** Approximate WGS-84 district anchors across Guangdong Province so every market has a valid GPS pin. */
const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  'guangzhou:yuexiu': { lat: 23.1195, lng: 113.2555 },
  'guangzhou:liwan': { lat: 23.1145, lng: 113.2435 },
  'guangzhou:tianhe': { lat: 23.1538, lng: 113.3210 },
  'guangzhou:baiyun': { lat: 23.1680, lng: 113.2580 },
  'guangzhou:haizhu': { lat: 23.0928, lng: 113.2965 },
  'guangzhou:panyu': { lat: 23.0462, lng: 113.3145 },
  'guangzhou:zengcheng': { lat: 23.1285, lng: 113.6120 },
  'guangzhou:huadu': { lat: 23.4040, lng: 113.2203 },
  'foshan:shunde': { lat: 22.9564, lng: 113.0972 },
  'foshan:chancheng': { lat: 23.0095, lng: 113.0760 },
  'foshan:nanhai': { lat: 23.0810, lng: 113.1580 },
  'shenzhen:futian': { lat: 22.5465, lng: 114.0865 },
  'shenzhen:luohu': { lat: 22.5648, lng: 114.1292 },
  'shenzhen:longgang': { lat: 22.6050, lng: 114.1190 },
  'dongguan:humen': { lat: 22.8190, lng: 113.6710 },
  'dongguan:houjie': { lat: 22.9365, lng: 113.6725 },
  'dongguan:zhangmutou': { lat: 22.9055, lng: 114.0725 },
  'dongguan:changan': { lat: 22.8115, lng: 113.8020 },
  'dongguan:changping': { lat: 22.9765, lng: 113.9935 },
  'zhongshan:guzhen': { lat: 22.6165, lng: 113.1840 },
  'zhongshan:shaxi': { lat: 22.5210, lng: 113.3290 },
  'zhongshan:xiaolan': { lat: 22.6680, lng: 113.2440 },
  'zhaoqing:sihui': { lat: 23.3324, lng: 112.7341 }
};

type RawMarketTuple = readonly [
  num: number,
  rawCat: string,
  nameZh: string,
  nameEn: string,
  city: GuangdongCityKey,
  district: string,
  products: string,
  address: string,
  visibility: MarketVisibility,
  sourceList: MarketSourceList
];

const RAW_MARKETS: readonly RawMarketTuple[] = [
  [1, 'Apparel & textiles', '白马服装市场', 'Baima Clothing Market', 'guangzhou', 'Yuexiu', "Mid-to-high-end women's fashion", '16 Zhannan Rd, Yuexiu', 'High', 'Core'],
  [2, 'Apparel & textiles', '十三行服装批发市场', 'Shisanhang (Thirteen Hongs) Clothing Wholesale Market', 'guangzhou', 'Liwan', "Women's ready-to-wear, fast fashion", 'Shisanhang Rd, Liwan', 'High', 'Core'],
  [3, 'Apparel & textiles', '沙河服装批发市场', 'Shahe Clothing Wholesale Market', 'guangzhou', 'Tianhe', 'Budget apparel, online-seller stock', '1 Lianquan Rd, Shahe, Tianhe', 'High', 'Core'],
  [4, 'Apparel & textiles', '站西服装城', 'Zhanxi Garment City', 'guangzhou', 'Yuexiu', "Men's fashion, fashion wholesale", '57 Zhanxi Rd, Yuexiu', 'High', 'Core'],
  [5, 'Apparel & textiles', '红棉国际时装城', 'Hongmian (Red Kapok) International Fashion City', 'guangzhou', 'Yuexiu', "Women's fashion, design-led apparel", '184 Huanshi West Rd, Yuexiu', 'High', 'Core'],
  [6, 'Apparel & textiles', '流花服装批发市场', 'Liuhua Clothing Wholesale Market', 'guangzhou', 'Yuexiu', 'Garments, export fashion', 'Zhanqian Rd / Liuhua area, Yuexiu', 'Medium', 'Core'],
  [7, 'Apparel & textiles', '天马服装批发市场', 'Tianma Clothing Wholesale Market', 'guangzhou', 'Yuexiu', 'Fashion garments', '168 Huanshi West Rd, Yuexiu', 'Medium', 'Core'],
  [8, 'Apparel & textiles', '世贸服装城', 'Shimao (World Trade) Garment City', 'guangzhou', 'Yuexiu', "Fashion, women's apparel", 'Zhanqian Rd, Yuexiu', 'Medium', 'Core'],
  [9, 'Apparel & textiles', '金马服装交易城', 'Jinma Garment Trading City', 'guangzhou', 'Yuexiu', 'Budget fashion, trend apparel', 'Zhanqian Rd, Yuexiu', 'Medium', 'Core'],
  [10, 'Apparel & textiles', '新大地服装城', 'Xindadi Garment City', 'guangzhou', 'Yuexiu', "Casualwear, women's garments", 'Zhanqian Rd, Yuexiu', 'Medium', 'Core'],
  [11, 'Apparel & textiles', '地一大道服装批发市场', 'Diyi Avenue Underground Clothing Market', 'guangzhou', 'Yuexiu', 'Menswear, childrenswear, small commodities', 'Zhanqian Rd underground area, Yuexiu', 'Medium', 'Core'],
  [12, 'Apparel & textiles', 'U:US服装城', 'U:US Fashion City', 'guangzhou', 'Yuexiu', "Korean-style women's fashion", 'Zhanxi Rd, Yuexiu', 'High', 'Core'],
  [13, 'Apparel & textiles', '壹马服装广场', 'Yima Fashion Plaza', 'guangzhou', 'Yuexiu', "Women's fashion, trend apparel", 'Zhanqian Rd area, Yuexiu', 'Medium', 'Added'],
  [14, 'Apparel & textiles', '汇美服装批发市场', 'Huimei Clothing Wholesale Market', 'guangzhou', 'Yuexiu', "Women's fashion", 'Zhannan Rd area, Yuexiu', 'Medium', 'Added'],
  [15, 'Apparel & textiles', '新星服装城', 'Xinxing Garment City', 'guangzhou', 'Yuexiu', 'Fashion garments', 'Zhanqian Rd area, Yuexiu', 'Niche', 'Added'],
  [16, 'Apparel & textiles', '红棉步步高时装广场', 'Hongmian Bubugao Fashion Plaza', 'guangzhou', 'Yuexiu', 'Fashion garments', 'Huanshi West Rd area, Yuexiu', 'Niche', 'Added'],
  [17, 'Apparel & textiles', '新塘国际牛仔城', 'Xintang International Jeans City', 'guangzhou', 'Zengcheng', 'Jeans, denim garments', 'Xintang, Zengcheng', 'High', 'Core'],
  [18, 'Apparel & textiles', '江南婚纱街', 'Jiangnan Wedding Dress Street', 'guangzhou', 'Haizhu', 'Wedding dresses, accessories', 'Jiangnan Ave North, Haizhu', 'High', 'Core'],
  [19, 'Apparel & textiles', '广大服装商贸城', 'Guangda Garment Trade City', 'guangzhou', 'Baiyun', 'Surplus / stock-lot apparel, denim, childrenswear', '8 Shitan West Rd, Shijing, Baiyun', 'High', 'Added'],
  [20, 'Apparel & textiles', '国大服装城', 'Guoda Garment City', 'guangzhou', 'Baiyun', 'Stock-lot and export-surplus clothing', 'Shijing, Baiyun', 'Medium', 'Added'],
  [21, 'Apparel & textiles', '庆丰纺织服装市场', 'Qingfeng Textile & Garment Market', 'guangzhou', 'Baiyun', 'Garments, textiles, stock lots', 'Shijing, Baiyun', 'Medium', 'Added'],
  [22, 'Apparel & textiles', '广州国际轻纺城（中大）', 'Guangzhou International Textile City (Zhongda)', 'guangzhou', 'Haizhu', 'Fabric, linings, garment trims', '144 Xingang West Rd, Haizhu', 'High', 'Core'],
  [23, 'Apparel & textiles', '中大九洲轻纺广场', 'Zhongda Jiuzhou Textile Plaza', 'guangzhou', 'Haizhu', 'Printed fabrics, apparel textiles', '233 Ruikang Rd, Haizhu', 'Medium', 'Core'],
  [24, 'Apparel & textiles', '长江（中国）轻纺城', 'Changjiang (China) Textile City', 'guangzhou', 'Haizhu', 'Fabrics, textile accessories', 'Ruikang Rd / Zhongda area, Haizhu', 'Medium', 'Core'],
  [25, 'Apparel & textiles', '珠江国际纺织城', 'Pearl River International Textile City', 'guangzhou', 'Haizhu', 'Fabrics and fashion accessories', 'Yijing Rd, Haizhu', 'Medium', 'Core'],
  [26, 'Apparel & textiles', '海印布匹总汇', 'Haiyin Fabric Market', 'guangzhou', 'Haizhu', 'Fabrics, curtain material', 'Dongxiaonan Rd area, Haizhu', 'Medium', 'Core'],
  [27, 'Apparel & textiles', '广州国际轻纺城辅料区', 'Guangzhou International Textile City - Trims Zone', 'guangzhou', 'Haizhu', 'Buttons, zippers, labels, trims', 'Xingang West Rd, Haizhu', 'Medium', 'Core'],
  [28, 'Apparel & textiles', '天雄纺织城', 'Tianxiong Textile City', 'guangzhou', 'Haizhu', 'Fashion fabrics, home textiles', 'Zhongda / Ruikang Rd area, Haizhu', 'Niche', 'Added'],
  [29, 'Apparel & textiles', '光复南布料市场', 'Guangfu South Fabric Market', 'guangzhou', 'Liwan', 'Dress fabrics, costume and stage material', 'Guangfu South Rd, Liwan', 'Niche', 'Added'],
  [30, 'Apparel & textiles', '虎门富民服装批发市场', 'Humen Fumin Fashion Wholesale Market', 'dongguan', 'Humen', 'Fashion apparel', 'Humen Town, Dongguan', 'High', 'Core'],
  [31, 'Apparel & textiles', '虎门黄河时装城', 'Humen Huanghe Fashion City', 'dongguan', 'Humen', "Fashion, women's clothing", 'Humen Town, Dongguan', 'High', 'Core'],
  [32, 'Apparel & textiles', '虎门大莹东方国际服装商贸城', 'Humen Daying Oriental International Garment Trade City', 'dongguan', 'Humen', 'Garments, fashion wholesale', 'Humen Town, Dongguan', 'Medium', 'Core'],
  [33, 'Apparel & textiles', '中山沙溪布匹市场', 'Zhongshan Shaxi Fabric Market', 'zhongshan', 'Shaxi', 'Textile, garment fabric', 'Shaxi Town, Zhongshan', 'Medium', 'Core'],
  [34, 'Childrenswear & baby goods', '荔湖大厦中八童装妇婴用品广场', 'Lihu Building Zhongba Childrenswear & Maternity Plaza', 'guangzhou', 'Liwan', 'Childrenswear, maternity and baby goods', 'Zhongshan 8th Rd (opposite the bus terminus), Liwan', 'Medium', 'Added'],
  [35, 'Childrenswear & baby goods', '富力儿童世界', "R&F Children's World", 'guangzhou', 'Liwan', "Childrenswear, kids' products, baby goods", 'Zhongshan 8th Rd, Liwan', 'Medium', 'Added'],
  [36, 'Childrenswear & baby goods', '南天童装妇婴用品商贸城', 'Nantian Childrenswear & Maternity Trade City', 'guangzhou', 'Liwan', 'Higher-grade childrenswear, maternity goods', 'Zhongshan 8th Rd, Liwan', 'Medium', 'Added'],
  [37, 'Childrenswear & baby goods', '卓荣外贸儿童百货批发城', "Zhuorong Export Children's Goods Wholesale City", 'guangzhou', 'Liwan', "Export-surplus childrenswear, kids' toys", 'Zhongshan 8th Rd, Liwan', 'Niche', 'Added'],
  [38, 'Shoes, bags & leather', '步云天地鞋城', 'Buyun Tiandi Shoes City', 'guangzhou', 'Liwan', 'Footwear', '28 Zhanxi Rd, Liwan', 'High', 'Core'],
  [39, 'Shoes, bags & leather', '大都市鞋城', 'Metropolis Shoes City', 'guangzhou', 'Yuexiu', 'Fashion shoes, in-stock footwear', 'Jiefang South Rd / Zhanxi Rd, Yuexiu', 'Medium', 'Core'],
  [40, 'Shoes, bags & leather', '欧陆鞋城', 'Oulu (Continental) Shoes City', 'guangzhou', 'Yuexiu', "Women's shoes", 'Zhanxi Rd, Yuexiu', 'Medium', 'Core'],
  [41, 'Shoes, bags & leather', '大新路鞋业街', 'Daxin Rd Footwear Street', 'guangzhou', 'Yuexiu', 'In-stock footwear, seasonal shoes', 'Daxin Rd, Yuexiu', 'Niche', 'Added'],
  [42, 'Shoes, bags & leather', '新濠畔鞋材皮革五金批发广场', 'Xinhaopan Shoe Materials, Leather & Hardware Plaza', 'guangzhou', 'Yuexiu', 'Shoe materials, leather, hardware', '190 Huanshi West Rd, Yuexiu', 'Medium', 'Core'],
  [43, 'Shoes, bags & leather', '万通鞋业鞋材市场', 'Wantong Footwear & Shoe Materials Market', 'guangzhou', 'Yuexiu', 'Shoe materials, soles, components', '135 Huanshi West Rd, Yuexiu', 'Niche', 'Added'],
  [44, 'Shoes, bags & leather', '广大外贸鞋业商贸城', 'Guangda Export Footwear Trade City', 'guangzhou', 'Baiyun', 'Export-style shoes', 'Shijing / Fenggang area, Baiyun', 'High', 'Core'],
  [45, 'Shoes, bags & leather', '环球国际商贸中心', 'Global International Trade Center', 'guangzhou', 'Yuexiu', 'Shoes, apparel, bags', 'Zhanxi Rd, Yuexiu', 'Medium', 'Core'],
  [46, 'Shoes, bags & leather', '白云世界皮具贸易中心', 'Baiyun World Leather Trading Center', 'guangzhou', 'Baiyun', 'Leather bags, luggage', '1356-1358 Jiefang North Rd, Baiyun', 'High', 'Core'],
  [47, 'Shoes, bags & leather', '中港皮具商贸城', 'Zhonggang Leather Goods Trade City', 'guangzhou', 'Baiyun', 'Handbags, wallets, luggage (mid-to-high end)', '11-21 Sanyuanli Ave, Baiyun', 'High', 'Core'],
  [48, 'Shoes, bags & leather', '桂花楼皮具城', 'Guihualou Leather Goods City', 'guangzhou', 'Baiyun', 'Bags and leather accessories', 'Guihuagang, Baiyun', 'Medium', 'Core'],
  [49, 'Shoes, bags & leather', '金亿皮具广场', 'Jinyi Leather Goods Plaza', 'guangzhou', 'Baiyun', 'Handbags, backpacks, wallets', '1453 Jiefang North Rd, Baiyun', 'High', 'Core'],
  [50, 'Shoes, bags & leather', '白云皮具城', 'Baiyun Leather Goods City', 'guangzhou', 'Baiyun', 'Leather bags and accessories', 'Guihuagang, Baiyun', 'Medium', 'Core'],
  [51, 'Shoes, bags & leather', '梓元岗皮具城', 'Ziyuangang Leather Goods City', 'guangzhou', 'Baiyun', 'Luggage, travel bags', 'Ziyuangang Rd, Baiyun', 'Medium', 'Core'],
  [52, 'Jewellery, jade & watches', '站西钟表城', 'Zhanxi Watch City', 'guangzhou', 'Yuexiu', 'Watches, clocks, watch parts', '65 Zhanxi Rd, Yuexiu', 'High', 'Core'],
  [53, 'Jewellery, jade & watches', '南方钟表交易中心', 'Southern Watch Trading Center', 'guangzhou', 'Yuexiu', 'Watches, clocks and movements', '145 Huanshi West Rd (rear block), Yuexiu', 'Niche', 'Added'],
  [54, 'Jewellery, jade & watches', '广州眼镜城', 'Guangzhou Glasses City', 'guangzhou', 'Yuexiu', 'Optical frames, sunglasses', '260 Renmin Middle Rd, Yuexiu', 'Medium', 'Core'],
  [55, 'Jewellery, jade & watches', '泰康饰品城', 'Taikang Jewelry & Accessories City', 'guangzhou', 'Yuexiu', 'Fashion jewelry, hair accessories', '111 Taikang Rd, Yuexiu', 'High', 'Core'],
  [56, 'Jewellery, jade & watches', '荔湾广场', 'Liwan Plaza', 'guangzhou', 'Liwan', 'Jade, pearls, crystal, beads', '9 Dexing Rd, Liwan', 'High', 'Core'],
  [57, 'Jewellery, jade & watches', '华林国际玉器城', 'Hualin International Jade City', 'guangzhou', 'Liwan', 'Jadeite, jewellery, crystal, Buddhist items (halls A-E)', '301 Kangwang Middle Rd, Liwan', 'Medium', 'Added'],
  [58, 'Jewellery, jade & watches', '华林玉器街', 'Hualin Jade Street', 'guangzhou', 'Liwan', 'Jade wholesale and retail shophouses', 'Xilai Zhengjie / Hualinsi area, Liwan', 'Medium', 'Added'],
  [59, 'Jewellery, jade & watches', '长寿路玉器街', 'Changshou Rd Jade Street', 'guangzhou', 'Liwan', 'Jade, jadeite, jewellery', 'Changshou West Rd, Liwan', 'Medium', 'Added'],
  [60, 'Jewellery, jade & watches', '源胜陶瓷玉石工艺街', 'Yuansheng Ceramics & Jade Craft Street', 'guangzhou', 'Liwan', 'Ceramics, jade carving, curios, antiques', 'Yuansheng St (Kangwang Rd - Wenchang North Rd), Liwan', 'Niche', 'Added'],
  [61, 'Jewellery, jade & watches', '水贝国际珠宝交易中心', 'Shuibei International Jewellery Trading Centre', 'shenzhen', 'Luohu', 'Gold, diamonds, coloured stones, finished jewellery', 'Beili North Rd, Shuibei, Luohu', 'High', 'Added'],
  [62, 'Jewellery, jade & watches', '万山珠宝城', 'Wanshan Jewellery City', 'shenzhen', 'Luohu', 'Gold, jadeite, coloured gemstones', '42 Tianbei 4th Rd, Luohu', 'Medium', 'Added'],
  [63, 'Jewellery, jade & watches', '金展珠宝广场', 'Jinzhan Jewellery Plaza', 'shenzhen', 'Luohu', 'Jewellery wholesale, drop-shipping friendly', 'Shuibei 1st Rd, Luohu', 'Medium', 'Added'],
  [64, 'Jewellery, jade & watches', '三联水晶玉石文化村', 'Sanlian Crystal & Jade Culture Village', 'shenzhen', 'Longgang', 'Crystal, jade, raw stone, carving', 'Buji, Longgang', 'Niche', 'Added'],
  [65, 'Jewellery, jade & watches', '平洲玉器街', 'Pingzhou Jade Street', 'foshan', 'Nanhai', 'Jade bangles, rough jadeite, gambling stone', "Yong'an Rd, Guicheng, Nanhai", 'Medium', 'Added'],
  [66, 'Jewellery, jade & watches', '四会玉器城', 'Sihui Jade City', 'zhaoqing', 'Sihui', 'Jade carving, pendants, wholesale jadeite', 'Sihui, Zhaoqing', 'Medium', 'Added'],
  [67, 'Beauty & personal care', '广州兴发广场', 'Xingfa Plaza', 'guangzhou', 'Baiyun', 'Cosmetics, beauty wholesale', '138 Xingfa North Rd, Baiyun', 'High', 'Core'],
  [68, 'Beauty & personal care', '广州美博城', 'Guangzhou Meibo (Beauty Expo) City', 'guangzhou', 'Baiyun', 'Cosmetics packaging, wigs, salon equipment', '121 Guangyuan West Rd, Baiyun', 'High', 'Core'],
  [69, 'Beauty & personal care', '怡发广场', 'Yifa Plaza', 'guangzhou', 'Baiyun', 'Cosmetics, personal care', 'Xingfa Rd, Baiyun', 'Medium', 'Core'],
  [70, 'Beauty & personal care', '广州国际美博城', 'Guangzhou International Beauty Expo City', 'guangzhou', 'Baiyun', 'Beauty products, salon supplies', 'Guangyuan West Rd, Baiyun', 'Medium', 'Core'],
  [71, 'Beauty & personal care', '白云美湾广场', 'Baiyun Meiwan Plaza', 'guangzhou', 'Baiyun', 'Beauty, wigs, cosmetics', 'Ziyuangang / Sanyuanli, Baiyun', 'Medium', 'Core'],
  [72, 'Beauty & personal care', '广州美妆城', 'Guangzhou Cosmetics City', 'guangzhou', 'Baiyun', 'Makeup, beauty tools, packaging', 'Xingfa Rd area, Baiyun', 'Medium', 'Core'],
  [73, 'Toys, gifts & stationery', '中港玩具精品城', 'Zhonggang Toys & Gifts City', 'guangzhou', 'Yuexiu', 'Toys, novelty products', '399 Yide West Rd, Yuexiu', 'High', 'Core'],
  [74, 'Toys, gifts & stationery', '万菱广场', 'Onelink (Wanling) Plaza', 'guangzhou', 'Yuexiu', 'Toys, gifts, home decor', '39 Jiefang South Rd, Yuexiu', 'High', 'Core'],
  [75, 'Toys, gifts & stationery', '一德国际玩具文具精品广场', 'Yide International Toys & Stationery Plaza', 'guangzhou', 'Yuexiu', 'Toys, stationery, gifts', 'Yide Rd, Yuexiu', 'High', 'Core'],
  [76, 'Toys, gifts & stationery', '海珠广场玩具礼品区', 'Haizhu Square Toys & Gifts Zone', 'guangzhou', 'Yuexiu', 'Party goods, gifts, seasonal decor', 'Yide Rd / Haizhu Square, Yuexiu', 'Medium', 'Core'],
  [77, 'Toys, gifts & stationery', '朗能文具精品批发市场', 'Langneng Stationery & Gifts Wholesale Market', 'guangzhou', 'Yuexiu', 'Stationery, gifts, accessories', 'Yide Rd area, Yuexiu', 'Niche', 'Added'],
  [78, 'Toys, gifts & stationery', '朝阳文化用品批发市场', 'Chaoyang Cultural & Office Supplies Market', 'guangzhou', 'Yuexiu', 'Stationery, office and school supplies', 'Yide Rd area, Yuexiu', 'Niche', 'Added'],
  [79, 'Toys, gifts & stationery', '文德路画品工艺街', 'Wende Rd Art & Framing Street', 'guangzhou', 'Yuexiu', 'Paintings, frames, calligraphy, craft goods', 'Wende Rd, Yuexiu', 'Niche', 'Added'],
  [80, 'General merchandise & small commodities', '南泰百货食品批发中心', 'Nantai General Merchandise & Food Wholesale Center', 'guangzhou', 'Haizhu', 'Household goods, tableware, baking supplies', '168 Nantai Rd, Haizhu', 'Medium', 'Core'],
  [81, 'General merchandise & small commodities', '南天国际酒店用品批发市场', 'Nantian International Hotel Supplies Market', 'guangzhou', 'Haizhu', 'Tableware, cleaning, bedding, kitchen supplies', 'South Guangzhou Ave / Luoxi Bridge, Haizhu', 'High', 'Core'],
  [82, 'General merchandise & small commodities', '沙溪国际酒店用品城', 'Shaxi International Hotel Supplies City', 'guangzhou', 'Panyu', 'Commercial kitchen, hotel and restaurant supplies', '11 Shaxi Ave, Panyu', 'High', 'Core'],
  [83, 'General merchandise & small commodities', '三元里小商品批发市场', 'Sanyuanli Small Commodities Market', 'guangzhou', 'Baiyun', 'Small commodities, accessories, small hardware', 'Guihuagang / Ziyuangang, Baiyun', 'Niche', 'Added'],
  [84, 'General merchandise & small commodities', '状元坊小商品专业街', 'Zhuangyuanfang Small Commodities Street', 'guangzhou', 'Liwan', 'Accessories, novelties, small goods', 'Zhuangyuanfang, Renmin South Rd, Liwan', 'Medium', 'Added'],
  [85, 'General merchandise & small commodities', '北京路小商品批发街', 'Beijing Rd Small Commodities Street', 'guangzhou', 'Yuexiu', 'Accessories, small household goods', 'Beijing Rd back street, Yuexiu', 'Niche', 'Added'],
  [86, 'General merchandise & small commodities', '天河长运小商品批发市场', 'Tianhe Changyun Small Commodities Market', 'guangzhou', 'Tianhe', 'Small commodities, fashion, general goods', 'Lianquan Rd, Shahe, Tianhe', 'Niche', 'Added'],
  [87, 'General merchandise & small commodities', '一德西胶袋批发街', 'Yide West Plastic Bag & Packaging Street', 'guangzhou', 'Yuexiu', 'Plastic bags, packaging materials', 'Yide West Rd, Yuexiu', 'Niche', 'Added'],
  [88, 'General merchandise & small commodities', '广东南国小商品城', 'Guangdong Nanguo Small Commodities City', 'foshan', 'Nanhai', 'Daily goods, hotel supplies, stationery, hardware, appliances', 'Huangqi / Dali, Nanhai (Guangzhou-Foshan border)', 'Medium', 'Added'],
  [89, 'General merchandise & small commodities', '罗湖商业城', 'Luohu Commercial City', 'shenzhen', 'Luohu', 'Tailoring, bags, accessories, general goods', 'Luohu Port, Luohu', 'Medium', 'Added'],
  [90, 'Food, tea, flowers & agricultural', '黄沙水产交易市场', 'Huangsha Aquatic Products Market', 'guangzhou', 'Liwan', 'Seafood, live fish, dried goods, foodservice supply', 'Huangsha area, Liwan', 'High', 'Core'],
  [91, 'Food, tea, flowers & agricultural', '清平中药材专业市场', 'Qingping Chinese Medicine Market', 'guangzhou', 'Liwan', 'Chinese herbs, dried food, medical and health products', 'Qingping Rd, Liwan', 'Medium', 'Core'],
  [92, 'Food, tea, flowers & agricultural', '江南果菜批发市场', 'Jiangnan Fruit & Vegetable Wholesale Market', 'guangzhou', 'Baiyun', 'Fruit, vegetables, imported produce distribution', 'Zengcha Rd, Baiyun', 'Medium', 'Core'],
  [93, 'Food, tea, flowers & agricultural', '一德路海味干货市场', 'Yide Rd Dried Seafood & Groceries Market', 'guangzhou', 'Yuexiu', 'Dried seafood, nuts, dried goods, groceries', '356 Yide Rd, Yuexiu', 'Medium', 'Added'],
  [94, 'Food, tea, flowers & agricultural', '南方茶叶市场（南方茶叶总汇）', 'Southern Tea Market (Fangcun)', 'guangzhou', 'Liwan', 'Tea, teaware, tea craft goods - largest tea hub in China', 'Dongqishi Rd, Fangcun, Liwan', 'Medium', 'Added'],
  [95, 'Food, tea, flowers & agricultural', '芳村茶叶城', 'Fangcun Tea City', 'guangzhou', 'Liwan', 'Tea wholesale, teaware', '508 Fangcun Ave Middle, Liwan', 'Medium', 'Added'],
  [96, 'Food, tea, flowers & agricultural', '广东茶叶交易市场', 'Guangdong Tea Trading Market', 'guangzhou', 'Liwan', 'Tea trading, bulk tea', '6 Taipingyue, Fangcun, Liwan', 'Niche', 'Added'],
  [97, 'Food, tea, flowers & agricultural', '岭南花卉市场', 'Lingnan Flower Market', 'guangzhou', 'Liwan', 'Cut flowers, potted plants, dried and preserved flowers, floral supplies', 'Fangcun (Wuyanqiao West area), Liwan', 'Medium', 'Added'],
  [98, 'Food, tea, flowers & agricultural', '芳村花鸟鱼虫新世界（百艺城）', 'Fangcun Flower, Bird, Fish & Insect New World', 'guangzhou', 'Liwan', 'Aquarium trade, pets, rosewood, crafts, home decor', 'Longxi Ave, Fangcun, Liwan', 'Medium', 'Added'],
  [99, 'Food, tea, flowers & agricultural', '广州花卉博览园', 'Guangzhou Flower Expo Park', 'guangzhou', 'Liwan', 'Flowers, plants, landscaping supplies', 'Longxi Ave, Liwan', 'Niche', 'Added'],
  [100, 'Food, tea, flowers & agricultural', '广州花卉之都', 'Guangzhou Flower Capital', 'guangzhou', 'Huadu', 'Flowers, nursery plants, landscaping', 'Huadu District', 'Niche', 'Added'],
  [101, 'Electronics & computers', '新亚洲国际电子科技城', 'New Asia International Electronics Technology City', 'guangzhou', 'Liwan', 'Phone accessories, electronics', "55 Xidi'erma Rd, Liwan", 'High', 'Core'],
  [102, 'Electronics & computers', '海印电器总汇', 'Haiyin Electrical Appliances Market', 'guangzhou', 'Yuexiu', 'Consumer electronics, appliances', 'Dashatou Rd, Yuexiu', 'Medium', 'Core'],
  [103, 'Electronics & computers', '太平洋数码广场', 'Pacific Digital Plaza', 'guangzhou', 'Tianhe', 'Computers, digital accessories', '502 Tianhe Rd, Tianhe', 'Medium', 'Core'],
  [104, 'Electronics & computers', '太平洋电脑城', 'Pacific Computer City', 'guangzhou', 'Tianhe', 'Computers, components, peripherals', '560 Tianhe Rd, Gangding, Tianhe', 'Medium', 'Added'],
  [105, 'Electronics & computers', '南方电脑城', 'Southern Computer City', 'guangzhou', 'Tianhe', 'Computers, components', '518 Tianhe Rd, Tianhe', 'Niche', 'Added'],
  [106, 'Electronics & computers', '广州电脑城（东城）', 'Guangzhou Computer City (East)', 'guangzhou', 'Tianhe', 'Computers, peripherals', '102 Tianhe East Rd, Tianhe', 'Niche', 'Added'],
  [107, 'Electronics & computers', '中六电脑城', 'Zhongliu Computer City', 'guangzhou', 'Yuexiu', 'Computers, parts, second-hand equipment', 'Zhongshan 6th Rd, Yuexiu', 'Niche', 'Added'],
  [108, 'Electronics & computers', '惠福电子广场', 'Huifu Electronics Plaza', 'guangzhou', 'Yuexiu', 'Electronic components, parts', '240 Huifu West Rd, Yuexiu', 'Niche', 'Added'],
  [109, 'Electronics & computers', '越秀恒和电子城', 'Yuexiu Henghe Electronics City', 'guangzhou', 'Yuexiu', 'Electronic components, parts', '293 Huifu Rd, Yuexiu', 'Niche', 'Added'],
  [110, 'Electronics & computers', '凌海电子商场', 'Linghai Electronics Market', 'guangzhou', 'Yuexiu', 'Electronic components, parts', '60 Mishi Rd, Yuexiu', 'Niche', 'Added'],
  [111, 'Electronics & computers', '陶街电子街', 'Taojie Electronics Street', 'guangzhou', 'Yuexiu', 'Second-hand electronics, audio, parts', 'Taojie, Zhongshan 6th Rd, Yuexiu', 'Niche', 'Added'],
  [112, 'Electronics & computers', '大沙头旧货交易市场', 'Dashatou Second-hand Trading Market', 'guangzhou', 'Yuexiu', 'Second-hand electronics, cameras, instruments', 'Dashatou, Yuexiu', 'Medium', 'Added'],
  [113, 'Electronics & computers', '赛格电子市场', 'SEG Electronics Market', 'shenzhen', 'Futian', 'Components, tools, consumer electronics', '1002 Huaqiang North Rd, Futian', 'High', 'Core'],
  [114, 'Electronics & computers', '华强电子世界', 'Huaqiang Electronics World', 'shenzhen', 'Futian', 'Components, ICs, modules, electronics', '1007-1015 Huaqiang North Rd, Futian', 'High', 'Core'],
  [115, 'Electronics & computers', '远望数码商城', 'Yuanwang Digital Mall', 'shenzhen', 'Futian', 'Phones, mobile devices, accessories', '2006 Huaqiang North Rd, Futian', 'High', 'Core'],
  [116, 'Electronics & computers', '通天地通讯市场', 'Tongtiandi Communications Market', 'shenzhen', 'Futian', 'Phone parts, repair equipment', 'Huaqiang North Rd area, Futian', 'High', 'Core'],
  [117, 'Electronics & computers', '明发商业广场', 'Mingfa Commercial Plaza', 'shenzhen', 'Futian', 'Digital products, electronics', 'Huaqiang North Rd area, Futian', 'Medium', 'Core'],
  [118, 'Electronics & computers', '华强广场', 'Huaqiang Plaza', 'shenzhen', 'Futian', 'Computer parts, peripherals, devices', '1019 Huaqiang North Rd, Futian', 'High', 'Core'],
  [119, 'Electronics & computers', '新亚洲电子市场（深圳）', 'New Asia Electronics Market (Shenzhen)', 'shenzhen', 'Futian', 'Components and electronic parts', 'Zhonghang Rd, Futian', 'Medium', 'Core'],
  [120, 'Electronics & computers', '樟木头电子城', 'Zhangmutou Electronics City', 'dongguan', 'Zhangmutou', 'Electronics, components, accessories', 'Zhangmutou Town, Dongguan', 'Medium', 'Core'],
  [121, 'Auto & motorcycle parts', '广东永福国际汽车用品城', 'Guangdong Yongfu International Auto Accessories City', 'guangzhou', 'Tianhe', 'Auto accessories, detailing, car electronics', '48 Yongfu Rd, Tianhe', 'High', 'Core'],
  [122, 'Auto & motorcycle parts', '新广从汽配交易市场', 'Xin Guangcong Auto Parts Market', 'guangzhou', 'Baiyun', 'Automotive parts', '113 Baiyun Ave North, Baiyun', 'Medium', 'Core'],
  [123, 'Auto & motorcycle parts', '陈田湛隆汽配城', 'Chentian Zhanlong Auto Parts City', 'guangzhou', 'Baiyun', 'Used and replacement auto parts', 'Baiyun Ave North / Chentian, Baiyun', 'High', 'Core'],
  [124, 'Auto & motorcycle parts', '广州白云摩配市场', 'Baiyun Motorcycle Parts Market', 'guangzhou', 'Baiyun', 'Motorcycle parts and accessories', 'Zengcha Rd area, Baiyun', 'Medium', 'Core'],
  [125, 'Auto & motorcycle parts', '华南国际汽配城', 'South China International Auto Parts City', 'guangzhou', 'Tianhe', 'Auto parts, repair equipment', 'Yongfu Rd area, Tianhe', 'Medium', 'Core'],
  [126, 'Furniture & building materials', '车陂建材市场', 'Chebei Building Materials Market', 'guangzhou', 'Tianhe', 'Paint, hardware, tiles, sanitary ware, doors, boards', '68 Chebei Rd, Tianhe', 'Niche', 'Added'],
  [127, 'Furniture & building materials', '安华装饰材料城', 'Anhua Decorative Materials City', 'guangzhou', 'Baiyun', 'Decorative materials, tiles, sanitary ware, hardware', '808 Huangshi East Rd, Baiyun', 'Niche', 'Added'],
  [128, 'Furniture & building materials', '飞马装饰总汇', 'Feima Decoration Centre', 'guangzhou', 'Baiyun', 'Cabinets, bathroom, ceramics, flooring, curtains', '268 Huangshi West Rd, Baiyun', 'Niche', 'Added'],
  [129, 'Furniture & building materials', '十全十美国际装饰材料城', 'Shiquan Shimei International Decorative Materials City', 'guangzhou', 'Baiyun', 'Decorative and building materials', 'Huangshi Rd area, Baiyun', 'Niche', 'Added'],
  [130, 'Furniture & building materials', '南岸装饰材料专业街', "Nan'an Decorative Materials Street", 'guangzhou', 'Liwan', 'Decorative materials, ceramics, hardware, lighting', "Nan'an Rd, Liwan", 'Niche', 'Added'],
  [131, 'Furniture & building materials', '乐从家具城', 'Lecong Furniture City', 'foshan', 'Shunde', 'Home, office, hotel furniture', 'Lecong, Shunde', 'High', 'Core'],
  [132, 'Furniture & building materials', '罗浮宫国际家具博览中心', 'Louvre International Furniture Expo Center', 'foshan', 'Shunde', 'Premium furniture, interiors', 'Lecong Ave, Shunde', 'High', 'Core'],
  [133, 'Furniture & building materials', '顺联家具城北区', 'Shunlian Furniture City (North)', 'foshan', 'Shunde', 'Home furniture', 'Lecong, Shunde', 'High', 'Core'],
  [134, 'Furniture & building materials', '顺联家具城南区', 'Shunlian Furniture City (South)', 'foshan', 'Shunde', 'Furniture, decor', 'Lecong, Shunde', 'High', 'Core'],
  [135, 'Furniture & building materials', '皇朝家私城', 'Royal Furniture City', 'foshan', 'Shunde', 'Residential furniture', 'Lecong, Shunde', 'Medium', 'Core'],
  [136, 'Furniture & building materials', '龙江家具材料市场', 'Longjiang Furniture Materials Market', 'foshan', 'Shunde', 'Furniture materials, fittings, upholstery', 'Longjiang, Shunde', 'Medium', 'Core'],
  [137, 'Furniture & building materials', '华艺装饰材料市场', 'Huayi Decorative Materials Market', 'foshan', 'Shunde', 'Decorative materials', 'Lecong / Longjiang area, Shunde', 'Medium', 'Core'],
  [138, 'Furniture & building materials', '佛山国际家居博览城', 'Foshan International Home Furnishing Expo City', 'foshan', 'Shunde', 'Furniture, home furnishings', 'Lecong, Shunde', 'Medium', 'Core'],
  [139, 'Furniture & building materials', '中国陶瓷城', 'China Ceramics City', 'foshan', 'Chancheng', 'Tiles, sanitary ware, architectural ceramics', 'Jihua 4th Rd, Chancheng', 'High', 'Core'],
  [140, 'Furniture & building materials', '华夏陶瓷博览城', 'Huaxia Ceramics Expo City', 'foshan', 'Chancheng', 'Tiles, ceramics, bathroom products', 'Nanzhuang, Chancheng', 'High', 'Core'],
  [141, 'Furniture & building materials', '南庄华夏陶瓷城', 'Nanzhuang Huaxia Ceramics City', 'foshan', 'Chancheng', 'Building ceramics', 'Nanzhuang Ave, Chancheng', 'High', 'Core'],
  [142, 'Furniture & building materials', '石湾陶瓷建材市场', 'Shiwan Ceramics & Building Materials Market', 'foshan', 'Chancheng', 'Ceramics, sanitary ware', 'Shiwan, Chancheng', 'Medium', 'Core'],
  [143, 'Furniture & building materials', '大沥凤池装饰材料市场', 'Dali Fengchi Decorative Materials Market', 'foshan', 'Nanhai', 'Hardware, decorative materials', 'Fengchi, Dali, Nanhai', 'Medium', 'Core'],
  [144, 'Furniture & building materials', '大沥铝材市场', 'Dali Aluminium Market', 'foshan', 'Nanhai', 'Aluminium profiles, door and window materials', 'Dali, Nanhai', 'Medium', 'Core'],
  [145, 'Furniture & building materials', '澜石不锈钢市场', 'Lanshi Stainless Steel Market', 'foshan', 'Chancheng', 'Stainless steel, metal materials', 'Lanshi, Chancheng', 'Medium', 'Core'],
  [146, 'Furniture & building materials', '顺德家电城', 'Shunde Home Appliances City', 'foshan', 'Shunde', 'Small appliances, kitchen appliances', 'Ronggui, Shunde', 'Medium', 'Core'],
  [147, 'Furniture & building materials', '北滘家电商贸区', 'Beijiao Appliances Trade Zone', 'foshan', 'Shunde', 'Appliances, parts, OEM-linked supply', 'Beijiao, Shunde', 'Medium', 'Core'],
  [148, 'Furniture & building materials', '厚街家具材料市场', 'Houjie Furniture Materials Market', 'dongguan', 'Houjie', 'Furniture materials, hardware', 'Houjie Town, Dongguan', 'Medium', 'Core'],
  [149, 'Furniture & building materials', '厚街名家具世博园', 'Houjie Famous Furniture Expo Park', 'dongguan', 'Houjie', 'Furniture, interiors', 'Houjie Town, Dongguan', 'High', 'Core'],
  [150, 'Lighting', '中国灯都古镇灯饰城', 'China Lighting Capital Guzhen Lighting City', 'zhongshan', 'Guzhen', 'Decorative lighting, chandeliers, LEDs', 'Guzhen Town, Zhongshan', 'High', 'Core'],
  [151, 'Lighting', '古镇星光联盟全球品牌灯饰中心', 'Guzhen Starlight Union Global Lighting Brand Center', 'zhongshan', 'Guzhen', 'Premium lighting, smart lighting', 'Guzhen Town, Zhongshan', 'High', 'Core'],
  [152, 'Lighting', '古镇灯饰广场', 'Guzhen Lighting Plaza', 'zhongshan', 'Guzhen', 'Lamps, lighting components', 'Guzhen Town, Zhongshan', 'High', 'Core'],
  [153, 'Lighting', '古镇瑞丰灯配城', 'Guzhen Ruifeng Lighting Components City', 'zhongshan', 'Guzhen', 'Lighting fittings and components', 'Guzhen Town, Zhongshan', 'Medium', 'Core'],
  [154, 'Lighting', '华艺广场', 'Huayi Plaza', 'zhongshan', 'Guzhen', 'Lighting, home decor', 'Guzhen Town, Zhongshan', 'Medium', 'Core'],
  [155, 'Lighting', '安华灯饰城', 'Anhua Lighting City', 'guangzhou', 'Baiyun', 'Lighting, lamps, decorative fittings', 'Huangshi East Rd, Baiyun', 'Niche', 'Added'],
  [156, 'Hardware, machinery & industrial materials', '小榄五金机电商贸城', 'Xiaolan Hardware & Electromechanical Trade City', 'zhongshan', 'Xiaolan', 'Hardware, tools, electrical goods', 'Xiaolan Town, Zhongshan', 'Medium', 'Core'],
  [157, 'Hardware, machinery & industrial materials', '长安五金模具广场', "Chang'an Hardware & Mould Plaza", 'dongguan', "Chang'an", 'Tooling, moulds, industrial hardware', "Chang'an Town, Dongguan", 'Medium', 'Core'],
  [158, 'Hardware, machinery & industrial materials', '长安国际机械五金模具城', "Chang'an International Machinery, Hardware & Mould City", 'dongguan', "Chang'an", 'Machinery, tooling, automation parts', "Chang'an Town, Dongguan", 'Medium', 'Core'],
  [159, 'Hardware, machinery & industrial materials', '常平大京九塑胶城', 'Changping Dajingjiu Plastics City', 'dongguan', 'Changping', 'Plastics, resins, industrial materials', 'Changping Town, Dongguan', 'Medium', 'Core']
];

export interface GuangdongMarketEntry {
  number: number;
  id: string;
  slug: string;
  subCategory: MarketSubCategoryKey;
  subCategoryLabel: string;
  nameZh: string;
  nameEn: string;
  cityCode: GuangdongCityKey;
  district: string;
  districtSlug: string;
  mainProducts: string;
  addressEn: string;
  addressZh: string;
  socialVisibility: MarketVisibility;
  sourceList: MarketSourceList;
  coordinatesWgs84: { lat: number; lng: number };
}

function slugifyMarket(num: number, nameEn: string, city: string): string {
  const base = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `gd-${String(num).padStart(3, '0')}-${base}-${city}`;
}

function makeMarketUuid(num: number): string {
  return `55555555-5555-4555-8555-${String(num).padStart(12, '0')}`;
}

function resolveCoords(num: number, city: GuangdongCityKey, district: string): { lat: number; lng: number } {
  const key = `${city}:${district.toLowerCase().replace(/[^a-z]/g, '')}`;
  const anchor =
    DISTRICT_COORDS[key] ??
    GUANGDONG_CITIES.find((c) => c.code === city)?.center ??
    { lat: 23.1291, lng: 113.2644 };
  // Tiny deterministic jitter (~100-400m) so neighboring markets in the same district remain distinct
  const latOffset = (((num * 17) % 19) - 9) * 0.00045;
  const lngOffset = (((num * 31) % 19) - 9) * 0.00045;
  return {
    lat: Number((anchor.lat + latOffset).toFixed(5)),
    lng: Number((anchor.lng + lngOffset).toFixed(5))
  };
}

export const GUANGDONG_MARKETS: readonly GuangdongMarketEntry[] = RAW_MARKETS.map(
  ([num, rawCat, nameZh, nameEn, cityCode, district, mainProducts, addressEn, socialVisibility, sourceList]) => {
    const cityMeta = GUANGDONG_CITIES.find((c) => c.code === cityCode)!;
    return {
      number: num,
      id: makeMarketUuid(num),
      slug: slugifyMarket(num, nameEn, cityCode),
      subCategory: RAW_TO_SUBCAT[rawCat] ?? 'apparel_textiles',
      subCategoryLabel: rawCat,
      nameZh,
      nameEn,
      cityCode,
      district,
      districtSlug: district.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
      mainProducts,
      addressEn: `${addressEn}, ${cityMeta.name}, Guangdong`,
      addressZh: `广东省${cityMeta.zhName}市${nameZh}`,
      socialVisibility,
      sourceList,
      coordinatesWgs84: resolveCoords(num, cityCode, district)
    };
  }
);

export interface GuangdongSourcingRoute {
  id: string;
  goalFr: string;
  goalEn: string;
  routeFr: string;
  routeEn: string;
  suggestedDays: number;
  cityCode?: GuangdongCityKey;
  subCategory: MarketSubCategoryKey;
  marketNumbers: readonly number[];
}

export const GUANGDONG_SOURCING_ROUTES: readonly GuangdongSourcingRoute[] = [
  {
    id: 'fashion-private-label',
    goalFr: 'Mode & Private Label',
    goalEn: 'Fashion / private label',
    routeFr: 'Baima, Shisanhang, Shahe, U:US puis Zhongda Textile City pour les tissus',
    routeEn: 'Baima, Shisanhang, Shahe, U:US, then Zhongda Textile City for fabric',
    suggestedDays: 2,
    cityCode: 'guangzhou',
    subCategory: 'apparel_textiles',
    marketNumbers: [1, 2, 3, 12, 22]
  },
  {
    id: 'stock-lots-surplus',
    goalFr: 'Déstockage & Surplus',
    goalEn: 'Stock lots / surplus clothing',
    routeFr: 'Shijing (Baiyun) — Guangda, Guoda et Qingfeng',
    routeEn: 'Shijing in Baiyun — Guangda, Guoda and surrounding surplus blocks',
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'apparel_textiles',
    marketNumbers: [19, 20, 21]
  },
  {
    id: 'childrenswear-baby',
    goalFr: 'Enfant & Puériculture',
    goalEn: 'Childrenswear & baby goods',
    routeFr: 'Cluster Zhongshan 8th Rd (Liwan) — Lihu, R&F Children’s World, Nantian',
    routeEn: "Zhongshan 8th Rd cluster in Liwan — Lihu, R&F Children's World, Nantian",
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'childrenswear_baby',
    marketNumbers: [34, 35, 36, 37]
  },
  {
    id: 'beauty-brand',
    goalFr: 'Beauté & Cosmétiques',
    goalEn: 'Beauty brand sourcing',
    routeFr: 'Xingfa Plaza et Meibo City, puis visite usine à Baiyun',
    routeEn: 'Xingfa Plaza and Meibo City, then factory verification in Baiyun',
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'beauty_personal_care',
    marketNumbers: [67, 68, 69, 70, 71, 72]
  },
  {
    id: 'bags-leather',
    goalFr: 'Sacs, Cuir & Accessoires',
    goalEn: 'Bags / leather & accessories',
    routeFr: 'Baiyun World Leather Center, Zhonggang, Jinyi puis Taikang',
    routeEn: 'Baiyun World Leather Center, Zhonggang, Jinyi, then Taikang for accessories',
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'shoes_bags_leather',
    marketNumbers: [46, 47, 49, 55]
  },
  {
    id: 'jade-jewellery',
    goalFr: 'Joaillerie & Jade',
    goalEn: 'Jade & jewellery',
    routeFr: 'Hualin & Changshou (Liwan) pour le jade ; Shuibei (Shenzhen) pour l’or et bijoux',
    routeEn: 'Hualin & Changshou Rd in Liwan for jade; Shuibei in Shenzhen for gold & finished pieces',
    suggestedDays: 2,
    subCategory: 'jewellery_jade_watches',
    marketNumbers: [56, 57, 58, 61, 62, 65, 66]
  },
  {
    id: 'huaqiangbei-electronics',
    goalFr: 'Électronique & Smartphones',
    goalEn: 'Hardware / consumer electronics',
    routeFr: 'Huaqiangbei (Shenzhen) — SEG, Huaqiang Electronics World, Yuanwang',
    routeEn: 'Huaqiangbei (Shenzhen) — SEG, Huaqiang Electronics World, Yuanwang',
    suggestedDays: 2,
    cityCode: 'shenzhen',
    subCategory: 'electronics_computers',
    marketNumbers: [113, 114, 115, 116, 118]
  },
  {
    id: 'guangzhou-components',
    goalFr: 'Composants Électroniques GZ',
    goalEn: 'Electronic components (Guangzhou)',
    routeFr: 'Huifu West Rd & Mishi Rd (Yuexiu) + New Asia (Liwan)',
    routeEn: 'Huifu West Rd and Mishi Rd component markets in Yuexiu',
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'electronics_computers',
    marketNumbers: [101, 108, 109, 110]
  },
  {
    id: 'foshan-furniture-ceramics',
    goalFr: 'Mobilier & Céramique',
    goalEn: 'Furniture & interiors',
    routeFr: 'Lecong + Louvre Expo Center, puis China Ceramics City (Foshan)',
    routeEn: 'Lecong plus Louvre Expo Center, then the Foshan ceramics markets',
    suggestedDays: 2,
    cityCode: 'foshan',
    subCategory: 'furniture_building',
    marketNumbers: [131, 132, 133, 139, 140]
  },
  {
    id: 'guzhen-lighting',
    goalFr: 'Luminaires & Lustres',
    goalEn: 'Lighting',
    routeFr: 'Journée complète à Guzhen (Zhongshan) — Starlight Union & Lighting Capital',
    routeEn: 'A full day in Guzhen rather than scattered Zhongshan addresses',
    suggestedDays: 1,
    cityCode: 'zhongshan',
    subCategory: 'lighting',
    marketNumbers: [150, 151, 152, 153, 154]
  },
  {
    id: 'fangcun-tea-flowers',
    goalFr: 'Thé, Fleurs & Alimentaire',
    goalEn: 'Tea, flowers & food',
    routeFr: 'Fangcun (Liwan) — Southern Tea Market, Lingnan Flower Market puis Huangsha',
    routeEn: 'Fangcun in Liwan — Southern Tea Market, Lingnan Flower Market, then Huangsha',
    suggestedDays: 1,
    cityCode: 'guangzhou',
    subCategory: 'food_tea_flowers',
    marketNumbers: [90, 94, 95, 97, 98]
  }
];

export const GUANGDONG_CHINESE_KEYWORDS = [
  { keyword: '城', pinyin: 'chéng', meaningFr: 'Grand complexe / cité spécialisée', meaningEn: 'City / large specialised market complex', example: '家具城 · 服装城' },
  { keyword: '批发市场', pinyin: 'pīfā shìchǎng', meaningFr: 'Marché de gros (terme le plus fiable)', meaningEn: 'Wholesale market (most reliable search term)', example: '沙河服装批发市场' },
  { keyword: '商贸城', pinyin: 'shāngmào chéng', meaningFr: 'Cité commerciale B2B / grossistes', meaningEn: 'Commercial trade city / wholesale hub', example: '广大服装商贸城' },
  { keyword: '专业市场', pinyin: 'zhuānyè shìchǎng', meaningFr: 'Marché spécialisé (annuaires officiels)', meaningEn: 'Specialised market (official listings)', example: '清平中药材专业市场' },
  { keyword: '广场', pinyin: 'guǎngchǎng', meaningFr: 'Plaza / galerie commerciale', meaningEn: 'Plaza / multi-floor commercial complex', example: '万菱广场 · 兴发广场' },
  { keyword: '贸易中心', pinyin: 'màoyì zhōngxīn', meaningFr: 'Centre de négoce & export', meaningEn: 'Formal trade & export centre', example: '白云世界皮具贸易中心' },
  { keyword: '总汇', pinyin: 'zǒnghuì', meaningFr: 'Emporium / marché consolidé', meaningEn: 'Consolidated market / emporium', example: '海印布匹总汇' },
  { keyword: '精品', pinyin: 'jīngpǐn', meaningFr: 'Cadeaux, accessoires & fantaisie', meaningEn: 'Giftware, novelty & accessories', example: '中港玩具精品城' }
] as const;

export const GUANGDONG_SEARCH_COMBOS = [
  { term: '广州服装商贸城', meaningFr: 'Marché gros vêtements Guangzhou', meaningEn: 'Guangzhou clothing wholesale market' },
  { term: '佛山家具城', meaningFr: 'Marché mobilier Foshan', meaningEn: 'Foshan furniture market' },
  { term: '深圳电子贸易中心', meaningFr: 'Centre électronique Shenzhen', meaningEn: 'Shenzhen electronics trade centre' },
  { term: '中山灯饰商贸城', meaningFr: 'Marché luminaires Zhongshan', meaningEn: 'Zhongshan lighting wholesale market' },
  { term: '东莞国际贸易中心', meaningFr: 'Centre négoce Dongguan', meaningEn: 'Dongguan International Trade Centre' },
  { term: '广州专业批发市场 大全', meaningFr: 'Annuaire complet marchés Guangzhou', meaningEn: 'Guangzhou wholesale market full directory' }
] as const;

export * from './market-guidance';
