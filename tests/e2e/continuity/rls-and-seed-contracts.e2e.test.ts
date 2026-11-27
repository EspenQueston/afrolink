import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { PILOT_CATEGORIES, PILOT_CITIES, PILOT_DISTRICTS, PILOT_LISTINGS } from '../helpers/fixtures';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const MIGRATIONS_DIR = path.join(REPO_ROOT, 'supabase', 'migrations');
const SEED_PATH = path.join(REPO_ROOT, 'supabase', 'seed.sql');
const PGTAP_PATH = path.join(REPO_ROOT, 'supabase', 'tests', 'rls_authorization.test.sql');

function assertMigrationMonotonicityAndRls(
  migrations: Array<{ filename: string; sql: string }>
): { createdTables: string[] } {
  if (migrations.length < 8) {
    throw new Error(`Expected >= 8 migrations, found ${migrations.length}`);
  }

  const seenVersions = new Set<string>();
  let previousVersion = -1;
  for (const mig of migrations) {
    const match = mig.filename.match(/^(\d{4})_[a-z0-9_]+\.sql$/);
    if (!match?.[1]) {
      throw new Error(`Invalid migration filename format: ${mig.filename}`);
    }
    if (seenVersions.has(match[1])) {
      throw new Error(`Duplicate migration version prefix: ${match[1]}`);
    }
    const numericVersion = Number(match[1]);
    if (numericVersion <= previousVersion) {
      throw new Error(`Non-monotonic migration version: ${mig.filename}`);
    }
    seenVersions.add(match[1]);
    previousVersion = numericVersion;
  }

  if (!seenVersions.has('0008')) {
    throw new Error('Missing required Phase 2 security migration 0008');
  }

  const combinedSql = migrations.map((m) => m.sql).join('\n');
  const createdTables = Array.from(
    combinedSql.matchAll(/^CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+)/gm)
  )
    .map((m) => m[1])
    .filter((name): name is string => Boolean(name));

  if (createdTables.length < 53) {
    throw new Error(`Expected >= 53 tables, found ${createdTables.length}`);
  }

  for (const tableName of createdTables) {
    if (!combinedSql.includes(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`)) {
      throw new Error(`Missing ENABLE ROW LEVEL SECURITY for public.${tableName}`);
    }
    if (!combinedSql.includes(`ALTER TABLE public.${tableName} FORCE ROW LEVEL SECURITY;`)) {
      throw new Error(`Missing FORCE ROW LEVEL SECURITY for public.${tableName}`);
    }
  }

  return { createdTables };
}

function assertAppendOnlyAndRpcHardening(combinedSql: string): void {
  const requiredRevokes = [
    'REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM PUBLIC, anon, authenticated;',
    'REVOKE UPDATE, DELETE, TRUNCATE ON public.credit_ledger FROM PUBLIC, anon, authenticated;'
  ];
  for (const statement of requiredRevokes) {
    if (!combinedSql.includes(statement)) {
      throw new Error(`Missing append-only statement: ${statement}`);
    }
  }

  const privilegedRpcs = [
    'accept_assignment_and_debit_credits(uuid, uuid, text)',
    'refund_assignment_credits(uuid, text, uuid, text)',
    'credit_organization_wallet(uuid, integer, text, text, uuid, text)',
    'delete_user_account_and_anonymize(uuid)'
  ];
  for (const signature of privilegedRpcs) {
    if (
      !combinedSql.includes(
        `REVOKE ALL ON FUNCTION public.${signature} FROM PUBLIC, anon, authenticated;`
      )
    ) {
      throw new Error(`Missing REVOKE ALL on RPC ${signature}`);
    }
    if (!combinedSql.includes(`GRANT EXECUTE ON FUNCTION public.${signature} TO service_role;`)) {
      throw new Error(`Missing GRANT EXECUTE TO service_role on RPC ${signature}`);
    }
  }
}

function assertPgTapContract(pgTapSql: string): { declaredPlan: number } {
  if (!/^\s*BEGIN;/m.test(pgTapSql)) {
    throw new Error('pgTAP suite must start with BEGIN;');
  }
  if (!pgTapSql.includes('SELECT * FROM finish();')) {
    throw new Error('pgTAP suite must call SELECT * FROM finish();');
  }
  if (!/ROLLBACK;\s*$/.test(pgTapSql)) {
    throw new Error('pgTAP suite must end with ROLLBACK;');
  }

  const planMatch = pgTapSql.match(/SELECT\s+plan\((\d+)\);/);
  if (!planMatch?.[1]) {
    throw new Error('pgTAP suite missing SELECT plan(N);');
  }
  const declaredPlan = Number(planMatch[1]);
  const assertions = Array.from(
    pgTapSql.matchAll(
      /^\s*SELECT\s+(?:is|isnt|ok|throws_ok|throws_like|throws_matching|lives_ok|results_eq|hasnt_column)\s*\(/gm
    )
  );
  if (assertions.length !== declaredPlan) {
    throw new Error(
      `pgTAP plan(${declaredPlan}) does not match ${assertions.length} assertion statements`
    );
  }
  if (declaredPlan < 81) {
    throw new Error(`Expected >= 81 pgTAP assertions, got ${declaredPlan}`);
  }

  const requiredCoverage = [
    'anon',
    'authenticated',
    'verifier',
    'moderator',
    'sales',
    'editor',
    'admin',
    'profiles',
    'organizations_public',
    'trips',
    'trip_items',
    'get_shared_trip_by_token',
    'is_blocked',
    'service_requests',
    'request_assignments',
    'credit_wallets',
    'credit_ledger',
    'audit_logs',
    'accept_assignment_and_debit_credits',
    'refund_assignment_credits',
    'credit_organization_wallet',
    'delete_user_account_and_anonymize'
  ];
  for (const token of requiredCoverage) {
    if (!pgTapSql.includes(token)) {
      throw new Error(`pgTAP suite missing required security coverage token: ${token}`);
    }
  }

  return { declaredPlan };
}

function assertSeedIntegrity(seedSql: string): void {
  const withoutLineComments = seedSql.replace(/^\s*--.*$/gm, '');
  const insertStatements = withoutLineComments
    .split(/;\s*\r?\n/)
    .map((stmt) => stmt.trim())
    .filter((stmt) => /^INSERT INTO\b/i.test(stmt));

  if (insertStatements.length < 15) {
    throw new Error(`Expected >= 15 idempotent INSERT statements in seed.sql`);
  }
  for (const stmt of insertStatements) {
    if (!/\bON CONFLICT\b/i.test(stmt)) {
      throw new Error(`Non-idempotent INSERT missing ON CONFLICT: ${stmt.slice(0, 80)}`);
    }
  }

  for (const city of PILOT_CITIES) {
    if (!seedSql.includes(`'${city}'`)) {
      throw new Error(`Missing pilot city "${city}" in seed.sql`);
    }
  }
  for (const district of Object.values(PILOT_DISTRICTS)) {
    if (!seedSql.includes(district.id) || !seedSql.includes(district.slug)) {
      throw new Error(`Missing pilot district "${district.slug}" in seed.sql`);
    }
  }
  for (const category of PILOT_CATEGORIES) {
    if (!seedSql.includes(`'${category}'`)) {
      throw new Error(`Missing pilot category "${category}" in seed.sql`);
    }
  }
  for (const listing of Object.values(PILOT_LISTINGS)) {
    if (!seedSql.includes(listing.id) || !seedSql.includes(listing.slug)) {
      throw new Error(`Missing canonical pilot listing "${listing.slug}" in seed.sql`);
    }
  }
  for (const role of ['verifier', 'moderator', 'sales', 'editor', 'admin']) {
    if (!seedSql.includes(`'${role}'`)) {
      throw new Error(`Missing staff role "${role}" in seed.sql`);
    }
  }
  if (
    !seedSql.includes('guangzhou-wholesale-markets-and-freight-corridor') ||
    !seedSql.includes('foshan-lecong-furniture-sourcing-checklist')
  ) {
    throw new Error('Missing pilot SEO guides in seed.sql');
  }
}

function loadRealMigrations(): Array<{ filename: string; sql: string }> {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  return files.map((filename) => ({
    filename,
    sql: fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8')
  }));
}

describe('F5 & Tech AC #4: RLS Policies, pgTAP Suite & Pilot Seed Contracts', () => {
  describe('Tier 1 — Real Repository SQL, pgTAP & Catalog Alignment', () => {
    it('enforces ENABLE + FORCE ROW LEVEL SECURITY on all 53 SQL tables and monotonic 0001..0008 migrations', () => {
      const migrations = loadRealMigrations();
      const { createdTables } = assertMigrationMonotonicityAndRls(migrations);
      expect(createdTables.length).toBeGreaterThanOrEqual(53);
      expect(createdTables).toContain('profiles');
      expect(createdTables).toContain('audit_logs');
      expect(createdTables).toContain('credit_ledger');
      expect(createdTables).toContain('idempotency_keys');
    });

    it('enforces append-only REVOKE on audit_logs & credit_ledger and hardens privileged RPCs', () => {
      const combinedSql = loadRealMigrations()
        .map((m) => m.sql)
        .join('\n');
      expect(() => assertAppendOnlyAndRpcHardening(combinedSql)).not.toThrow();
    });

    it('verifies supabase/tests/rls_authorization.test.sql covers plan(81), finish(), all roles, and all RPCs', () => {
      expect(fs.existsSync(PGTAP_PATH)).toBe(true);
      const pgTapSql = fs.readFileSync(PGTAP_PATH, 'utf8');
      const { declaredPlan } = assertPgTapContract(pgTapSql);
      expect(declaredPlan).toBe(81);
    });

    it('verifies supabase/seed.sql idempotency and Guangzhou/Foshan pilot entities (5 roles, 2 cities, 5 districts, 8 categories, 5 orgs, 8 listings, 2 guides)', () => {
      expect(fs.existsSync(SEED_PATH)).toBe(true);
      const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
      expect(() => assertSeedIntegrity(seedSql)).not.toThrow();

      // Verify all 8 category IDs have fr & en translations and all 8 listings are seeded
      for (let i = 1; i <= 8; i++) {
        expect(seedSql).toContain(`22222222-2222-4222-8222-22222222220${i}`);
        expect(seedSql).toContain(`33333333-3333-4333-8333-33333333330${i}`);
      }
      for (const orgSuffix of ['4401', '4403', '4404', '4405', '4406']) {
        expect(seedSql).toContain(`44444444-4444-4444-8444-44444444${orgSuffix}`);
      }
    });

    it('confirms opaque-box GET /api/v1/catalog/listings aligns with supabase/seed.sql pilot Guangzhou/Foshan listings', async () => {
      const client = createE2EClient();
      const seedSql = fs.readFileSync(SEED_PATH, 'utf8');

      const allRes = await client.webRequest('GET', '/api/v1/catalog/listings?locale=fr');
      const allPage = expectCursorPage<{
        id: string;
        slug: string;
        cityCode: string;
        districtSlug: string;
        categoryKey: string;
        addressZh: string;
        trustLevel: string;
        isSponsoredPlacement: boolean;
        coordinatesGcj02: { lat: number; lng: number } | null;
      }>(expectJsonStatus(allRes, 200));

      // Compatible with both Phase 1 (4 pilot items) and M2 (8 pilot items)
      expect(allPage.items.length).toBeGreaterThanOrEqual(4);

      for (const expected of Object.values(PILOT_LISTINGS)) {
        const match = allPage.items.find((item) => item.slug === expected.slug);
        expect(match, `Missing canonical pilot listing ${expected.slug}`).toBeDefined();
        expect(match?.id).toBe(expected.id);
        expect(match?.cityCode).toBe(expected.cityCode);
        expect(match?.districtSlug).toBe(expected.districtSlug);
        expect(match?.categoryKey).toBe(expected.categoryKey);
        expect(match?.trustLevel).toBe(expected.trustLevel);
        expect(match?.isSponsoredPlacement).toBe(expected.isSponsoredPlacement);
        expect(match?.coordinatesGcj02).not.toBeNull();
        expect(seedSql).toContain(expected.slug);
        if (match?.addressZh) {
          expect(seedSql).toContain(match.addressZh);
        }
      }

      const foshanRes = await client.webRequest(
        'GET',
        '/api/v1/catalog/listings?city=foshan&locale=en'
      );
      const foshanPage = expectCursorPage<{
        slug: string;
        cityCode: string;
        isSponsoredPlacement: boolean;
        trustLevel: string;
      }>(expectJsonStatus(foshanRes, 200));

      expect(foshanPage.items.length).toBeGreaterThanOrEqual(1);
      expect(foshanPage.items.every((item) => item.cityCode === 'foshan')).toBe(true);
      const kora = foshanPage.items.find(
        (item) => item.slug === PILOT_LISTINGS.koraFoshan.slug
      );
      expect(kora?.isSponsoredPlacement).toBe(true);
      expect(kora?.trustLevel).toBe('identity_checked');
    });
  });

  describe('Tier 2 — Contract Violation Detection & Negative Query Boundaries', () => {
    it('detects and fails when a SQL table lacks ENABLE ROW LEVEL SECURITY or FORCE ROW LEVEL SECURITY', () => {
      const realMigrations = loadRealMigrations();
      const missingForce = realMigrations.map((m) => ({
        ...m,
        sql: m.sql.replace(
          'ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;',
          '-- tampered: removed FORCE RLS'
        )
      }));
      expect(() => assertMigrationMonotonicityAndRls(missingForce)).toThrow(
        /FORCE ROW LEVEL SECURITY.*audit_logs/
      );

      const missingEnable = realMigrations.map((m) => ({
        ...m,
        sql: m.sql.replace(
          'ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;',
          '-- tampered: removed ENABLE RLS'
        )
      }));
      expect(() => assertMigrationMonotonicityAndRls(missingEnable)).toThrow(
        /ENABLE ROW LEVEL SECURITY.*profiles/
      );
    });

    it('detects missing append-only REVOKE on audit_logs/credit_ledger or unrevoked RPCs', () => {
      const combinedSql = loadRealMigrations()
        .map((m) => m.sql)
        .join('\n');

      const withoutAuditRevoke = combinedSql.replace(
        'REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM PUBLIC, anon, authenticated;',
        '-- removed revoke'
      );
      expect(() => assertAppendOnlyAndRpcHardening(withoutAuditRevoke)).toThrow(
        /audit_logs/
      );

      const withoutCreditRevoke = combinedSql.replace(
        'REVOKE UPDATE, DELETE, TRUNCATE ON public.credit_ledger FROM PUBLIC, anon, authenticated;',
        '-- removed revoke'
      );
      expect(() => assertAppendOnlyAndRpcHardening(withoutCreditRevoke)).toThrow(
        /credit_ledger/
      );
    });

    it('detects pgTAP contract violations (mismatched plan(N), missing finish(), missing shared-trip test)', () => {
      const pgTapSql = fs.readFileSync(PGTAP_PATH, 'utf8');

      const wrongPlan = pgTapSql.replace('SELECT plan(81);', 'SELECT plan(99);');
      expect(() => assertPgTapContract(wrongPlan)).toThrow(/does not match/);

      const missingFinish = pgTapSql.replace('SELECT * FROM finish();', '-- omitted finish');
      expect(() => assertPgTapContract(missingFinish)).toThrow(/finish\(\)/);

      const missingTripTokenCheck = pgTapSql.replaceAll('get_shared_trip_by_token', 'noop_fn');
      expect(() => assertPgTapContract(missingTripTokenCheck)).toThrow(
        /get_shared_trip_by_token/
      );
    });

    it('detects seed.sql integrity violations (missing ON CONFLICT, missing pilot city or listing)', () => {
      const seedSql = fs.readFileSync(SEED_PATH, 'utf8');

      const nonIdempotentSeed = seedSql.replace('ON CONFLICT (role_key) DO NOTHING', '');
      expect(() => assertSeedIntegrity(nonIdempotentSeed)).toThrow(/ON CONFLICT/);

      const missingFoshan = seedSql.replaceAll("'foshan'", "'unknown_city'");
      expect(() => assertSeedIntegrity(missingFoshan)).toThrow(/foshan/);

      const missingPilotSlug = seedSql.replaceAll(
        PILOT_LISTINGS.sahelPearl.slug,
        'tampered-slug'
      );
      expect(() => assertSeedIntegrity(missingPilotSlug)).toThrow(
        new RegExp(PILOT_LISTINGS.sahelPearl.slug)
      );
    });

    it('detects duplicate or missing migrations and rejects invalid non-pilot city in opaque-box catalog query', async () => {
      const realMigrations = loadRealMigrations();
      const duplicateMigrations = [
        ...realMigrations,
        { filename: '0008_duplicate_migration.sql', sql: '' }
      ];
      expect(() => assertMigrationMonotonicityAndRls(duplicateMigrations)).toThrow(
        /Duplicate migration version prefix/
      );

      const renamed0008 = realMigrations.map((m) =>
        m.filename.startsWith('0008_')
          ? { ...m, filename: '0009_skipped_0008.sql' }
          : m
      );
      expect(() => assertMigrationMonotonicityAndRls(renamed0008)).toThrow(/0008/);

      const client = createE2EClient();
      const badCityRes = await client.webRequest(
        'GET',
        '/api/v1/catalog/listings?city=beijing'
      );
      expectApiError(badCityRes, 400, ['INVALID_QUERY_PARAMETERS', 'VALIDATION_ERROR']);
    });
  });
});
