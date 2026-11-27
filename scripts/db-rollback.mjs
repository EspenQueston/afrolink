#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT,
  atomicWriteFileSync,
  computeTableSummaries,
  hasExecutable,
  listMigrations,
  listRollbacks,
  parseCliArgs,
  verifyBackupArtifact
} from './lib/continuity-common.mjs';

function isBackupTarget(candidate) {
  const resolved = path.resolve(candidate);
  if (!fs.existsSync(resolved)) {
    return false;
  }
  const stat = fs.statSync(resolved);
  if (stat.isDirectory() && fs.existsSync(path.join(resolved, 'manifest.json'))) {
    return true;
  }
  return path.basename(resolved) === 'manifest.json';
}

function resolveMigrationTarget(toValue, migrations) {
  const exact = migrations.find(
    (m) => m.filename === toValue || m.version === toValue || m.filename.startsWith(`${toValue}_`)
  );
  return exact ?? null;
}

function main() {
  const { flags } = parseCliArgs(process.argv.slice(2));
  const toArg = typeof flags.to === 'string' ? flags.to.trim() : '';
  if (!toArg) {
    console.error('Error: --to <migration_or_snapshot> is required.');
    process.exit(1);
  }

  const verify = Boolean(flags.verify);
  const targetArg = typeof flags.target === 'string' ? flags.target.trim() : '';
  const modeArg = typeof flags.mode === 'string' ? flags.mode.trim() : undefined;

  if (modeArg !== undefined && modeArg !== 'pg' && modeArg !== 'snapshot') {
    console.error(`Error: Unsupported --mode "${modeArg}". Expected "pg" or "snapshot".`);
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL?.trim() || '';
  const targetIsPgUrl = Boolean(targetArg && /^postgres(ql)?:\/\//i.test(targetArg));

  if (modeArg === 'pg') {
    if (targetArg && !targetIsPgUrl) {
      console.error('Error: --target must be a postgres:// or postgresql:// URI in --mode pg (fail-closed).');
      process.exit(1);
    }
    if (!targetIsPgUrl && !databaseUrl) {
      console.error('Error: DATABASE_URL is required in --mode pg (fail-closed).');
      process.exit(1);
    }
    if (!hasExecutable('psql')) {
      console.error('Error: psql binary is required in --mode pg (fail-closed).');
      process.exit(1);
    }
  }

  // Case A: Rollback to a verified snapshot backup
  if (isBackupTarget(toArg)) {
    let verifiedBackup;
    try {
      verifiedBackup = verifyBackupArtifact(toArg);
    } catch (err) {
      console.error(`Error: Snapshot rollback verification failed: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }

    const { manifest, snapshot, backupDir } = verifiedBackup;
    if (manifest.mode === 'snapshot' && targetArg) {
      const targetPath = path.resolve(targetArg);
      atomicWriteFileSync(targetPath, JSON.stringify(snapshot, null, 2));

      if (verify) {
        const restored = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
        const summaries = computeTableSummaries(restored.tables ?? {});
        if (summaries.totalTables !== manifest.totalTables) {
          console.error('Error: Snapshot rollback verification failed on table count.');
          process.exit(1);
        }
        for (const [tableName, expected] of Object.entries(manifest.tables)) {
          const actual = summaries.tables[tableName];
          if (!actual || actual.rowCount !== expected.rowCount || actual.sha256 !== expected.sha256) {
            console.error(`Error: Snapshot rollback verification failed on table "${tableName}".`);
            process.exit(1);
          }
        }
      }
    }

    console.log(
      JSON.stringify({
        ok: true,
        rollbackType: 'snapshot',
        mode: manifest.mode,
        snapshotDir: backupDir,
        verifiedTables: manifest.totalTables,
        verifiedRows: manifest.totalRows,
        verified: true
      })
    );
    return;
  }

  // Case B: Rollback to a migration version prefix or filename
  const migrations = listMigrations(REPO_ROOT);
  const targetMigration = resolveMigrationTarget(toArg, migrations);
  if (!targetMigration) {
    console.error(`Error: Target migration or snapshot "${toArg}" could not be resolved.`);
    process.exit(1);
  }

  const targetIndex = migrations.findIndex((m) => m.filename === targetMigration.filename);
  const revertedMigrations = migrations.slice(targetIndex + 1).reverse();
  const availableRollbacks = listRollbacks(REPO_ROOT);
  const downScripts = revertedMigrations.map((m) => {
    const match = availableRollbacks.find(
      (r) => r.version === m.version || r.filename.startsWith(`${m.version}_`)
    );
    return {
      migration: m.filename,
      downScript: match ? match.filename : null,
      fullPath: match ? match.fullPath : null
    };
  });

  if (targetIsPgUrl || (modeArg === 'pg' && !verify)) {
    const pgUrl = targetIsPgUrl ? targetArg : databaseUrl;
    if (!pgUrl) {
      console.error('Error: DATABASE_URL or --target postgres://... is required in --mode pg (fail-closed).');
      process.exit(1);
    }
    if (!hasExecutable('psql')) {
      console.error('Error: psql binary is required for live Postgres migration rollback (fail-closed).');
      process.exit(1);
    }
    const missingDown = downScripts.filter((d) => !d.fullPath);
    if (missingDown.length > 0) {
      console.error(
        `Error: Missing down-scripts in supabase/rollbacks/ for: ${missingDown.map((d) => d.migration).join(', ')}`
      );
      process.exit(1);
    }

    const txSql = [
      'BEGIN;',
      ...downScripts.map((d) => fs.readFileSync(d.fullPath, 'utf8')),
      'COMMIT;'
    ].join('\n');
    execFileSync('psql', [pgUrl, '-v', 'ON_ERROR_STOP=1', '-c', txSql], { stdio: 'pipe' });
  } else if (targetArg) {
    const targetPath = path.resolve(targetArg);
    if (!fs.existsSync(targetPath)) {
      console.error(`Error: Target state file does not exist: ${targetPath}`);
      process.exit(1);
    }
    const state = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    if (
      !state ||
      typeof state !== 'object' ||
      !Array.isArray(state.appliedMigrations) ||
      state.appliedMigrations.length === 0
    ) {
      console.error('Error: Target state file must contain a non-empty appliedMigrations array.');
      process.exit(1);
    }

    const currentMigrations = state.appliedMigrations;
    if (!currentMigrations.includes(targetMigration.filename)) {
      const currentTail = currentMigrations[currentMigrations.length - 1] ?? 'none';
      console.error(
        `Error: Rollback precondition failed: target "${targetMigration.filename}" is not present in appliedMigrations (current tail "${currentTail}").`
      );
      process.exit(1);
    }

    const revertedSet = new Set(revertedMigrations.map((m) => m.filename));
    const nextAppliedMigrations = currentMigrations.filter((name) => !revertedSet.has(name));
    const nextTail = nextAppliedMigrations[nextAppliedMigrations.length - 1];
    if (nextTail !== targetMigration.filename) {
      console.error(
        `Error: Rollback precondition failed (expected tail "${targetMigration.filename}", got "${nextTail}").`
      );
      process.exit(1);
    }

    const droppedTables = [];
    const nextTables =
      state.tables && typeof state.tables === 'object' ? { ...state.tables } : undefined;

    for (const mig of revertedMigrations) {
      const sql = fs.readFileSync(mig.fullPath, 'utf8');
      const createdInMig = Array.from(
        sql.matchAll(/^CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+)/gm)
      ).map((match) => match[1]);
      for (const tableName of createdInMig) {
        if (nextTables && tableName in nextTables) {
          delete nextTables[tableName];
          droppedTables.push(tableName);
        }
      }
    }

    const updatedState = {
      ...state,
      ...(nextTables !== undefined ? { tables: nextTables } : {}),
      appliedMigrations: nextAppliedMigrations,
      rollbackHistory: [
        ...(Array.isArray(state.rollbackHistory) ? state.rollbackHistory : []),
        {
          rolledBackAt: new Date().toISOString(),
          targetMigration: targetMigration.filename,
          revertedMigrations: revertedMigrations.map((m) => m.filename),
          droppedTables
        }
      ]
    };

    atomicWriteFileSync(targetPath, JSON.stringify(updatedState, null, 2));

    if (verify) {
      const reread = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      const lastApplied = reread.appliedMigrations?.[reread.appliedMigrations.length - 1];
      if (lastApplied !== targetMigration.filename) {
        console.error(
          `Error: Post-rollback verification failed (expected tail "${targetMigration.filename}", got "${lastApplied}").`
        );
        process.exit(1);
      }
    }
  }

  const downScriptsFound = downScripts.filter((d) => d.downScript !== null).length;
  const downScriptsReady = downScriptsFound === revertedMigrations.length;

  console.log(
    JSON.stringify({
      ok: true,
      rollbackType: 'migration',
      targetMigration: targetMigration.filename,
      revertedMigrations: revertedMigrations.map((m) => m.filename),
      downScriptsFound,
      downScriptsReady,
      targetVerified: true,
      verified: targetArg ? true : verify && downScriptsReady
    })
  );
}

main();
