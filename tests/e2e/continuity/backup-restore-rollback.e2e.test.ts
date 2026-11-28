import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const BACKUP_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-backup.mjs');
const RESTORE_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-restore.mjs');
const ROLLBACK_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-rollback.mjs');

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afrolink-e2e-continuity-'));
  tempDirs.push(dir);
  return dir;
}

interface SampleState {
  formatVersion: number;
  appliedMigrations: string[];
  tables: {
    profiles: Array<{ id: string; display_name: string }>;
    organizations: Array<{ id: string; display_name: string; status: string }>;
    listings: Array<{ id: string; slug: string }>;
    service_requests: Array<{ id: string; reference_code: string; status: string }>;
    credit_wallets: Array<{ organization_id: string; balance: number }>;
    credit_ledger: Array<{ id: string; delta: number; entry_reason: string }>;
    audit_logs: Array<{ id: string; action: string }>;
    idempotency_keys: Array<{ id: string; idempotency_key: string }>;
  };
  rollbackHistory?: Array<{
    rolledBackAt: string;
    targetMigration: string;
    revertedMigrations: string[];
    droppedTables: string[];
  }>;
}

function createSampleState(versionLabel = 'v1'): SampleState {
  return {
    formatVersion: 1,
    appliedMigrations: [
      '0001_extensions_and_enums.sql',
      '0002_identity_rbac_and_consents.sql',
      '0003_catalog_postgis_and_search.sql',
      '0004_trust_verification_and_moderation.sql',
      '0005_qualified_requests_and_monetization.sql',
      '0006_content_engagement_and_notifications.sql',
      '0007_audit_logs_and_rls_policies.sql',
      '0008_phase2_security_search_and_rpcs.sql',
      '0009_fix_service_requests_rls_recursion.sql'
    ],
    tables: {
      profiles: [
        { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', display_name: `Alice-${versionLabel}` }
      ],
      organizations: [
        {
          id: '44444444-4444-4444-8444-444444444401',
          display_name: 'Sahel Pearl Cargo',
          status: 'active'
        }
      ],
      listings: [
        { id: '33333333-3333-4333-8333-333333333301', slug: 'sahel-pearl-logistics-baiyun' }
      ],
      service_requests: [
        {
          id: '99999999-9999-4999-8999-999999999997',
          reference_code: 'AFL-2026-TEST01',
          status: 'matched'
        }
      ],
      credit_wallets: [
        { organization_id: '44444444-4444-4444-8444-444444444401', balance: 60 }
      ],
      credit_ledger: [
        { id: '11111111-1111-4111-8111-111111111199', delta: 60, entry_reason: 'initial_grant' }
      ],
      audit_logs: [
        { id: '17171717-1717-4717-8717-171717170001', action: `seed_audit_${versionLabel}` }
      ],
      idempotency_keys: [
        { id: '18181818-1818-4818-8818-181818180001', idempotency_key: `idem-${versionLabel}-0001` }
      ]
    }
  };
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('F7 & Tech AC #6: Database Backup, Restore & Rollback Continuity E2E Suite', () => {
  describe('Tier 1 — Happy Path Continuity Operations', () => {
    it('creates baseline snapshot backup with SHA-256 checksum sidecar and manifest covering all 53+ SQL tables', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');

      const raw = execFileSync(
        'node',
        [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--label', 'e2e-base'],
        { encoding: 'utf8' }
      );
      const summary = JSON.parse(raw) as {
        ok: boolean;
        mode: string;
        backupDir: string;
        manifestPath: string;
        artifactFile: string;
        artifactSha256: string;
        totalTables: number;
        totalRows: number;
      };

      expect(summary.ok).toBe(true);
      expect(summary.mode).toBe('snapshot');
      expect(path.basename(summary.backupDir)).toMatch(/^afrolink-backup-\d{8}T\d{6}Z-snapshot-e2e-base$/);
      expect(summary.totalTables).toBeGreaterThanOrEqual(54);
      expect(summary.totalRows).toBeGreaterThanOrEqual(1);
      expect(fs.existsSync(summary.manifestPath)).toBe(true);

      const snapshotPath = path.join(summary.backupDir, summary.artifactFile);
      const sidecarPath = `${snapshotPath}.sha256`;
      expect(fs.existsSync(snapshotPath)).toBe(true);
      expect(fs.existsSync(sidecarPath)).toBe(true);
      expect(sha256File(snapshotPath)).toBe(summary.artifactSha256);

      const sidecarToken = fs.readFileSync(sidecarPath, 'utf8').trim().split(/\s+/)[0];
      expect(sidecarToken).toBe(summary.artifactSha256);

      const manifest = JSON.parse(fs.readFileSync(summary.manifestPath, 'utf8')) as {
        formatVersion: number;
        manifestSha256: string;
        schemaMigrations: Array<{ version: string; filename: string; sha256: string }>;
        tables: Record<string, { rowCount: number; sha256: string | null }>;
      };
      expect(manifest.formatVersion).toBe(1);
      expect(manifest.manifestSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.schemaMigrations.length).toBeGreaterThanOrEqual(8);
      expect(manifest.schemaMigrations.map((m) => m.version)).toContain('0008');
      expect(manifest.tables.audit_logs).toBeDefined();
      expect(manifest.tables.credit_wallets).toBeDefined();
    });

    it('backs up live state via --source, survives state corruption/deletion, and restores bit-for-bit', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const statePath = path.join(workDir, 'state.json');

      const initialState = createSampleState('v1');
      fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

      const backupSummary = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', statePath],
          { encoding: 'utf8' }
        )
      ) as { ok: boolean; backupDir: string; totalTables: number; totalRows: number };

      expect(backupSummary.ok).toBe(true);
      expect(backupSummary.totalTables).toBe(8);
      expect(backupSummary.totalRows).toBe(8);

      // Mutate wallet balance & wipe listings in target state
      const corruptedState = createSampleState('corrupted');
      const firstWallet = corruptedState.tables.credit_wallets[0];
      expect(firstWallet).toBeDefined();
      if (firstWallet) {
        firstWallet.balance = 0;
      }
      corruptedState.tables.listings = [];
      fs.writeFileSync(statePath, JSON.stringify(corruptedState, null, 2), 'utf8');

      const restoreSummary = JSON.parse(
        execFileSync(
          'node',
          [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', statePath],
          { encoding: 'utf8' }
        )
      ) as {
        ok: boolean;
        mode: string;
        dryRun: boolean;
        checksumVerified: boolean;
        verifiedTables: number;
        verifiedRows: number;
      };

      expect(restoreSummary.ok).toBe(true);
      expect(restoreSummary.mode).toBe('snapshot');
      expect(restoreSummary.dryRun).toBe(false);
      expect(restoreSummary.checksumVerified).toBe(true);
      expect(restoreSummary.verifiedTables).toBe(8);
      expect(restoreSummary.verifiedRows).toBe(8);

      const restoredState = JSON.parse(fs.readFileSync(statePath, 'utf8')) as SampleState;
      expect(restoredState).toEqual(initialState);
    });

    it('supports --dry-run checksum verification without overwriting an existing --target sentinel', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const sourcePath = path.join(workDir, 'source.json');
      const targetSentinelPath = path.join(workDir, 'sentinel-target.json');

      fs.writeFileSync(sourcePath, JSON.stringify(createSampleState('v1'), null, 2), 'utf8');
      const sentinelRaw = JSON.stringify({ sentinel: 'must-stay-untouched' }, null, 2);
      fs.writeFileSync(targetSentinelPath, sentinelRaw, 'utf8');

      const backupSummary = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', sourcePath],
          { encoding: 'utf8' }
        )
      ) as { backupDir: string };

      const dryRunResult = JSON.parse(
        execFileSync(
          'node',
          [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', targetSentinelPath, '--dry-run'],
          { encoding: 'utf8' }
        )
      ) as { ok: boolean; dryRun: boolean; checksumVerified: boolean };

      expect(dryRunResult.ok).toBe(true);
      expect(dryRunResult.dryRun).toBe(true);
      expect(dryRunResult.checksumVerified).toBe(true);
      expect(fs.readFileSync(targetSentinelPath, 'utf8')).toBe(sentinelRaw);
    });

    it('restores when passed direct manifest.json path via --in and survives backup-restore round-trip', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const statePath = path.join(workDir, 'state.json');
      const restoredPath = path.join(workDir, 'restored.json');

      const initialState = createSampleState('roundtrip');
      fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

      const backup1 = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', statePath, '--label', 'rt1'],
          { encoding: 'utf8' }
        )
      ) as { manifestPath: string; artifactSha256: string };

      const restoreSummary = JSON.parse(
        execFileSync(
          'node',
          [RESTORE_SCRIPT, '--in', backup1.manifestPath, '--target', restoredPath],
          { encoding: 'utf8' }
        )
      ) as { ok: boolean; checksumVerified: boolean; verifiedRows: number };

      expect(restoreSummary.ok).toBe(true);
      expect(restoreSummary.checksumVerified).toBe(true);
      expect(restoreSummary.verifiedRows).toBe(8);
      expect(JSON.parse(fs.readFileSync(restoredPath, 'utf8'))).toEqual(initialState);
    });

    it('executes verified snapshot rollback (v2 -> v1) via backup directory', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const statePath = path.join(workDir, 'state.json');

      const v1State = createSampleState('v1');
      fs.writeFileSync(statePath, JSON.stringify(v1State, null, 2), 'utf8');
      const v1Backup = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', statePath, '--label', 'v1'],
          { encoding: 'utf8' }
        )
      ) as { backupDir: string };

      const v2State = createSampleState('v2');
      const v2Wallet = v2State.tables.credit_wallets[0];
      expect(v2Wallet).toBeDefined();
      if (v2Wallet) {
        v2Wallet.balance = 500;
      }
      fs.writeFileSync(statePath, JSON.stringify(v2State, null, 2), 'utf8');

      const rollbackResult = JSON.parse(
        execFileSync(
          'node',
          [ROLLBACK_SCRIPT, '--to', v1Backup.backupDir, '--target', statePath, '--verify'],
          { encoding: 'utf8' }
        )
      ) as {
        ok: boolean;
        rollbackType: string;
        mode: string;
        verified: boolean;
        verifiedTables: number;
      };

      expect(rollbackResult.ok).toBe(true);
      expect(rollbackResult.rollbackType).toBe('snapshot');
      expect(rollbackResult.mode).toBe('snapshot');
      expect(rollbackResult.verified).toBe(true);
      expect(rollbackResult.verifiedTables).toBe(8);
      expect(JSON.parse(fs.readFileSync(statePath, 'utf8'))).toEqual(v1State);
    });

    it('executes verified migration rollback (0009 + 0008 -> 0007) on state file and reports verify-only metadata accurately', () => {
      const workDir = makeTempDir();
      const statePath = path.join(workDir, 'state.json');

      const initialState = createSampleState('mig');
      fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

      const migRollback = JSON.parse(
        execFileSync(
          'node',
          [ROLLBACK_SCRIPT, '--to', '0007', '--target', statePath, '--verify'],
          { encoding: 'utf8' }
        )
      ) as {
        ok: boolean;
        rollbackType: string;
        targetMigration: string;
        revertedMigrations: string[];
        verified: boolean;
      };

      expect(migRollback.ok).toBe(true);
      expect(migRollback.rollbackType).toBe('migration');
      expect(migRollback.targetMigration).toBe('0007_audit_logs_and_rls_policies.sql');
      expect(migRollback.revertedMigrations).toEqual([
      '0009_fix_service_requests_rls_recursion.sql',
      '0008_phase2_security_search_and_rpcs.sql'
    ]);
      expect(migRollback.verified).toBe(true);

      const postRollback = JSON.parse(fs.readFileSync(statePath, 'utf8')) as SampleState;
      expect(postRollback.appliedMigrations.at(-1)).toBe('0007_audit_logs_and_rls_policies.sql');
      expect('idempotency_keys' in postRollback.tables).toBe(false);
      expect(postRollback.rollbackHistory?.length).toBe(1);
      expect(postRollback.rollbackHistory?.[0]?.droppedTables).toContain('idempotency_keys');

      const verifyOnly = JSON.parse(
        execFileSync('node', [ROLLBACK_SCRIPT, '--to', '0007', '--verify'], { encoding: 'utf8' })
      ) as {
        ok: boolean;
        targetVerified: boolean;
        downScriptsFound: number;
        downScriptsReady: boolean;
        revertedMigrations: string[];
      };

      expect(verifyOnly.ok).toBe(true);
      expect(verifyOnly.targetVerified).toBe(true);
      expect(verifyOnly.downScriptsReady).toBe(
        verifyOnly.downScriptsFound === verifyOnly.revertedMigrations.length
      );
    });
  });

  describe('Tier 2 — Tampering, Invalid Arguments & Fail-Closed Boundaries', () => {
    it('rejects corrupted snapshot.json, tampered manifest.json, and tampered .sha256 sidecar before touching --target', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const sourcePath = path.join(workDir, 'source.json');
      const targetPath = path.join(workDir, 'target.json');

      fs.writeFileSync(sourcePath, JSON.stringify(createSampleState('v1'), null, 2), 'utf8');
      const sentinelRaw = JSON.stringify({ sentinel: 'untouched' }, null, 2);
      fs.writeFileSync(targetPath, sentinelRaw, 'utf8');

      const backupSummary = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', sourcePath],
          { encoding: 'utf8' }
        )
      ) as { backupDir: string; manifestPath: string };

      const snapshotPath = path.join(backupSummary.backupDir, 'snapshot.json');
      const sidecarPath = `${snapshotPath}.sha256`;
      const originalSnapshot = fs.readFileSync(snapshotPath, 'utf8');
      const originalManifest = fs.readFileSync(backupSummary.manifestPath, 'utf8');
      const originalSidecar = fs.readFileSync(sidecarPath, 'utf8');

      // (a) Flip 1 byte in snapshot.json
      fs.writeFileSync(snapshotPath, originalSnapshot.replace('Alice-v1', 'Alice-XX'), 'utf8');
      const snapTamper = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(snapTamper.status).not.toBe(0);
      expect(snapTamper.stderr).toMatch(/integrity|checksum|mismatch/i);
      expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelRaw);

      // (b) Restore snapshot.json, tamper manifest.json without recomputing manifestSha256
      fs.writeFileSync(snapshotPath, originalSnapshot, 'utf8');
      const manifestObj = JSON.parse(originalManifest) as { totalRows: number };
      manifestObj.totalRows = 9999;
      fs.writeFileSync(backupSummary.manifestPath, JSON.stringify(manifestObj, null, 2), 'utf8');
      const manifestTamper = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', backupSummary.manifestPath, '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(manifestTamper.status).not.toBe(0);
      expect(manifestTamper.stderr).toMatch(/integrity|manifest/i);
      expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelRaw);

      // (c) Restore manifest.json, tamper .sha256 sidecar
      fs.writeFileSync(backupSummary.manifestPath, originalManifest, 'utf8');
      fs.writeFileSync(sidecarPath, originalSidecar.replace(/^[a-f0-9]{4}/, 'dead'), 'utf8');
      const sidecarTamper = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(sidecarTamper.status).not.toBe(0);
      expect(sidecarTamper.stderr).toMatch(/integrity|sidecar|checksum/i);
      expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelRaw);
    });

    it('rejects missing --in, nonexistent artifact path, and directory without manifest.json on db-restore.mjs', () => {
      const workDir = makeTempDir();
      const emptyDir = path.join(workDir, 'empty-dir');
      fs.mkdirSync(emptyDir, { recursive: true });
      const targetPath = path.join(workDir, 'target.json');
      const sentinelRaw = JSON.stringify({ sentinel: 'safe' });
      fs.writeFileSync(targetPath, sentinelRaw, 'utf8');

      const missingIn = spawnSync('node', [RESTORE_SCRIPT, '--target', targetPath], {
        encoding: 'utf8'
      });
      expect(missingIn.status).not.toBe(0);
      expect(missingIn.stderr).toMatch(/--in/i);

      const nonexistentIn = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', path.join(workDir, 'does-not-exist'), '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(nonexistentIn.status).not.toBe(0);

      const noManifestIn = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', emptyDir, '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(noManifestIn.status).not.toBe(0);
      expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelRaw);
    });

    it('rejects missing --to, unknown migration, tampered snapshot rollback, and invalid precondition without touching --target', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const statePath = path.join(workDir, 'state-0007.json');

      const state0007 = createSampleState('0007');
      state0007.appliedMigrations = state0007.appliedMigrations.slice(0, 7);
      const originalRaw = JSON.stringify(state0007, null, 2);
      fs.writeFileSync(statePath, originalRaw, 'utf8');

      const missingTo = spawnSync('node', [ROLLBACK_SCRIPT, '--verify'], { encoding: 'utf8' });
      expect(missingTo.status).not.toBe(0);

      const unknownMigration = spawnSync('node', [ROLLBACK_SCRIPT, '--to', '9999', '--verify'], {
        encoding: 'utf8'
      });
      expect(unknownMigration.status).not.toBe(0);

      // Precondition mismatch: rolling back to 0008 on a 0007 state must fail cleanly
      const badPrecondition = spawnSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', '0008', '--target', statePath, '--verify'],
        { encoding: 'utf8' }
      );
      expect(badPrecondition.status).not.toBe(0);
      expect(fs.readFileSync(statePath, 'utf8')).toBe(originalRaw);

      // Tampered snapshot rollback must fail before mutating target
      const v1Backup = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', statePath],
          { encoding: 'utf8' }
        )
      ) as { backupDir: string };
      const snapFile = path.join(v1Backup.backupDir, 'snapshot.json');
      fs.writeFileSync(snapFile, fs.readFileSync(snapFile, 'utf8').replace('Alice-0007', 'Alice-BAD!'), 'utf8');

      const tamperedRollback = spawnSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', v1Backup.backupDir, '--target', statePath, '--verify'],
        { encoding: 'utf8' }
      );
      expect(tamperedRollback.status).not.toBe(0);
      expect(fs.readFileSync(statePath, 'utf8')).toBe(originalRaw);
    });

    it('rejects missing --out, invalid --mode, unwritable --out, and invalid --source on db-backup.mjs', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const blockingFile = path.join(workDir, 'not-a-directory');
      const invalidSource = path.join(workDir, 'invalid-source.json');

      fs.writeFileSync(blockingFile, 'regular-file', 'utf8');
      fs.writeFileSync(invalidSource, JSON.stringify({ missingTables: true }), 'utf8');

      const missingOut = spawnSync('node', [BACKUP_SCRIPT, '--mode', 'snapshot'], {
        encoding: 'utf8'
      });
      expect(missingOut.status).not.toBe(0);

      const invalidMode = spawnSync(
        'node',
        [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'invalid_mode'],
        { encoding: 'utf8' }
      );
      expect(invalidMode.status).not.toBe(0);

      const unwritableOut = spawnSync(
        'node',
        [BACKUP_SCRIPT, '--out', blockingFile, '--mode', 'snapshot'],
        { encoding: 'utf8' }
      );
      expect(unwritableOut.status).not.toBe(0);

      const missingSource = spawnSync(
        'node',
        [
          BACKUP_SCRIPT,
          '--out',
          backupsOut,
          '--mode',
          'snapshot',
          '--source',
          path.join(workDir, 'missing.json')
        ],
        { encoding: 'utf8' }
      );
      expect(missingSource.status).not.toBe(0);

      const malformedSource = spawnSync(
        'node',
        [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', invalidSource],
        { encoding: 'utf8' }
      );
      expect(malformedSource.status).not.toBe(0);
    });

    it('fails closed in --mode pg when DATABASE_URL is empty or target is not a postgres URI', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const dummyManifest = path.join(workDir, 'pg-manifest');
      fs.mkdirSync(dummyManifest, { recursive: true });

      const cleanEnv = { ...process.env, DATABASE_URL: '' };

      const pgBackup = spawnSync('node', [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'pg'], {
        encoding: 'utf8',
        env: cleanEnv
      });
      expect(pgBackup.status).not.toBe(0);
      expect(pgBackup.stderr).toMatch(/fail-closed/i);

      const pgRollbackNoDb = spawnSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', '0007', '--mode', 'pg', '--verify'],
        { encoding: 'utf8', env: cleanEnv }
      );
      expect(pgRollbackNoDb.status).not.toBe(0);
      expect(pgRollbackNoDb.stderr).toMatch(/fail-closed/i);

      const pgRollbackBadTarget = spawnSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', '0007', '--mode', 'pg', '--target', './not-a-pg-uri'],
        { encoding: 'utf8', env: cleanEnv }
      );
      expect(pgRollbackBadTarget.status).not.toBe(0);
      expect(pgRollbackBadTarget.stderr).toMatch(/fail-closed/i);

      const unsupportedRollbackMode = spawnSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', '0007', '--mode', 'xml'],
        { encoding: 'utf8' }
      );
      expect(unsupportedRollbackMode.status).not.toBe(0);
    });

    it('rejects snapshot with corrupted JSON syntax or truncated artifact size before touching --target', () => {
      const workDir = makeTempDir();
      const backupsOut = path.join(workDir, 'backups');
      const sourcePath = path.join(workDir, 'source.json');
      const targetPath = path.join(workDir, 'target.json');

      fs.writeFileSync(sourcePath, JSON.stringify(createSampleState('v1'), null, 2), 'utf8');
      const sentinelRaw = JSON.stringify({ sentinel: 'immutable' });
      fs.writeFileSync(targetPath, sentinelRaw, 'utf8');

      const backupSummary = JSON.parse(
        execFileSync(
          'node',
          [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', sourcePath],
          { encoding: 'utf8' }
        )
      ) as { backupDir: string };

      const snapshotPath = path.join(backupSummary.backupDir, 'snapshot.json');
      fs.writeFileSync(snapshotPath, '{"tables": { broken json', 'utf8');

      const restoreBroken = spawnSync(
        'node',
        [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', targetPath],
        { encoding: 'utf8' }
      );
      expect(restoreBroken.status).not.toBe(0);
      expect(fs.readFileSync(targetPath, 'utf8')).toBe(sentinelRaw);
    });
  });
});
