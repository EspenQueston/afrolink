import { z } from 'zod';

/**
 * Phone numbers accepted by AfroLink: China (+86) and the 54 African UN member states.
 * `lengths` = allowed digit counts of the national number (without the trunk 0).
 * Keep in sync with public.is_allowed_phone_e164() (migration 0011).
 */
export interface PhoneCountry {
  iso: string;
  dial: string;
  fr: string;
  en: string;
  lengths: readonly [number, number];
}

export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  { iso: 'CN', dial: '86', fr: 'Chine', en: 'China', lengths: [11, 11] },
  { iso: 'ZA', dial: '27', fr: 'Afrique du Sud', en: 'South Africa', lengths: [9, 9] },
  { iso: 'DZ', dial: '213', fr: 'Algérie', en: 'Algeria', lengths: [8, 9] },
  { iso: 'AO', dial: '244', fr: 'Angola', en: 'Angola', lengths: [9, 9] },
  { iso: 'BJ', dial: '229', fr: 'Bénin', en: 'Benin', lengths: [8, 10] },
  { iso: 'BW', dial: '267', fr: 'Botswana', en: 'Botswana', lengths: [7, 8] },
  { iso: 'BF', dial: '226', fr: 'Burkina Faso', en: 'Burkina Faso', lengths: [8, 8] },
  { iso: 'BI', dial: '257', fr: 'Burundi', en: 'Burundi', lengths: [8, 8] },
  { iso: 'CM', dial: '237', fr: 'Cameroun', en: 'Cameroon', lengths: [9, 9] },
  { iso: 'CV', dial: '238', fr: 'Cap-Vert', en: 'Cape Verde', lengths: [7, 7] },
  { iso: 'CF', dial: '236', fr: 'Centrafrique', en: 'Central African Republic', lengths: [8, 8] },
  { iso: 'KM', dial: '269', fr: 'Comores', en: 'Comoros', lengths: [7, 7] },
  { iso: 'CG', dial: '242', fr: 'Congo', en: 'Congo', lengths: [9, 9] },
  { iso: 'CD', dial: '243', fr: 'Congo (RDC)', en: 'Congo (DRC)', lengths: [9, 9] },
  { iso: 'CI', dial: '225', fr: 'Côte d’Ivoire', en: 'Côte d’Ivoire', lengths: [10, 10] },
  { iso: 'DJ', dial: '253', fr: 'Djibouti', en: 'Djibouti', lengths: [8, 8] },
  { iso: 'EG', dial: '20', fr: 'Égypte', en: 'Egypt', lengths: [9, 10] },
  { iso: 'ER', dial: '291', fr: 'Érythrée', en: 'Eritrea', lengths: [7, 7] },
  { iso: 'SZ', dial: '268', fr: 'Eswatini', en: 'Eswatini', lengths: [8, 8] },
  { iso: 'ET', dial: '251', fr: 'Éthiopie', en: 'Ethiopia', lengths: [9, 9] },
  { iso: 'GA', dial: '241', fr: 'Gabon', en: 'Gabon', lengths: [7, 8] },
  { iso: 'GM', dial: '220', fr: 'Gambie', en: 'Gambia', lengths: [7, 7] },
  { iso: 'GH', dial: '233', fr: 'Ghana', en: 'Ghana', lengths: [9, 9] },
  { iso: 'GN', dial: '224', fr: 'Guinée', en: 'Guinea', lengths: [8, 9] },
  { iso: 'GQ', dial: '240', fr: 'Guinée équatoriale', en: 'Equatorial Guinea', lengths: [9, 9] },
  { iso: 'GW', dial: '245', fr: 'Guinée-Bissau', en: 'Guinea-Bissau', lengths: [7, 9] },
  { iso: 'KE', dial: '254', fr: 'Kenya', en: 'Kenya', lengths: [9, 9] },
  { iso: 'LS', dial: '266', fr: 'Lesotho', en: 'Lesotho', lengths: [8, 8] },
  { iso: 'LR', dial: '231', fr: 'Liberia', en: 'Liberia', lengths: [7, 9] },
  { iso: 'LY', dial: '218', fr: 'Libye', en: 'Libya', lengths: [8, 9] },
  { iso: 'MG', dial: '261', fr: 'Madagascar', en: 'Madagascar', lengths: [9, 9] },
  { iso: 'MW', dial: '265', fr: 'Malawi', en: 'Malawi', lengths: [7, 9] },
  { iso: 'ML', dial: '223', fr: 'Mali', en: 'Mali', lengths: [8, 8] },
  { iso: 'MA', dial: '212', fr: 'Maroc', en: 'Morocco', lengths: [9, 9] },
  { iso: 'MU', dial: '230', fr: 'Maurice', en: 'Mauritius', lengths: [7, 8] },
  { iso: 'MR', dial: '222', fr: 'Mauritanie', en: 'Mauritania', lengths: [8, 8] },
  { iso: 'MZ', dial: '258', fr: 'Mozambique', en: 'Mozambique', lengths: [8, 9] },
  { iso: 'NA', dial: '264', fr: 'Namibie', en: 'Namibia', lengths: [7, 9] },
  { iso: 'NE', dial: '227', fr: 'Niger', en: 'Niger', lengths: [8, 8] },
  { iso: 'NG', dial: '234', fr: 'Nigeria', en: 'Nigeria', lengths: [8, 10] },
  { iso: 'UG', dial: '256', fr: 'Ouganda', en: 'Uganda', lengths: [9, 9] },
  { iso: 'RW', dial: '250', fr: 'Rwanda', en: 'Rwanda', lengths: [9, 9] },
  { iso: 'ST', dial: '239', fr: 'Sao Tomé-et-Principe', en: 'São Tomé and Príncipe', lengths: [7, 7] },
  { iso: 'SN', dial: '221', fr: 'Sénégal', en: 'Senegal', lengths: [9, 9] },
  { iso: 'SC', dial: '248', fr: 'Seychelles', en: 'Seychelles', lengths: [7, 7] },
  { iso: 'SL', dial: '232', fr: 'Sierra Leone', en: 'Sierra Leone', lengths: [8, 8] },
  { iso: 'SO', dial: '252', fr: 'Somalie', en: 'Somalia', lengths: [7, 9] },
  { iso: 'SD', dial: '249', fr: 'Soudan', en: 'Sudan', lengths: [9, 9] },
  { iso: 'SS', dial: '211', fr: 'Soudan du Sud', en: 'South Sudan', lengths: [9, 9] },
  { iso: 'TZ', dial: '255', fr: 'Tanzanie', en: 'Tanzania', lengths: [9, 9] },
  { iso: 'TD', dial: '235', fr: 'Tchad', en: 'Chad', lengths: [8, 8] },
  { iso: 'TG', dial: '228', fr: 'Togo', en: 'Togo', lengths: [8, 8] },
  { iso: 'TN', dial: '216', fr: 'Tunisie', en: 'Tunisia', lengths: [8, 8] },
  { iso: 'ZM', dial: '260', fr: 'Zambie', en: 'Zambia', lengths: [9, 9] },
  { iso: 'ZW', dial: '263', fr: 'Zimbabwe', en: 'Zimbabwe', lengths: [8, 10] }
];

export const PHONE_COUNTRY_ISO = PHONE_COUNTRIES.map((c) => c.iso) as [string, ...string[]];

export function findPhoneCountry(iso: string): PhoneCountry | undefined {
  return PHONE_COUNTRIES.find((c) => c.iso === iso.toUpperCase());
}

/** Builds +<dial><national> from a country and the number as typed (spaces, dashes, trunk 0 allowed). */
export function buildPhoneE164(iso: string, national: string): string | null {
  const country = findPhoneCountry(iso);
  if (!country) return null;
  let digits = national.replace(/[\s().-]/g, '');
  if (digits.startsWith('+')) {
    if (!digits.startsWith(`+${country.dial}`)) return null;
    digits = digits.slice(country.dial.length + 1);
  } else if (digits.startsWith('00')) {
    if (!digits.startsWith(`00${country.dial}`)) return null;
    digits = digits.slice(country.dial.length + 2);
  }
  // Côte d'Ivoire and Benin keep their leading 0 in the national number.
  if (digits.startsWith('0') && country.iso !== 'CI' && country.iso !== 'BJ') digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  const [min, max] = country.lengths;
  if (digits.length < min || digits.length > max) return null;
  return `+${country.dial}${digits}`;
}

/** True when an E.164 number belongs to one of PHONE_COUNTRIES with a plausible length. */
export function isAllowedPhoneE164(phone: string): boolean {
  if (!/^\+\d{8,15}$/.test(phone)) return false;
  return PHONE_COUNTRIES.some((c) => {
    if (!phone.startsWith(`+${c.dial}`)) return false;
    const n = phone.length - 1 - c.dial.length;
    return n >= c.lengths[0] && n <= c.lengths[1];
  });
}

export const phoneE164Schema = z
  .string()
  .trim()
  .refine(isAllowedPhoneE164, { message: 'PHONE_NOT_ALLOWED' });

/** Phone as entered in forms: country + national number, normalised to E.164. */
export const phoneInputSchema = z
  .object({
    country: z.enum(PHONE_COUNTRY_ISO),
    number: z.string().trim().min(4).max(24)
  })
  .transform((v, ctx) => {
    const e164 = buildPhoneE164(v.country, v.number);
    if (!e164) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PHONE_INVALID', path: ['number'] });
      return z.NEVER;
    }
    return e164;
  });
