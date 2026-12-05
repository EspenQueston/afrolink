/**
 * Generates an idempotent SQL sync file that upserts all 159 Guangdong wholesale markets
 * + flagship market metadata, fr/en/zh-CN translations, confirmed-only hours, verified
 * Pexels/Unsplash media, structured visitorGuidance attributes, and listing_relations
 * into Supabase Postgres.
 *
 * Usage: npx tsx scripts/sync-guangdong-markets-sql.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  getMarketVisitorGuidance,
  GUANGDONG_MARKET_CATEGORIES,
  GUANGDONG_MARKETS,
  resolveConfirmedMarketHours,
  resolveMarketMetroLandmark
} from '../packages/config/src/guangdong-directory';
import { getListingAlbum, getMarketSubCategoryPhotos } from '../packages/config/src/media';
import { wgs84ToGcj02 } from '../packages/utils/src/index';

const MARKET_CAT_ID = '22222222-2222-4222-8222-222222222201';
const FALLBACK_DISTRICT_ID = '11111111-1111-4111-8111-111111111101';

const esc = (v) => `'${String(v).replace(/'/g, "''")}'`;
const escArr = (arr) => `ARRAY[${arr.map(esc).join(', ')}]::text[]`;
const escJson = (obj) => `${esc(JSON.stringify(obj))}::jsonb`;

const subCatMap = Object.fromEntries(GUANGDONG_MARKET_CATEGORIES.map((c) => [c.key, c]));

const lines = [];
lines.push('-- Auto-generated idempotent sync of all 160 Guangdong markets, media, guidance & relations');
lines.push('BEGIN;');

// 1. Upsert 159 Guangdong markets into public.listings
for (const m of GUANGDONG_MARKETS) {
  const isCoreHigh = m.sourceList === 'Core' && m.socialVisibility === 'High';
  const gcj = wgs84ToGcj02(m.coordinatesWgs84);
  const metro = resolveMarketMetroLandmark(m);
  const trustStatus = isCoreHigh ? 'location_checked' : 'unclaimed';
  const lastChecked = isCoreHigh ? `'2026-10-15T09:00:00.000Z'::timestamptz` : 'NULL';
  const verExpires = isCoreHigh ? `'2027-10-15T00:00:00.000Z'::timestamptz` : 'NULL';
  const priceBand = m.socialVisibility === 'High' ? 2 : 1;

  lines.push(`
INSERT INTO public.listings (
  id, organization_id, primary_category_id, slug, official_name, common_name,
  status, trust_status, city_code, district_id, address_zh, nearest_metro_or_landmark,
  location, gcj02_lat, gcj02_lng, spoken_languages, price_band,
  last_checked_at, verification_expires_at, published_at, created_at, updated_at
) VALUES (
  ${esc(m.id)}::uuid,
  NULL,
  ${esc(MARKET_CAT_ID)}::uuid,
  ${esc(m.slug)},
  ${esc(`${m.nameZh} (${m.nameEn})`)},
  ${esc(m.nameEn)},
  'published'::public.listing_status,
  ${esc(trustStatus)}::public.trust_level,
  ${esc(m.cityCode)},
  COALESCE((SELECT id FROM public.districts WHERE slug = ${esc(m.districtSlug)} LIMIT 1), ${esc(FALLBACK_DISTRICT_ID)}::uuid),
  ${esc(m.addressZh)},
  ${esc(metro)},
  extensions.st_setsrid(extensions.st_makepoint(${m.coordinatesWgs84.lng}, ${m.coordinatesWgs84.lat}), 4326)::extensions.geography,
  ${gcj.lat.toFixed(6)},
  ${gcj.lng.toFixed(6)},
  ARRAY['zh-CN','en']::public.app_locale[],
  ${priceBand},
  ${lastChecked},
  ${verExpires},
  '2026-10-01T09:00:00.000Z'::timestamptz,
  '2026-10-01T09:00:00.000Z'::timestamptz,
  now()
)
ON CONFLICT (id) DO UPDATE SET
  official_name = EXCLUDED.official_name,
  common_name = EXCLUDED.common_name,
  status = EXCLUDED.status,
  trust_status = EXCLUDED.trust_status,
  city_code = EXCLUDED.city_code,
  district_id = EXCLUDED.district_id,
  address_zh = EXCLUDED.address_zh,
  nearest_metro_or_landmark = EXCLUDED.nearest_metro_or_landmark,
  location = EXCLUDED.location,
  gcj02_lat = EXCLUDED.gcj02_lat,
  gcj02_lng = EXCLUDED.gcj02_lng,
  last_checked_at = EXCLUDED.last_checked_at,
  verification_expires_at = EXCLUDED.verification_expires_at,
  updated_at = now();`);

  // Translations: fr, en, zh-CN
  const sub = subCatMap[m.subCategory];
  const tagsFr = [sub?.shortFr ?? m.subCategoryLabel, m.district, ...m.mainProducts.split(',').slice(0, 2).map((s) => s.trim())].filter(Boolean);
  const tagsEn = [sub?.shortEn ?? m.subCategoryLabel, m.district, ...m.mainProducts.split(',').slice(0, 2).map((s) => s.trim())].filter(Boolean);
  const tagsZh = [m.subCategoryLabel, m.district].filter(Boolean);

  const trRows = [
    ['fr', `${m.nameEn} (${m.nameZh})`, `${sub?.shortFr ?? m.subCategoryLabel} · ${m.mainProducts}`, `${sub?.labelFr ?? m.subCategoryLabel} à ${m.district}. Spécialités : ${m.mainProducts}.`, m.addressEn, tagsFr],
    ['en', `${m.nameEn} (${m.nameZh})`, `${sub?.shortEn ?? m.subCategoryLabel} · ${m.mainProducts}`, `${sub?.labelEn ?? m.subCategoryLabel} in ${m.district}. Key products: ${m.mainProducts}.`, m.addressEn, tagsEn],
    ['zh-CN', m.nameZh, `${m.district} · ${m.mainProducts}`, `${m.nameZh}（${m.district}），主营：${m.mainProducts}。`, m.addressZh, tagsZh]
  ];

  for (const [loc, title, summary, desc, addrTr, tags] of trRows) {
    lines.push(`
INSERT INTO public.listing_translations (
  listing_id, locale, title, summary, description, address_translated, services_tags, translation_status, updated_at
) VALUES (
  ${esc(m.id)}::uuid, ${esc(loc)}::public.app_locale, ${esc(title)}, ${esc(summary)}, ${esc(desc)}, ${esc(addrTr)}, ${escArr(tags)}, 'published'::public.translation_status, now()
)
ON CONFLICT (listing_id, locale) DO UPDATE SET
  title = EXCLUDED.title,
  summary = EXCLUDED.summary,
  description = EXCLUDED.description,
  address_translated = EXCLUDED.address_translated,
  services_tags = EXCLUDED.services_tags,
  translation_status = 'published'::public.translation_status,
  updated_at = now();`);
  }

  // Confirmed hours only
  lines.push(`DELETE FROM public.listing_hours WHERE listing_id = ${esc(m.id)}::uuid;`);
  const confirmed = resolveConfirmedMarketHours(m);
  if (confirmed) {
    for (const d of [0, 1, 2, 3, 4, 5, 6]) {
      const closed = confirmed.closedDays?.includes(d) ?? false;
      lines.push(`INSERT INTO public.listing_hours (listing_id, day_of_week, opens_at, closes_at, is_closed) VALUES (${esc(m.id)}::uuid, ${d}, ${closed ? 'NULL' : `${esc(confirmed.opensAt)}::time`}, ${closed ? 'NULL' : `${esc(confirmed.closesAt)}::time`}, ${closed});`);
    }
  }

  // Structured visitorGuidance + subCategory attributes
  const bestWin = confirmed ? `${confirmed.opensAt}–${confirmed.closesAt}` : undefined;
  const guidance = getMarketVisitorGuidance(m.subCategory, bestWin);
  lines.push(`
INSERT INTO public.listing_attributes (listing_id, attribute_key, attribute_value) VALUES
  (${esc(m.id)}::uuid, 'subCategory', ${escJson(m.subCategory)}),
  (${esc(m.id)}::uuid, 'visitorGuidance', ${escJson(guidance)})
ON CONFLICT (listing_id, attribute_key) DO UPDATE SET attribute_value = EXCLUDED.attribute_value;`);

  // Verified Pexels / Unsplash media per market subcategory
  lines.push(`DELETE FROM public.listing_media WHERE listing_id = ${esc(m.id)}::uuid AND license_type = 'pexels_unsplash_free';`);
  const subPhotos = getMarketSubCategoryPhotos(m.subCategory);
  const hash = Array.from(m.slug).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  for (let i = 0; i < subPhotos.length; i++) {
    const url = subPhotos[(hash + i) % subPhotos.length];
    lines.push(`INSERT INTO public.listing_media (listing_id, storage_path, media_type, sort_order, license_type, credit_text, moderation_status) VALUES (${esc(m.id)}::uuid, ${esc(url)}, 'image', ${i}, 'pexels_unsplash_free', ${esc(`${sub?.shortEn ?? m.subCategoryLabel} · Pexels/Unsplash`)}, 'approved');`);
  }
}

// 2. Also enrich flagship Canaan market + 7 flagship listings with zh-CN, visitorGuidance, media & relations
const canaanId = '33333333-3333-4333-8333-333333333302';
const canaanGuidance = getMarketVisitorGuidance('apparel_textiles', '09:30–13:30');
lines.push(`
INSERT INTO public.listing_translations (
  listing_id, locale, title, summary, description, address_translated, services_tags, translation_status, updated_at
) VALUES (
  ${esc(canaanId)}::uuid, 'zh-CN'::public.app_locale, '迦南外贸服装城', '越秀区三元里外贸服装及鞋类批发市场', '位于广州市越秀区广园西路94号，主营外贸服装、牛仔及鞋类大宗批发。', '广州市越秀区广园西路94号迦南外贸服装城', ARRAY['外贸服装','牛仔','批发','鞋类']::text[], 'published'::public.translation_status, now()
)
ON CONFLICT (listing_id, locale) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, description = EXCLUDED.description, updated_at = now();

INSERT INTO public.listing_attributes (listing_id, attribute_key, attribute_value) VALUES
  (${esc(canaanId)}::uuid, 'subCategory', ${escJson('apparel_textiles')}),
  (${esc(canaanId)}::uuid, 'visitorGuidance', ${escJson(canaanGuidance)})
ON CONFLICT (listing_id, attribute_key) DO UPDATE SET attribute_value = EXCLUDED.attribute_value;

INSERT INTO public.listing_relations (source_listing_id, target_listing_id, relation_type) VALUES
  (${esc(canaanId)}::uuid, '33333333-3333-4333-8333-333333333301'::uuid, 'associated_service'),
  (${esc(canaanId)}::uuid, '33333333-3333-4333-8333-333333333304'::uuid, 'associated_service'),
  (${esc(canaanId)}::uuid, '33333333-3333-4333-8333-333333333303'::uuid, 'associated_service')
ON CONFLICT DO NOTHING;`);

const flagshipCategories = [
  ['33333333-3333-4333-8333-333333333301', 'freight', 'sahel-pearl-logistics-baiyun'],
  ['33333333-3333-4333-8333-333333333302', 'markets', 'canaan-export-apparel-market-yuexiu'],
  ['33333333-3333-4333-8333-333333333303', 'sourcing', 'lecong-louvre-furniture-sourcing-desk'],
  ['33333333-3333-4333-8333-333333333304', 'interpreters', 'amina-lingua-pazhou-interpreters'],
  ['33333333-3333-4333-8333-333333333305', 'hotels', 'pearl-business-suites-xiaobei'],
  ['33333333-3333-4333-8333-333333333306', 'offices', 'yuexiu-trade-coworking-hub'],
  ['33333333-3333-4333-8333-333333333307', 'restaurants', 'teranga-table-xiaobei'],
  ['33333333-3333-4333-8333-333333333308', 'business_services', 'canton-bridge-company-advisory']
];

for (const [id, cat, slug] of flagshipCategories) {
  lines.push(`DELETE FROM public.listing_media WHERE listing_id = ${esc(id)}::uuid AND license_type = 'pexels_unsplash_free';`);
  const album = getListingAlbum(cat, slug);
  const seen = new Set();
  let order = 0;
  for (const photo of album.photos) {
    if (seen.has(photo.url)) continue;
    seen.add(photo.url);
    lines.push(`INSERT INTO public.listing_media (listing_id, storage_path, media_type, sort_order, license_type, credit_text, moderation_status) VALUES (${esc(id)}::uuid, ${esc(photo.url)}, 'image', ${order++}, 'pexels_unsplash_free', ${esc(`${photo.labelEn} · Pexels/Unsplash`)}, 'approved');`);
    if (order >= 4) break;
  }
}

lines.push('COMMIT;');

const outPath = path.resolve(process.cwd(), 'supabase/seeds/20261205_sync_guangdong_160_markets.sql');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated ${outPath} (${lines.length} blocks, ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
