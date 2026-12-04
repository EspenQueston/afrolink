export interface CountryEntry {
  code: string;
  nameFr: string;
  nameEn: string;
  dialCode: string;
  region: 'china' | 'africa';
}

/**
 * Complete directory of China + all 54 African sovereign countries (55 total),
 * used across user profiles, freight quote destinations, and B2B onboarding.
 */
export const CHINA_COUNTRY: CountryEntry = {
  code: 'CN',
  nameFr: 'Chine',
  nameEn: 'China',
  dialCode: '+86',
  region: 'china'
};

export const AFRICAN_COUNTRIES: readonly CountryEntry[] = [
  { code: 'ZA', nameFr: 'Afrique du Sud', nameEn: 'South Africa', dialCode: '+27', region: 'africa' },
  { code: 'DZ', nameFr: 'Algérie', nameEn: 'Algeria', dialCode: '+213', region: 'africa' },
  { code: 'AO', nameFr: 'Angola', nameEn: 'Angola', dialCode: '+244', region: 'africa' },
  { code: 'BJ', nameFr: 'Bénin', nameEn: 'Benin', dialCode: '+229', region: 'africa' },
  { code: 'BW', nameFr: 'Botswana', nameEn: 'Botswana', dialCode: '+267', region: 'africa' },
  { code: 'BF', nameFr: 'Burkina Faso', nameEn: 'Burkina Faso', dialCode: '+226', region: 'africa' },
  { code: 'BI', nameFr: 'Burundi', nameEn: 'Burundi', dialCode: '+257', region: 'africa' },
  { code: 'CM', nameFr: 'Cameroun', nameEn: 'Cameroon', dialCode: '+237', region: 'africa' },
  { code: 'CV', nameFr: 'Cap-Vert', nameEn: 'Cabo Verde', dialCode: '+238', region: 'africa' },
  { code: 'KM', nameFr: 'Comores', nameEn: 'Comoros', dialCode: '+269', region: 'africa' },
  { code: 'CG', nameFr: 'Congo (Brazzaville)', nameEn: 'Republic of the Congo', dialCode: '+242', region: 'africa' },
  { code: 'CD', nameFr: 'Congo (RDC / Kinshasa)', nameEn: 'DR Congo', dialCode: '+243', region: 'africa' },
  { code: 'CI', nameFr: "Côte d'Ivoire", nameEn: "Côte d'Ivoire", dialCode: '+225', region: 'africa' },
  { code: 'DJ', nameFr: 'Djibouti', nameEn: 'Djibouti', dialCode: '+253', region: 'africa' },
  { code: 'EG', nameFr: 'Égypte', nameEn: 'Egypt', dialCode: '+20', region: 'africa' },
  { code: 'ER', nameFr: 'Érythrée', nameEn: 'Eritrea', dialCode: '+291', region: 'africa' },
  { code: 'SZ', nameFr: 'Eswatini', nameEn: 'Eswatini', dialCode: '+268', region: 'africa' },
  { code: 'ET', nameFr: 'Éthiopie', nameEn: 'Ethiopia', dialCode: '+251', region: 'africa' },
  { code: 'GA', nameFr: 'Gabon', nameEn: 'Gabon', dialCode: '+241', region: 'africa' },
  { code: 'GM', nameFr: 'Gambie', nameEn: 'Gambia', dialCode: '+220', region: 'africa' },
  { code: 'GH', nameFr: 'Ghana', nameEn: 'Ghana', dialCode: '+233', region: 'africa' },
  { code: 'GN', nameFr: 'Guinée', nameEn: 'Guinea', dialCode: '+224', region: 'africa' },
  { code: 'GW', nameFr: 'Guinée-Bissau', nameEn: 'Guinea-Bissau', dialCode: '+245', region: 'africa' },
  { code: 'GQ', nameFr: 'Guinée équatoriale', nameEn: 'Equatorial Guinea', dialCode: '+240', region: 'africa' },
  { code: 'KE', nameFr: 'Kenya', nameEn: 'Kenya', dialCode: '+254', region: 'africa' },
  { code: 'LS', nameFr: 'Lesotho', nameEn: 'Lesotho', dialCode: '+266', region: 'africa' },
  { code: 'LR', nameFr: 'Liberia', nameEn: 'Liberia', dialCode: '+231', region: 'africa' },
  { code: 'LY', nameFr: 'Libye', nameEn: 'Libya', dialCode: '+218', region: 'africa' },
  { code: 'MG', nameFr: 'Madagascar', nameEn: 'Madagascar', dialCode: '+261', region: 'africa' },
  { code: 'MW', nameFr: 'Malawi', nameEn: 'Malawi', dialCode: '+265', region: 'africa' },
  { code: 'ML', nameFr: 'Mali', nameEn: 'Mali', dialCode: '+223', region: 'africa' },
  { code: 'MA', nameFr: 'Maroc', nameEn: 'Morocco', dialCode: '+212', region: 'africa' },
  { code: 'MU', nameFr: 'Maurice', nameEn: 'Mauritius', dialCode: '+230', region: 'africa' },
  { code: 'MR', nameFr: 'Mauritanie', nameEn: 'Mauritania', dialCode: '+222', region: 'africa' },
  { code: 'MZ', nameFr: 'Mozambique', nameEn: 'Mozambique', dialCode: '+258', region: 'africa' },
  { code: 'NA', nameFr: 'Namibie', nameEn: 'Namibia', dialCode: '+264', region: 'africa' },
  { code: 'NE', nameFr: 'Niger', nameEn: 'Niger', dialCode: '+227', region: 'africa' },
  { code: 'NG', nameFr: 'Nigeria', nameEn: 'Nigeria', dialCode: '+234', region: 'africa' },
  { code: 'UG', nameFr: 'Ouganda', nameEn: 'Uganda', dialCode: '+256', region: 'africa' },
  { code: 'CF', nameFr: 'République centrafricaine', nameEn: 'Central African Republic', dialCode: '+236', region: 'africa' },
  { code: 'RW', nameFr: 'Rwanda', nameEn: 'Rwanda', dialCode: '+250', region: 'africa' },
  { code: 'ST', nameFr: 'Sao Tomé-et-Principe', nameEn: 'São Tomé and Príncipe', dialCode: '+239', region: 'africa' },
  { code: 'SN', nameFr: 'Sénégal', nameEn: 'Senegal', dialCode: '+221', region: 'africa' },
  { code: 'SC', nameFr: 'Seychelles', nameEn: 'Seychelles', dialCode: '+248', region: 'africa' },
  { code: 'SL', nameFr: 'Sierra Leone', nameEn: 'Sierra Leone', dialCode: '+232', region: 'africa' },
  { code: 'SO', nameFr: 'Somalie', nameEn: 'Somalia', dialCode: '+252', region: 'africa' },
  { code: 'SD', nameFr: 'Soudan', nameEn: 'Sudan', dialCode: '+249', region: 'africa' },
  { code: 'SS', nameFr: 'Soudan du Sud', nameEn: 'South Sudan', dialCode: '+211', region: 'africa' },
  { code: 'TZ', nameFr: 'Tanzanie', nameEn: 'Tanzania', dialCode: '+255', region: 'africa' },
  { code: 'TD', nameFr: 'Tchad', nameEn: 'Chad', dialCode: '+235', region: 'africa' },
  { code: 'TG', nameFr: 'Togo', nameEn: 'Togo', dialCode: '+228', region: 'africa' },
  { code: 'TN', nameFr: 'Tunisie', nameEn: 'Tunisia', dialCode: '+216', region: 'africa' },
  { code: 'ZM', nameFr: 'Zambie', nameEn: 'Zambia', dialCode: '+260', region: 'africa' },
  { code: 'ZW', nameFr: 'Zimbabwe', nameEn: 'Zimbabwe', dialCode: '+263', region: 'africa' }
] as const;

export const AFRICA_AND_CHINA_COUNTRIES: readonly CountryEntry[] = [
  CHINA_COUNTRY,
  ...AFRICAN_COUNTRIES
];

export function getSortedCountries(locale: 'fr' | 'en' | string): CountryEntry[] {
  const isEn = locale === 'en';
  const sortedAfrica = [...AFRICAN_COUNTRIES].sort((a, b) =>
    (isEn ? a.nameEn : a.nameFr).localeCompare(isEn ? b.nameEn : b.nameFr, isEn ? 'en' : 'fr')
  );
  return [CHINA_COUNTRY, ...sortedAfrica];
}

export function findCountryByCode(code: string | null | undefined): CountryEntry | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  return AFRICA_AND_CHINA_COUNTRIES.find((c) => c.code === upper) ?? null;
}

export function formatCountryName(
  code: string | null | undefined,
  locale: 'fr' | 'en' | string = 'fr'
): string {
  const match = findCountryByCode(code);
  if (!match) return code ? code.toUpperCase() : '—';
  return locale === 'en' ? match.nameEn : match.nameFr;
}
