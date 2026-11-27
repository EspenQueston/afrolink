#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT,
  atomicWriteFileSync,
  buildBaselineSnapshot,
  computeManifestDigest,
  computeTableSummaries,
  formatUtcTimestampForPath,
  hasExecutable,
  listMigrations,
  parseCliArgs,
  sha256File
} from './lib/continuity-common.mjs';

function main() {
  const { flags } = parseCliArgs(process.argv.slice(2));
  const outArg = typeof flags.out === 'string' ? flags.out : '';
  if (!outArg) {
    console.error('Error: --out <dir> is required.');
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL?.trim() || '';
  const hasPgDump = hasExecutable('pg_dump');
  const hasPsql = hasExecutable('psql');

  let mode = typeof flags.mode === 'string' ? flags.mode : undefined;
  if (!mode) {
    mode = databaseUrl && hasPgDump ? 'pg' : 'snapshot';
  }

  if (mode !== 'pg' && mode !== 'snapshot') {
    console.error(`Error: Unsupported --mode "${mode}". Expected "pg" or "snapshot".`);
    process.exit(1);
  }

  if (mode === 'pg') {
    if (!databaseUrl) {
      console.error('Error: DATABASE_URL is required in --mode pg (fail-closed).');
      process.exit(1);
    }
    if (!hasPgDump || !hasPsql) {
      console.error('Error: pg_dump and psql binaries are required in --mode pg (fail-closed).');
      process.exit(1);
    }
  }

  const labelRaw = typeof flags.label === 'string' ? flags.label.replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const stamp = formatUtcTimestampForPath();
  const folderName = labelRaw
    ? `afrolink-backup-${stamp}-${mode}-${labelRaw}`
    : `afrolink-backup-${stamp}-${mode}`;
  const backupDir = path.resolve(outArg, folderName);
  fs.mkdirSync(backupDir, { recursive: true });

  const schemaMigrations = listMigrations(REPO_ROOT).map((m) => ({
    version: m.version,
    filename: m.filename,
    sha256: m.sha256
  }));

  let artifactFile;
  let tableSummaries;

  if (mode === 'snapshot') {
    artifactFile = 'snapshot.json';
    let snapshotData;
    if (typeof flags.source === 'string' && flags.source.trim().length > 0) {
      const sourcePath = path.resolve(flags.source);
      if (!fs.existsSync(sourcePath)) {
        console.error(`Error: --source file does not exist: ${sourcePath}`);
        process.exit(1);
      }
      snapshotData = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
      if (!snapshotData || typeof snapshotData.tables !== 'object' || snapshotData.tables === null) {
        console.error('Error: --source state JSON must contain a "tables" object.');
        process.exit(1);
      }
      if (!Array.isArray(snapshotData.appliedMigrations)) {
        snapshotData.appliedMigrations = schemaMigrations.map((m) => m.filename);
      }
    } else {
      snapshotData = buildBaselineSnapshot(REPO_ROOT);
    }

    const artifactPath = path.join(backupDir, artifactFile);
    atomicWriteFileSync(artifactPath, JSON.stringify(snapshotData, null, 2));
    tableSummaries = computeTableSummaries(snapshotData.tables);
  } else {
    artifactFile = 'database.dump';
    const dumpPath = path.join(backupDir, artifactFile);
    execFileSync(
      'pg_dump',
      ['--format=custom', '--no-owner', '--no-privileges', `--file=${dumpPath}`, databaseUrl],
      { stdio: 'pipe' }
    );

    const sql =
      "SELECT json_object_agg(tablename, (xpath('/row/cnt/text()', xml_count))[1]::text::int) FROM (SELECT tablename, query_to_xml('SELECT count(*) AS cnt FROM public.' || quote_ident(tablename), false, true, '') AS xml_count FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename) t;";
    const countsRaw = execFileSync('psql', [databaseUrl, '-At', '-c', sql], {
      encoding: 'utf8'
    }).trim();
    const countsMap = countsRaw ? JSON.parse(countsRaw) : {};
    atomicWriteFileSync(path.join(backupDir, 'row-counts.json'), JSON.stringify(countsMap, null, 2));

    const tables = {};
    let totalRows = 0;
    for (const [tableName, rowCount] of Object.entries(countsMap)) {
      const countNum = Number(rowCount) || 0;
      totalRows += countNum;
      tables[tableName] = { rowCount: countNum, sha256: null };
    }
    tableSummaries = {
      tables,
      totalTables: Object.keys(tables).length,
      totalRows
    };
  }

  const artifactPath = path.join(backupDir, artifactFile);
  const artifactSha256 = sha256File(artifactPath);
  const artifactBytes = fs.statSync(artifactPath).size;

  const manifestBody = {
    formatVersion: 1,
    mode,
    createdAt: new Date().toISOString(),
    artifactFile,
    artifactSha256,
    artifactBytes,
    schemaMigrations,
    tables: tableSummaries.tables,
    totalTables: tableSummaries.totalTables,
    totalRows: tableSummaries.totalRows
  };
  const manifest = {
    ...manifestBody,
    manifestSha256: computeManifestDigest(manifestBody)
  };

  atomicWriteFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  atomicWriteFileSync(`${artifactPath}.sha256`, `${artifactSha256}  ${artifactFile}\n`);

  console.log(
    JSON.stringify({
      ok: true,
      mode,
      backupDir,
      manifestPath: path.join(backupDir, 'manifest.json'),
      artifactFile,
      artifactSha256,
      totalTables: manifest.totalTables,
      totalRows: manifest.totalRows
    })
  );
}

main();
