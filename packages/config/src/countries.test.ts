import { describe, expect, it } from 'vitest';
import {
  AFRICA_AND_CHINA_COUNTRIES,
  AFRICAN_COUNTRIES,
  CHINA_COUNTRY,
  findCountryByCode,
  formatCountryName,
  getSortedCountries
} from './countries';

describe('countries registry (China + 54 African countries)', () => {
  it('contains China and all 54 unique African countries (55 total)', () => {
    expect(CHINA_COUNTRY.code).toBe('CN');
    expect(AFRICAN_COUNTRIES).toHaveLength(54);
    expect(AFRICA_AND_CHINA_COUNTRIES).toHaveLength(55);

    const codes = AFRICA_AND_CHINA_COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(55);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('resolves key African hubs and China in both FR and EN', () => {
    expect(findCountryByCode('cn')?.nameEn).toBe('China');
    expect(formatCountryName('SN', 'fr')).toBe('Sénégal');
    expect(formatCountryName('CI', 'en')).toBe("Côte d'Ivoire");
    expect(formatCountryName('NG', 'en')).toBe('Nigeria');
    expect(formatCountryName('ZA', 'fr')).toBe('Afrique du Sud');
    expect(getSortedCountries('fr')[0]?.code).toBe('CN');
    expect(getSortedCountries('en')).toHaveLength(55);
  });
});
