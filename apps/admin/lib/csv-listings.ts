import { adminListingCreateSchema, type AdminListingCreateInput } from '@afrolink/schemas';

export const CSV_TEMPLATE_HEADER = [
  'slug',
  'officialName',
  'commonName',
  'cityCode',
  'districtSlug',
  'categoryKey',
  'addressZh',
  'lat',
  'lng',
  'spokenLanguages',
  'priceBand',
  'titleFr',
  'summaryFr',
  'descriptionFr',
  'addressFr',
  'titleEn',
  'summaryEn',
  'descriptionEn',
  'addressEn'
] as const;

export const CSV_SAMPLE_TEMPLATE = [
  CSV_TEMPLATE_HEADER.join(','),
  [
    'baiyun-leather-hub-pilot',
    'Baiyun World Leather Trading Center',
    'Marché du Cuir Baiyun',
    'guangzhou',
    'baiyun',
    'markets',
    '广州市白云区解放北路1356号',
    '23.1572',
    '113.2584',
    'fr|en|zh-CN',
    '2',
    'Centre Cuir & Maroquinerie Baiyun',
    'Marché grossiste spécialisé sacs, valises et maroquinerie export.',
    'Marché de gros structuré à Baiyun pour acheteurs africains et grossistes export.',
    '1356 Jiefang North Rd, Baiyun, Guangzhou',
    'Baiyun Leather & Bags Wholesale Hub',
    'Wholesale hub for leather bags, luggage and export goods.',
    'Structured wholesale trading center in Baiyun serving international buyers.',
    '1356 Jiefang North Rd, Baiyun, Guangzhou'
  ]
    .map(escapeCsvCell)
    .join(',')
].join('\n');

export function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** RFC-4180 CSV parser supporting quoted commas, doubled quotes, and CRLF/LF. */
export function parseCsvMatrix(raw: string): string[][] {
  const input = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export interface CsvPreviewRow {
  rowNumber: number;
  slug: string;
  officialName: string;
  cityCode: string;
  categoryKey: string;
  valid: boolean;
  errors: string[];
  payload?: AdminListingCreateInput;
}

export function previewListingsCsv(rawCsv: string): {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: CsvPreviewRow[];
} {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validCount: 0,
      errorCount: 1,
      rows: [
        {
          rowNumber: 1,
          slug: '',
          officialName: '',
          cityCode: '',
          categoryKey: '',
          valid: false,
          errors: ['Le CSV doit contenir une ligne d’en-tête et au moins une ligne de données.']
        }
      ]
    };
  }

  const headers = matrix[0]!.map((h) => h.trim());
  const idx = new Map<string, number>();
  headers.forEach((h, i) => idx.set(h, i));
  const get = (row: string[], key: string) => row[idx.get(key) ?? -1]?.trim() ?? '';

  const seenSlugs = new Set<string>();
  const previewRows: CsvPreviewRow[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const row = matrix[r]!;
    const rowNumber = r + 1;
    const slug = get(row, 'slug');
    const officialName = get(row, 'officialName');
    const cityCode = get(row, 'cityCode');
    const categoryKey = get(row, 'categoryKey');
    const errors: string[] = [];

    if (slug && seenSlugs.has(slug)) {
      errors.push(`Slug en doublon dans le fichier CSV : "${slug}".`);
    }
    if (slug) seenSlugs.add(slug);

    const lat = Number(get(row, 'lat'));
    const lng = Number(get(row, 'lng'));
    const priceRaw = get(row, 'priceBand');
    const priceBand = priceRaw ? Number(priceRaw) : undefined;
    const langs = get(row, 'spokenLanguages')
      .split(/[|;]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const candidate = {
      slug,
      officialName,
      commonName: get(row, 'commonName') || undefined,
      cityCode,
      districtSlug: get(row, 'districtSlug') || undefined,
      categoryKey,
      addressZh: get(row, 'addressZh'),
      coordinatesWgs84: { lat, lng },
      spokenLanguages: langs.length > 0 ? langs : ['fr', 'en'],
      priceBand: Number.isFinite(priceBand) ? priceBand : undefined,
      translations: {
        fr: {
          title: get(row, 'titleFr') || officialName,
          summary: get(row, 'summaryFr'),
          description: get(row, 'descriptionFr') || get(row, 'summaryFr'),
          addressTranslated: get(row, 'addressFr') || get(row, 'addressZh'),
          servicesTags: [],
          translationStatus: 'published' as const
        },
        ...(get(row, 'titleEn') || get(row, 'summaryEn')
          ? {
              en: {
                title: get(row, 'titleEn') || officialName,
                summary: get(row, 'summaryEn') || get(row, 'summaryFr'),
                description: get(row, 'descriptionEn') || get(row, 'summaryEn') || get(row, 'summaryFr'),
                addressTranslated: get(row, 'addressEn') || get(row, 'addressFr') || get(row, 'addressZh'),
                servicesTags: [],
                translationStatus: 'published' as const
              }
            }
          : {})
      }
    };

    const parsed = adminListingCreateSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${issue.path.join('.') || 'row'}: ${issue.message}`);
      }
    }

    previewRows.push({
      rowNumber,
      slug,
      officialName,
      cityCode,
      categoryKey,
      valid: errors.length === 0 && parsed.success,
      errors,
      payload: errors.length === 0 && parsed.success ? parsed.data : undefined
    });
  }

  const validCount = previewRows.filter((r) => r.valid).length;
  return {
    totalRows: previewRows.length,
    validCount,
    errorCount: previewRows.length - validCount,
    rows: previewRows
  };
}

export function exportListingsToCsv(
  items: ReadonlyArray<{
    slug: string;
    officialName: string;
    commonName?: string | null;
    cityCode: string;
    districtSlug: string;
    categoryKey: string;
    status: string;
    trustLevel: string;
    spokenLanguages: readonly string[];
    translations?: Record<string, { title?: string; summary?: string; addressTranslated?: string }>;
  }>
): string {
  const header = [
    'slug',
    'officialName',
    'commonName',
    'cityCode',
    'districtSlug',
    'categoryKey',
    'status',
    'trustLevel',
    'spokenLanguages',
    'titleFr',
    'summaryFr',
    'titleEn',
    'summaryEn'
  ];
  const lines = [header.join(',')];
  for (const item of items) {
    const fr = item.translations?.fr;
    const en = item.translations?.en;
    lines.push(
      [
        item.slug,
        item.officialName,
        item.commonName ?? '',
        item.cityCode,
        item.districtSlug,
        item.categoryKey,
        item.status,
        item.trustLevel,
        item.spokenLanguages.join('|'),
        fr?.title ?? '',
        fr?.summary ?? '',
        en?.title ?? '',
        en?.summary ?? ''
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\n')}\n`;
}
