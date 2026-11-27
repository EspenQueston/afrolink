#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  atomicWriteFileSync,
  computeTableSummaries,
  hasExecutable,
  parseCliArgs,
  verifyBackupArtifact
} from './lib/continuity-common.mjs';

function main() {
  const { flags } = parseCliArgs(process.argv.slice(2));
  const inArg = typeof flags.in === 'string' ? flags.in : '';
  if (!inArg) {
    console.error('Error: --in <artifact_dir_or_manifest> is required.');
    process.exit(1);
  }

  const dryRun = Boolean(flags['dry-run']);
  let verified;
  try {
    verified = verifyBackupArtifact(inArg);
  } catch (err) {
    console.error(`Error: Backup integrity check failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  const { manifest, artifactPath, snapshot } = verified;

  if (manifest.mode === 'snapshot') {
    const targetArg = typeof flags.target === 'string' ? flags.target : '';
    if (targetArg && !dryRun) {
      const targetPath = path.resolve(targetArg);
      atomicWriteFileSync(targetPath, JSON.stringify(snapshot, null, 2));

      // Re-read target and independently verify table count, row counts, and per-table hashes
      const restored = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      const restoredSummaries = computeTableSummaries(restored.tables ?? {});

      if (restoredSummaries.totalTables !== manifest.totalTables) {
        console.error('Error: Restored target table count mismatch.');
        process.exit(1);
      }

      for (const [tableName, expected] of Object.entries(manifest.tables)) {
        const actual = restoredSummaries.tables[tableName];
        if (!actual || actual.rowCount !== expected.rowCount || actual.sha256 !== expected.sha256) {
          console.error(`Error: Post-restore checksum mismatch on table "${tableName}".`);
          process.exit(1);
        }
      }
    }

    console.log(
      JSON.stringify({
        ok: true,
        mode: 'snapshot',
        dryRun,
        checksumVerified: true,
        verifiedTables: manifest.totalTables,
        verifiedRows: manifest.totalRows,
        target: targetArg ? path.resolve(targetArg) : null
      })
    );
    return;
  }

  // pg mode
  const targetDb =
    (typeof flags.target === 'string' && flags.target.trim()) ||
    process.env.DATABASE_URL?.trim() ||
    '';
  if (!targetDb) {
    console.error('Error: Target DATABASE_URL (--target or env DATABASE_URL) is required in pg mode.');
    process.exit(1);
  }
  if (!hasExecutable('pg_restore') || !hasExecutable('psql')) {
    console.error('Error: pg_restore and psql binaries are required in pg mode (fail-closed).');
    process.exit(1);
  }

  if (!dryRun) {
    execFileSync(
      'pg_restore',
      ['--clean', '--if-exists', '--no-owner', '--no-privileges', `--dbname=${targetDb}`, artifactPath],
      { stdio: 'pipe' }
    );

    const sql =
      "SELECT json_object_agg(tablename, (xpath('/row/cnt/text()', xml_count))[1]::text::int) FROM (SELECT tablename, query_to_xml('SELECT count(*) AS cnt FROM public.' || quote_ident(tablename), false, true, '') AS xml_count FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename) t;";
    const countsRaw = execFileSync('psql', [targetDb, '-At', '-c', sql], {
      encoding: 'utf8'
    }).trim();
    const countsMap = countsRaw ? JSON.parse(countsRaw) : {};

    for (const [tableName, expected] of Object.entries(manifest.tables)) {
      if (!(tableName in countsMap) || Number(countsMap[tableName]) !== expected.rowCount) {
        console.error(
          `Error: Post-restore pg row count mismatch on table "${tableName}" (expected ${expected.rowCount}, got ${countsMap[tableName]}).`
        );
        process.exit(1);
      }
    }
  }

  console.log(
    JSON.stringify({
      ok: true,
      mode: 'pg',
      dryRun,
      checksumVerified: true,
      verifiedTables: manifest.totalTables,
      verifiedRows: manifest.totalRows
    })
  );
}

main();
