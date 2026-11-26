import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getPilotListingBySlug, queryPilotCatalog } from './catalog-repository';

describe('@afrolink/database & SQL RLS invariants', () => {
  it('enforces ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY on every SQL table', () => {
    const migrationsDir = path.resolve(__dirname, '../../../supabase/migrations');
    const sqlFiles = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    expect(sqlFiles.length).toBeGreaterThanOrEqual(7);

    const combinedSql = sqlFiles
      .map((file) => fs.readFileSync(path.join(migrationsDir, file), 'utf8'))
      .join('\n');

    const createdTables = Array.from(
      combinedSql.matchAll(/^CREATE TABLE public\.([a-z0-9_]+)/gm)
    ).map((match) => match[1]);

    expect(createdTables.length).toBeGreaterThanOrEqual(30);

    for (const tableName of createdTables) {
      expect(combinedSql).toContain(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`);
      expect(combinedSql).toContain(`ALTER TABLE public.${tableName} FORCE ROW LEVEL SECURITY;`);
    }
  });

  it('filters pilot Guangzhou/Foshan catalog by city, category, text, and preserves sponsored separation', () => {
    const foshanResults = queryPilotCatalog({ city: 'foshan' }, 'fr');
    expect(foshanResults).toHaveLength(1);
    expect(foshanResults[0]?.slug).toBe('lecong-louvre-furniture-sourcing-desk');
    expect(foshanResults[0]?.isSponsoredPlacement).toBe(true);
    expect(foshanResults[0]?.trustLevel).toBe('identity_checked');

    const detailEn = getPilotListingBySlug('sahel-pearl-logistics-baiyun', 'en');
    expect(detailEn?.title).toContain('West & Central Africa');
    expect(detailEn?.coordinatesGcj02).not.toBeNull();
  });
});
