import { describe, expect, it } from 'vitest';
import { getDictionary, pickLocalizedContent, resolvePublicLocale } from './index';

describe('@afrolink/i18n', () => {
  it('resolves supported public locales and applies explicit fallback chain (locale -> en -> fr)', () => {
    expect(resolvePublicLocale('en')).toBe('en');
    expect(resolvePublicLocale('unknown')).toBe('fr');
    expect(getDictionary('fr').common.sponsoredLabel).toBe('Sponsorisé');
    expect(getDictionary('pt').common.sponsoredLabel).toBe('Patrocinado');
    expect(getDictionary('zh-CN').common.sponsoredLabel).toBe('推广');

    const fallback = pickLocalizedContent(
      [{ locale: 'en' as const, title: 'Canaan Export Clothes Market' }],
      'pt'
    );
    expect(fallback.isFallback).toBe(true);
    expect(fallback.item?.title).toBe('Canaan Export Clothes Market');
  });
});
