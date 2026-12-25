export const CUSTOM_PRESET_VALUE = '__custom__' as const;

export type TariffCurrencyCode = 'USD' | 'XAF' | 'XOF' | 'CNY' | 'EUR';

export interface AfricaTariffCountry {
  iso: string;
  nameFr: string;
  nameEn: string;
  currency: TariffCurrencyCode;
  cities: readonly [string, string, string];
}

export interface BilingualPresetOption {
  fr: string;
  en: string;
}

export const AFRICA_FREIGHT_COUNTRIES: readonly AfricaTariffCountry[] = [
  { iso: 'CD', nameFr: 'RD Congo', nameEn: 'DR Congo', currency: 'USD', cities: ['Kinshasa', 'Lubumbashi', 'Goma'] },
  { iso: 'CG', nameFr: 'Congo-Brazzaville', nameEn: 'Congo-Brazzaville', currency: 'XAF', cities: ['Brazzaville', 'Pointe-Noire', 'Dolisie'] },
  { iso: 'CI', nameFr: "Côte d'Ivoire", nameEn: "Côte d'Ivoire", currency: 'XOF', cities: ['Abidjan', 'Bouaké', 'San-Pédro'] },
  { iso: 'SN', nameFr: 'Sénégal', nameEn: 'Senegal', currency: 'XOF', cities: ['Dakar', 'Thiès', 'Touba'] },
  { iso: 'CM', nameFr: 'Cameroun', nameEn: 'Cameroon', currency: 'XAF', cities: ['Douala', 'Yaoundé', 'Bafoussam'] },
  { iso: 'GA', nameFr: 'Gabon', nameEn: 'Gabon', currency: 'XAF', cities: ['Libreville', 'Port-Gentil', 'Franceville'] },
  { iso: 'TG', nameFr: 'Togo', nameEn: 'Togo', currency: 'XOF', cities: ['Lomé', 'Kara', 'Sokodé'] },
  { iso: 'BJ', nameFr: 'Bénin', nameEn: 'Benin', currency: 'XOF', cities: ['Cotonou', 'Porto-Novo', 'Parakou'] },
  { iso: 'ML', nameFr: 'Mali', nameEn: 'Mali', currency: 'XOF', cities: ['Bamako', 'Sikasso', 'Ségou'] },
  { iso: 'BF', nameFr: 'Burkina Faso', nameEn: 'Burkina Faso', currency: 'XOF', cities: ['Ouagadougou', 'Bobo-Dioulasso', 'Koudougou'] },
  { iso: 'GN', nameFr: 'Guinée', nameEn: 'Guinea', currency: 'USD', cities: ['Conakry', 'Kankan', 'Labé'] },
  { iso: 'NE', nameFr: 'Niger', nameEn: 'Niger', currency: 'XOF', cities: ['Niamey', 'Zinder', 'Maradi'] },
  { iso: 'TD', nameFr: 'Tchad', nameEn: 'Chad', currency: 'XAF', cities: ["N'Djamena", 'Moundou', 'Abéché'] },
  { iso: 'CF', nameFr: 'Centrafrique', nameEn: 'Central African Rep.', currency: 'XAF', cities: ['Bangui', 'Bimbo', 'Berbérati'] },
  { iso: 'GQ', nameFr: 'Guinée Équatoriale', nameEn: 'Equatorial Guinea', currency: 'XAF', cities: ['Malabo', 'Bata', 'Ebebiyin'] },
  { iso: 'AO', nameFr: 'Angola', nameEn: 'Angola', currency: 'USD', cities: ['Luanda', 'Benguela', 'Lobito'] },
  { iso: 'NG', nameFr: 'Nigeria', nameEn: 'Nigeria', currency: 'USD', cities: ['Lagos', 'Abuja', 'Kano'] },
  { iso: 'GH', nameFr: 'Ghana', nameEn: 'Ghana', currency: 'USD', cities: ['Accra', 'Kumasi', 'Tema'] },
  { iso: 'KE', nameFr: 'Kenya', nameEn: 'Kenya', currency: 'USD', cities: ['Nairobi', 'Mombasa', 'Kisumu'] },
  { iso: 'TZ', nameFr: 'Tanzanie', nameEn: 'Tanzania', currency: 'USD', cities: ['Dar es Salaam', 'Mwanza', 'Arusha'] },
  { iso: 'UG', nameFr: 'Ouganda', nameEn: 'Uganda', currency: 'USD', cities: ['Kampala', 'Entebbe', 'Gulu'] },
  { iso: 'RW', nameFr: 'Rwanda', nameEn: 'Rwanda', currency: 'USD', cities: ['Kigali', 'Butare', 'Gisenyi'] },
  { iso: 'ZA', nameFr: 'Afrique du Sud', nameEn: 'South Africa', currency: 'USD', cities: ['Johannesburg', 'Cape Town', 'Durban'] },
  { iso: 'MA', nameFr: 'Maroc', nameEn: 'Morocco', currency: 'EUR', cities: ['Casablanca', 'Tanger', 'Rabat'] },
  { iso: 'DZ', nameFr: 'Algérie', nameEn: 'Algeria', currency: 'EUR', cities: ['Alger', 'Oran', 'Constantine'] },
  { iso: 'TN', nameFr: 'Tunisie', nameEn: 'Tunisia', currency: 'EUR', cities: ['Tunis', 'Sfax', 'Sousse'] },
  { iso: 'ET', nameFr: 'Éthiopie', nameEn: 'Ethiopia', currency: 'USD', cities: ['Addis Ababa', 'Dire Dawa', 'Hawassa'] },
  { iso: 'MG', nameFr: 'Madagascar', nameEn: 'Madagascar', currency: 'USD', cities: ['Antananarivo', 'Toamasina', 'Mahajanga'] }
];

export const FREIGHT_PRODUCT_PRESETS: readonly BilingualPresetOption[] = [
  { fr: 'Colis ordinaires (Vêtements, Chaussures, Sacs)', en: 'Ordinary Goods (Apparel, Shoes, Bags)' },
  { fr: 'Colis ordinaires (Avion Normal)', en: 'Ordinary Parcel (Standard Air)' },
  { fr: 'Produits ordinaires (Express)', en: 'Ordinary Goods (Express)' },
  { fr: 'Produits à batterie / Électronique', en: 'Battery & Electronics' },
  { fr: 'Téléphone / Smartphone', en: 'Phone / Smartphone' },
  { fr: 'Ordinateur portable / Tablette', en: 'Laptop / Tablet' },
  { fr: 'Cosmétiques / Liquides / Parfums', en: 'Cosmetics, Liquids & Perfumes' },
  { fr: 'Quincaillerie / Machines / Pièces auto', en: 'Hardware, Machinery & Auto Parts' },
  { fr: 'Mobilier / Décoration / Luminaire', en: 'Furniture, Decor & Lighting' },
  { fr: 'Fret Maritime (Bateau LCL)', en: 'Sea Freight (LCL)' },
  { fr: 'Colis spéciaux / Marques / Sensibles', en: 'Sensitive & Special Cargo' },
  { fr: 'Groupage mixte (Tous produits)', en: 'Mixed Cargo Consolidation' }
];

export const FREIGHT_TRANSIT_PRESETS: readonly string[] = [
  '2–3 jours',
  '3–5 jours',
  '5–7 jours',
  '7–10 jours',
  '10–14 jours',
  '14–21 jours',
  '25–35 jours',
  '35–45 jours',
  '45–60 jours'
];

export const WAREHOUSE_CITY_OPTIONS: readonly string[] = [
  'Guangzhou (Yuexiu)',
  'Guangzhou (Baiyun)',
  'Guangzhou & Foshan',
  'Foshan (Nanhai / Shunde)',
  "Shenzhen (Bao'an / Futian)",
  'Dongguan (Humen)',
  'Yiwu & Guangzhou'
];

export const INTERPRETER_LANGUAGE_PRESETS: readonly string[] = [
  'FR ↔ 中文',
  'EN ↔ 中文',
  'FR ↔ EN ↔ 中文',
  'PT ↔ 中文',
  'AR ↔ 中文',
  'SW ↔ 中文'
];

export const HOTEL_ROOM_PRESETS: readonly BilingualPresetOption[] = [
  { fr: 'Chambre Standard', en: 'Standard Room' },
  { fr: 'Chambre Affaires King', en: 'Business King Room' },
  { fr: 'Chambre Twin (2 lits)', en: 'Twin Room (2 Beds)' },
  { fr: 'Suite Exécutive', en: 'Executive Suite' },
  { fr: 'Studio Business', en: 'Business Studio' },
  { fr: 'Appartement 1 Chambre', en: '1-Bedroom Apartment' },
  { fr: 'Appartement 2 Chambres', en: '2-Bedroom Apartment' }
];

export const RESTAURANT_DISH_PRESETS: readonly BilingualPresetOption[] = [
  { fr: 'Menu Affaires Complet', en: 'Business Set Menu' },
  { fr: 'Poulet Braisé / Grillades', en: 'Grilled Chicken' },
  { fr: 'Poisson Braisé Entier', en: 'Whole Grilled Fish' },
  { fr: 'Riz Jollof / Tiep Bou Dien', en: 'Jollof Rice / Thieboudienne' },
  { fr: 'Attiéké & Poisson', en: 'Attieke & Fish' },
  { fr: 'Brochettes & Plantain', en: 'Skewers & Fried Plantain' },
  { fr: 'Jus Naturels (Bissap / Gingembre)', en: 'Fresh Juices (Hibiscus / Ginger)' }
];

export function findAfricaFreightCountry(iso?: string): AfricaTariffCountry | undefined {
  if (!iso) return undefined;
  return AFRICA_FREIGHT_COUNTRIES.find((c) => c.iso === iso.toUpperCase());
}
