import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '..');
const BACKUP_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-backup.mjs');
const RESTORE_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-restore.mjs');
const ROLLBACK_SCRIPT = path.join(REPO_ROOT, 'scripts', 'db-rollback.mjs');

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afrolink-f7-'));
  tempDirs.push(dir);
  return dir;
}

function createSampleState(versionLabel = 'v1') {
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
        { id: '44444444-4444-4444-8444-444444444401', display_name: 'Sahel Pearl Cargo', status: 'active' }
      ],
      listings: [
        { id: '33333333-3333-4333-8333-333333333301', slug: 'sahel-pearl-logistics-baiyun' }
      ],
      service_requests: [
        { id: '99999999-9999-4999-8999-999999999997', reference_code: 'AFL-2026-TEST01', status: 'matched' }
      ],
      credit_wallets: [
        { organization_id: '44444444-4444-4444-8444-444444444401', balance: 60 }
      ],
      credit_ledger: [
        { id: '11111111-1111-4111-8111-111111111199', delta: 60, entry_reason: 'initial_grant' }
      ],
      audit_logs: [
        { id: '17171717-1717-4717-8717-171717170001', action: 'seed_audit_check' }
      ],
      idempotency_keys: [
        { id: '18181818-1818-4818-8818-181818180001', idempotency_key: 'idem-sample-0001' }
      ]
    }
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('F7 database backup, restore & rollback continuity scripts', () => {
  it('backs up state with SHA-256 manifest, survives mutation/deletion, and restores bit-for-bit', () => {
    const workDir = makeTempDir();
    const backupsOut = path.join(workDir, 'backups');
    const statePath = path.join(workDir, 'state.json');

    const initialState = createSampleState('v1');
    fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

    const backupRaw = execFileSync(
      'node',
      [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', statePath],
      { encoding: 'utf8' }
    );
    const backupSummary = JSON.parse(backupRaw);
    expect(backupSummary.ok).toBe(true);
    expect(backupSummary.mode).toBe('snapshot');
    expect(backupSummary.totalTables).toBe(8);
    expect(backupSummary.totalRows).toBe(8);
    expect(fs.existsSync(backupSummary.manifestPath)).toBe(true);

    // Mutate and delete rows in live state
    const mutatedState = createSampleState('corrupted');
    mutatedState.tables.credit_wallets[0]!.balance = 0;
    mutatedState.tables.listings = [];
    fs.writeFileSync(statePath, JSON.stringify(mutatedState, null, 2), 'utf8');

    const restoreRaw = execFileSync(
      'node',
      [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', statePath],
      { encoding: 'utf8' }
    );
    const restoreSummary = JSON.parse(restoreRaw);
    expect(restoreSummary.ok).toBe(true);
    expect(restoreSummary.checksumVerified).toBe(true);
    expect(restoreSummary.verifiedTables).toBe(8);
    expect(restoreSummary.verifiedRows).toBe(8);

    const restoredState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    expect(restoredState).toEqual(initialState);
  });

  it('rejects tampered snapshot.json or manifest.json before touching target state', () => {
    const workDir = makeTempDir();
    const backupsOut = path.join(workDir, 'backups');
    const sourcePath = path.join(workDir, 'source.json');
    const targetPath = path.join(workDir, 'target.json');

    fs.writeFileSync(sourcePath, JSON.stringify(createSampleState('v1'), null, 2), 'utf8');
    fs.writeFileSync(targetPath, JSON.stringify({ sentinel: 'untouched' }, null, 2), 'utf8');

    const backupSummary = JSON.parse(
      execFileSync(
        'node',
        [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'snapshot', '--source', sourcePath],
        { encoding: 'utf8' }
      )
    );

    // Tamper 1 byte in snapshot.json
    const snapshotFile = path.join(backupSummary.backupDir, 'snapshot.json');
    const snapshotText = fs.readFileSync(snapshotFile, 'utf8');
    fs.writeFileSync(snapshotFile, snapshotText.replace('Alice-v1', 'Alice-XX'), 'utf8');

    const tamperSnapResult = spawnSync(
      'node',
      [RESTORE_SCRIPT, '--in', backupSummary.backupDir, '--target', targetPath],
      { encoding: 'utf8' }
    );
    expect(tamperSnapResult.status).not.toBe(0);
    expect(JSON.parse(fs.readFileSync(targetPath, 'utf8'))).toEqual({ sentinel: 'untouched' });

    // Restore snapshot.json and tamper manifest.json
    fs.writeFileSync(snapshotFile, snapshotText, 'utf8');
    const manifestObj = JSON.parse(fs.readFileSync(backupSummary.manifestPath, 'utf8'));
    manifestObj.totalRows = 999;
    fs.writeFileSync(backupSummary.manifestPath, JSON.stringify(manifestObj, null, 2), 'utf8');

    const tamperManifestResult = spawnSync(
      'node',
      [RESTORE_SCRIPT, '--in', backupSummary.manifestPath, '--target', targetPath],
      { encoding: 'utf8' }
    );
    expect(tamperManifestResult.status).not.toBe(0);
    expect(JSON.parse(fs.readFileSync(targetPath, 'utf8'))).toEqual({ sentinel: 'untouched' });
  });

  it('executes verified snapshot rollback (v2 -> v1) and migration rollback (0009 + 0008 -> 0007), rejecting unknown targets', () => {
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
    );

    const v2State = createSampleState('v2');
    v2State.tables.credit_wallets[0]!.balance = 250;
    fs.writeFileSync(statePath, JSON.stringify(v2State, null, 2), 'utf8');

    // Snapshot rollback v2 -> v1
    const snapRollback = JSON.parse(
      execFileSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', v1Backup.backupDir, '--target', statePath, '--verify'],
        { encoding: 'utf8' }
      )
    );
    expect(snapRollback.ok).toBe(true);
    expect(snapRollback.rollbackType).toBe('snapshot');
    expect(snapRollback.verified).toBe(true);
    expect(JSON.parse(fs.readFileSync(statePath, 'utf8'))).toEqual(v1State);

    // Migration rollback 0008 -> 0007 on state file
    const migRollback = JSON.parse(
      execFileSync(
        'node',
        [ROLLBACK_SCRIPT, '--to', '0007', '--target', statePath, '--verify'],
        { encoding: 'utf8' }
      )
    );
    expect(migRollback.ok).toBe(true);
    expect(migRollback.rollbackType).toBe('migration');
    expect(migRollback.targetMigration).toBe('0007_audit_logs_and_rls_policies.sql');
    expect(migRollback.revertedMigrations).toEqual([
      '0009_fix_service_requests_rls_recursion.sql',
      '0008_phase2_security_search_and_rpcs.sql'
    ]);
    expect(migRollback.verified).toBe(true);

    const afterMigState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    expect(afterMigState.appliedMigrations.at(-1)).toBe('0007_audit_logs_and_rls_policies.sql');
    expect('idempotency_keys' in afterMigState.tables).toBe(false);

    // Non-existent migration target must fail closed
    const badRollback = spawnSync('node', [ROLLBACK_SCRIPT, '--to', '9999', '--verify'], {
      encoding: 'utf8'
    });
    expect(badRollback.status).not.toBe(0);
  });

  it('fails closed in --mode pg when DATABASE_URL or pg_dump/psql is unavailable', () => {
    const workDir = makeTempDir();
    const backupsOut = path.join(workDir, 'backups');

    const backupRes = spawnSync('node', [BACKUP_SCRIPT, '--out', backupsOut, '--mode', 'pg'], {
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: '' }
    });
    expect(backupRes.status).not.toBe(0);
    expect(backupRes.stderr).toMatch(/fail-closed/i);

    const rollbackRes = spawnSync(
      'node',
      [ROLLBACK_SCRIPT, '--to', '0007', '--mode', 'pg', '--verify'],
      {
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: '' }
      }
    );
    expect(rollbackRes.status).not.toBe(0);
    expect(rollbackRes.stderr).toMatch(/fail-closed/i);
  });

  it('leaves state file untouched when rolling back --to 0008 on a 0007 state and reports downScriptsReady accurately', () => {
    const workDir = makeTempDir();
    const statePath = path.join(workDir, 'state-0007.json');
    const state0007 = createSampleState('0007');
    state0007.appliedMigrations = state0007.appliedMigrations.slice(0, 7);
    const originalRaw = JSON.stringify(state0007, null, 2);
    fs.writeFileSync(statePath, originalRaw, 'utf8');

    const invalidTargetRes = spawnSync(
      'node',
      [ROLLBACK_SCRIPT, '--to', '0008', '--target', statePath, '--verify'],
      { encoding: 'utf8' }
    );
    expect(invalidTargetRes.status).not.toBe(0);
    expect(fs.readFileSync(statePath, 'utf8')).toBe(originalRaw);

    const verifyOnlyRes = JSON.parse(
      execFileSync('node', [ROLLBACK_SCRIPT, '--to', '0007', '--verify'], { encoding: 'utf8' })
    );
    expect(verifyOnlyRes.ok).toBe(true);
    expect(verifyOnlyRes.targetVerified).toBe(true);
    expect(verifyOnlyRes.downScriptsReady).toBe(
      verifyOnlyRes.downScriptsFound === verifyOnlyRes.revertedMigrations.length
    );
  });
});
