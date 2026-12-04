import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { getPilotListingBySlug, queryPilotCatalog } from './catalog-repository';
import { resetMemoryStore } from './memory-store';
import { createRepositories } from './repositories';

const REPO_ROOT = path.resolve(__dirname, '../../..');

describe('@afrolink/database & SQL RLS invariants', () => {
  it('enforces ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY on every SQL table', () => {
    const migrationsDir = path.join(REPO_ROOT, 'supabase/migrations');
    const sqlFiles = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    expect(sqlFiles.length).toBeGreaterThanOrEqual(8);

    const combinedSql = sqlFiles
      .map((file) => fs.readFileSync(path.join(migrationsDir, file), 'utf8'))
      .join('\n');

    const createdTables = Array.from(
      combinedSql.matchAll(/^CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+)/gm)
    ).map((match) => match[1]);

    expect(createdTables.length).toBeGreaterThanOrEqual(36);

    for (const tableName of createdTables) {
      expect(combinedSql).toContain(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY;`);
      expect(combinedSql).toContain(`ALTER TABLE public.${tableName} FORCE ROW LEVEL SECURITY;`);
    }
  });

  it('hardens every SECURITY DEFINER function with SET search_path and revokes privileged RPCs from PUBLIC/anon/authenticated', () => {
    const migrationsDir = path.join(REPO_ROOT, 'supabase/migrations');
    const sqlFiles = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    const combinedSql = sqlFiles
      .map((file) => fs.readFileSync(path.join(migrationsDir, file), 'utf8'))
      .join('\n');

    const functionBlocks = combinedSql.split(/CREATE OR REPLACE FUNCTION /g).slice(1);
    const securityDefinerBlocks = functionBlocks.filter((block) =>
      /\bSECURITY DEFINER\b/.test(block.split(/\bAS \$\$/)[0] ?? '')
    );

    expect(securityDefinerBlocks.length).toBeGreaterThanOrEqual(10);

    for (const block of securityDefinerBlocks) {
      const header = block.split(/\bAS \$\$/)[0] ?? '';
      expect(header).toMatch(/\bSET search_path\s*=/);
    }

    const privilegedRpcs = [
      'accept_assignment_and_debit_credits(uuid, uuid, text)',
      'refund_assignment_credits(uuid, text, uuid, text)',
      'credit_organization_wallet(uuid, integer, text, text, uuid, text)',
      'delete_user_account_and_anonymize(uuid)'
    ];

    for (const signature of privilegedRpcs) {
      expect(combinedSql).toContain(
        `REVOKE ALL ON FUNCTION public.${signature} FROM PUBLIC, anon, authenticated;`
      );
      expect(combinedSql).toContain(
        `GRANT EXECUTE ON FUNCTION public.${signature} TO service_role;`
      );
    }
  });

  it('validates supabase/seed.sql idempotency, pilot coverage, and ROLE_PERMISSION_MATRIX parity', () => {
    const seedSql = fs.readFileSync(path.join(REPO_ROOT, 'supabase/seed.sql'), 'utf8');
    const authSource = fs.readFileSync(path.join(REPO_ROOT, 'packages/auth/src/index.ts'), 'utf8');

    // Every INSERT statement in seed.sql must carry ON CONFLICT for idempotency
    const insertStatements = seedSql
      .split(/;\s*\r?\n/)
      .map((stmt) => stmt.trim())
      .filter((stmt) => /^INSERT INTO\b/i.test(stmt));

    expect(insertStatements.length).toBeGreaterThanOrEqual(15);
    for (const stmt of insertStatements) {
      expect(stmt).toMatch(/\bON CONFLICT\b/i);
    }

    // Canonical pilot listings match PILOT_SEED_RECORDS
    const canonicalPilotSlugs = [
      'sahel-pearl-logistics-baiyun',
      'canaan-export-apparel-market-yuexiu',
      'lecong-louvre-furniture-sourcing-desk',
      'amina-lingua-pazhou-interpreters'
    ];
    for (const slug of canonicalPilotSlugs) {
      const record = getPilotListingBySlug(slug, 'fr');
      expect(record).not.toBeNull();
      expect(seedSql).toContain(slug);
      expect(seedSql).toContain(record!.id);
    }

    // All 8 category IDs have both fr and en category_translations
    for (let i = 1; i <= 8; i++) {
      const catId = `22222222-2222-4222-8222-22222222220${i}`;
      expect(seedSql).toContain(`('${catId}', 'fr',`);
      expect(seedSql).toContain(`('${catId}', 'en',`);
    }

    // Exact ROLE_PERMISSION_MATRIX parity between packages/auth/src/index.ts and supabase/seed.sql
    const matrixMatch = authSource.match(
      /export const ROLE_PERMISSION_MATRIX[\s\S]*?=\s*\{([\s\S]*?)\};/
    );
    expect(matrixMatch).not.toBeNull();
    const matrixBody = matrixMatch![1]!;
    const roleMatches = Array.from(
      matrixBody.matchAll(/\b(editor|verifier|moderator|sales|admin)\s*:\s*\[([\s\S]*?)\]/g)
    );
    expect(roleMatches).toHaveLength(5);

    for (const [, roleKey, permsRaw] of roleMatches) {
      const permissions = Array.from(permsRaw!.matchAll(/'([^']+)'/g)).map((m) => m[1]);
      expect(permissions.length).toBeGreaterThan(0);
      for (const perm of permissions) {
        expect(seedSql).toContain(`('${roleKey}', '${perm}')`);
      }
    }
  });

  it('validates pgTAP rls_authorization.test.sql plan(N) parity and security coverage', () => {
    const pgTapSql = fs.readFileSync(
      path.join(REPO_ROOT, 'supabase/tests/rls_authorization.test.sql'),
      'utf8'
    );

    expect(pgTapSql).toMatch(/^\s*BEGIN;/m);
    expect(pgTapSql).toContain('SELECT * FROM finish();');
    expect(pgTapSql).toMatch(/ROLLBACK;\s*$/);

    const planMatch = pgTapSql.match(/SELECT\s+plan\((\d+)\);/);
    expect(planMatch).not.toBeNull();
    const declaredPlan = Number(planMatch![1]);

    const assertionCalls = Array.from(
      pgTapSql.matchAll(
        /^\s*SELECT\s+(?:is|isnt|ok|throws_ok|throws_like|throws_matching|lives_ok|results_eq|hasnt_column)\s*\(/gm
      )
    );
    expect(assertionCalls.length).toBe(declaredPlan);
    expect(declaredPlan).toBeGreaterThanOrEqual(45);

    const requiredCoverageTokens = [
      'audit_logs',
      'credit_ledger',
      'trip_items',
      'get_shared_trip_by_token',
      'is_blocked',
      'claims',
      'reports',
      'organizations',
      'organizations_public',
      'accept_assignment_and_debit_credits',
      'refund_assignment_credits',
      'credit_organization_wallet',
      'delete_user_account_and_anonymize'
    ];
    for (const token of requiredCoverageTokens) {
      expect(pgTapSql).toContain(token);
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

  it('exports scoped personal data (PIPL) and executes automated lead & KYB expiration jobs', () => {
    const store = resetMemoryStore();
    const userActor = {
      userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      email: 'buyer@afrolink.test',
      aal: 'aal1' as const,
      isBlocked: false,
      staffRoles: [] as const,
      orgMemberships: []
    };
    const repos = createRepositories({ mode: 'memory', actor: userActor, store });
    repos.account.updateProfile({
      displayName: 'Aminata Diallo',
      countryCode: 'SN',
      notificationPreferences: { transactional: true, request_updates: true, sponsored_campaigns: false }
    });
    repos.account.upsertFavorite({
      listingId: '33333333-3333-4333-8333-333333333302',
      collectionName: 'guangzhou-trip'
    });

    const exported = repos.account.exportMyData();
    expect(exported.profile.displayName).toBe('Aminata Diallo');
    expect(exported.profile.countryCode).toBe('SN');
    expect(exported.favorites).toHaveLength(1);
    expect(exported.schemaVersion).toBe('2026.12');

    // Seed an overdue partner assignment and overdue KYB verification
    const req = repos.requests.createDraft({
      requestType: 'accommodation',
      city: 'guangzhou',
      targetDateStart: '2026-12-20',
      preferredLanguage: 'fr',
      preferredChannel: 'whatsapp',
      urgencyDays: 5,
      summaryNeed: 'Business stay near Xiaobei metro for Canton Fair sourcing trip.',
      details: { guestsCount: 1, nightsCount: 4, preferredDistrict: 'Yuexiu' }
    });
    const storedReq = store.serviceRequests.get(req.id)!;
    storedReq.status = 'matched';
    store.requestAssignments.set('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      requestId: req.id,
      organizationId: '11111111-1111-4111-8111-111111111101',
      creditCost: 2,
      status: 'offered',
      expiresAt: '2026-01-01T00:00:00.000Z',
      acceptedAt: null,
      createdAt: '2025-12-30T00:00:00.000Z',
      updatedAt: '2025-12-30T00:00:00.000Z'
    });
    const listing = store.listings.get('33333333-3333-4333-8333-333333333302')!;
    listing.verificationExpiresAt = '2026-01-01T00:00:00.000Z';

    const summary = repos.maintenance.runScheduledJobs('2026-12-04T12:00:00.000Z');
    expect(summary.expiredAssignments).toBe(1);
    expect(summary.expiredRequests).toBe(1);
    expect(summary.expiredVerifications).toBeGreaterThanOrEqual(1);
    expect(store.serviceRequests.get(req.id)?.status).toBe('expired');
    expect(listing.trustStatus).toBe('expired');
  });
});
