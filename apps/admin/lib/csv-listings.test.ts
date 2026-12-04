import { describe, expect, it } from 'vitest';
import {
  CSV_SAMPLE_TEMPLATE,
  exportListingsToCsv,
  parseCsvMatrix,
  previewListingsCsv
} from './csv-listings';

describe('admin CSV catalog parser & exporter', () => {
  it('parses RFC-4180 quoted commas and doubled quotes cleanly', () => {
    const matrix = parseCsvMatrix('a,b,c\r\n"hello, world","quote ""inside""",plain\n');
    expect(matrix).toEqual([
      ['a', 'b', 'c'],
      ['hello, world', 'quote "inside"', 'plain']
    ]);
  });

  it('validates the built-in sample template and flags duplicate slugs and invalid rows', () => {
    const okPreview = previewListingsCsv(CSV_SAMPLE_TEMPLATE);
    expect(okPreview.totalRows).toBe(1);
    expect(okPreview.validCount).toBe(1);
    expect(okPreview.errorCount).toBe(0);
    expect(okPreview.rows[0]?.payload?.slug).toBe('baiyun-leather-hub-pilot');

    const lines = CSV_SAMPLE_TEMPLATE.split('\n');
    const duplicated = `${lines[0]}\n${lines[1]}\n${lines[1]}\nbad-slug,Short,,invalid_city,baiyun,markets,广州,999,999,fr,9,T,S,D,A,T,S,D,A`;
    const dupPreview = previewListingsCsv(duplicated);
    expect(dupPreview.totalRows).toBe(3);
    expect(dupPreview.validCount).toBe(1);
    expect(dupPreview.errorCount).toBe(2);
    expect(dupPreview.rows[1]?.errors.some((e) => e.toLowerCase().includes('slug'))).toBe(true);
    expect(dupPreview.rows[2]?.valid).toBe(false);
  });

  it('exports catalog items with UTF-8 BOM and RFC-4180 escaping', () => {
    const csv = exportListingsToCsv([
      {
        slug: 'canaan-market',
        officialName: 'Canaan "Export", Plaza',
        commonName: 'Marché Canaan',
        cityCode: 'guangzhou',
        districtSlug: 'yuexiu',
        categoryKey: 'markets',
        trustLevel: 'location_checked',
        status: 'published',
        spokenLanguages: ['fr', 'en', 'zh-CN']
      }
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Canaan ""Export"", Plaza"');
    expect(csv).toContain('fr|en|zh-CN');
  });
});
