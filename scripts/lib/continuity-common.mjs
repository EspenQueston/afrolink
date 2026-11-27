import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../..');

export function parseCliArgs(argv) {
  const flags = {};
  const positionals = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }

    const eqIndex = token.indexOf('=');
    if (eqIndex !== -1) {
      const key = token.slice(2, eqIndex);
      const value = token.slice(eqIndex + 1);
      flags[key] = value;
      continue;
    }

    const key = token.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }

  return { flags, positionals };
}

export function sortObjectKeysDeep(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sortObjectKeysDeep(item));
  }
  if (value !== null && typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortObjectKeysDeep(value[key]);
    }
    return sorted;
  }
  return value;
}

export function canonicalJsonStringify(value) {
  return JSON.stringify(sortObjectKeysDeep(value));
}

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sha256Object(value) {
  return sha256Buffer(Buffer.from(canonicalJsonStringify(value), 'utf8'));
}

export function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

export function atomicWriteFileSync(targetPath, content) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${targetPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tempPath, content, 'utf8');
  fs.renameSync(tempPath, targetPath);
}

export function hasExecutable(binName) {
  try {
    execFileSync(binName, ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function listMigrations(repoRoot = REPO_ROOT) {
  const migrationsDir = path.join(repoRoot, 'supabase', 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }
  return fs
    .readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((filename) => {
      const fullPath = path.join(migrationsDir, filename);
      const versionMatch = filename.match(/^(\d+)/);
      return {
        version: versionMatch ? versionMatch[1] : filename,
        filename,
        fullPath,
        sha256: sha256File(fullPath)
      };
    });
}

export function listRollbacks(repoRoot = REPO_ROOT) {
  const rollbacksDir = path.join(repoRoot, 'supabase', 'rollbacks');
  if (!fs.existsSync(rollbacksDir)) {
    return [];
  }
  return fs
    .readdirSync(rollbacksDir)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((filename) => {
      const fullPath = path.join(rollbacksDir, filename);
      const versionMatch = filename.match(/^(\d+)/);
      return {
        version: versionMatch ? versionMatch[1] : filename,
        filename,
        fullPath,
        sha256: sha256File(fullPath)
      };
    });
}

export function buildBaselineSnapshot(repoRoot = REPO_ROOT) {
  const migrations = listMigrations(repoRoot);
  const combinedSql = migrations.map((m) => fs.readFileSync(m.fullPath, 'utf8')).join('\n');
  const tableNames = Array.from(
    combinedSql.matchAll(/^CREATE TABLE (?:IF NOT EXISTS )?public\.([a-z0-9_]+)/gm)
  ).map((m) => m[1]);

  const seedPath = path.join(repoRoot, 'supabase', 'seed.sql');
  const seedSql = fs.existsSync(seedPath) ? fs.readFileSync(seedPath, 'utf8') : '';

  const tables = {};
  for (const tableName of tableNames) {
    tables[tableName] = [];
  }

  tables._seed_metadata = [
    {
      seed_sha256: sha256Buffer(Buffer.from(seedSql, 'utf8')),
      migration_count: migrations.length
    }
  ];

  return {
    formatVersion: 1,
    appliedMigrations: migrations.map((m) => m.filename),
    tables
  };
}

export function computeTableSummaries(tablesObject) {
  const summaries = {};
  let totalRows = 0;

  for (const tableName of Object.keys(tablesObject).sort()) {
    const rows = Array.isArray(tablesObject[tableName]) ? tablesObject[tableName] : [];
    totalRows += rows.length;
    summaries[tableName] = {
      rowCount: rows.length,
      sha256: sha256Object(rows)
    };
  }

  return {
    tables: summaries,
    totalTables: Object.keys(summaries).length,
    totalRows
  };
}

export function computeManifestDigest(manifestWithoutDigest) {
  return sha256Object(manifestWithoutDigest);
}

export function resolveBackupManifestPath(inputPath) {
  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Backup artifact path does not exist: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    const manifestPath = path.join(resolved, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Missing manifest.json inside backup directory: ${resolved}`);
    }
    return manifestPath;
  }
  if (path.basename(resolved) === 'manifest.json') {
    return resolved;
  }
  throw new Error(`Expected a backup directory or manifest.json file: ${resolved}`);
}

export function verifyBackupArtifact(inputPath) {
  const manifestPath = resolveBackupManifestPath(inputPath);
  const backupDir = path.dirname(manifestPath);
  const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);

  if (!manifest || typeof manifest !== 'object' || typeof manifest.manifestSha256 !== 'string') {
    throw new Error('Invalid manifest.json: missing manifestSha256.');
  }

  const { manifestSha256, ...manifestBody } = manifest;
  const expectedManifestSha = computeManifestDigest(manifestBody);
  if (expectedManifestSha !== manifestSha256) {
    throw new Error(
      `Manifest checksum mismatch: expected ${manifestSha256}, computed ${expectedManifestSha}.`
    );
  }

  const artifactPath = path.join(backupDir, manifest.artifactFile);
  if (!fs.existsSync(artifactPath)) {
    throw new Error(`Missing backup artifact file: ${artifactPath}`);
  }

  const actualBytes = fs.statSync(artifactPath).size;
  if (actualBytes !== manifest.artifactBytes) {
    throw new Error(
      `Artifact size mismatch for ${manifest.artifactFile}: expected ${manifest.artifactBytes}, got ${actualBytes}.`
    );
  }

  const actualArtifactSha = sha256File(artifactPath);
  if (actualArtifactSha !== manifest.artifactSha256) {
    throw new Error(
      `Artifact SHA-256 mismatch for ${manifest.artifactFile}: expected ${manifest.artifactSha256}, computed ${actualArtifactSha}.`
    );
  }

  const sidecarShaPath = `${artifactPath}.sha256`;
  if (fs.existsSync(sidecarShaPath)) {
    const sidecarToken = fs.readFileSync(sidecarShaPath, 'utf8').trim().split(/\s+/)[0];
    if (sidecarToken !== manifest.artifactSha256) {
      throw new Error(`Sidecar checksum mismatch in ${path.basename(sidecarShaPath)}.`);
    }
  }

  let parsedSnapshot = null;
  if (manifest.mode === 'snapshot') {
    parsedSnapshot = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
    if (!parsedSnapshot || typeof parsedSnapshot.tables !== 'object' || parsedSnapshot.tables === null) {
      throw new Error('Invalid snapshot artifact: missing tables object.');
    }

    const expectedTableNames = Object.keys(manifest.tables ?? {}).sort();
    const actualTableNames = Object.keys(parsedSnapshot.tables).sort();
    if (JSON.stringify(expectedTableNames) !== JSON.stringify(actualTableNames)) {
      throw new Error('Snapshot table list does not match manifest.');
    }

    for (const tableName of expectedTableNames) {
      const rows = parsedSnapshot.tables[tableName];
      if (!Array.isArray(rows)) {
        throw new Error(`Snapshot table "${tableName}" must be an array.`);
      }
      const expectedSummary = manifest.tables[tableName];
      const actualRowSha = sha256Object(rows);
      if (rows.length !== expectedSummary.rowCount || actualRowSha !== expectedSummary.sha256) {
        throw new Error(
          `Per-table integrity mismatch for "${tableName}": expected ${expectedSummary.rowCount} rows (${expectedSummary.sha256}), got ${rows.length} rows (${actualRowSha}).`
        );
      }
    }
  }

  return {
    backupDir,
    manifestPath,
    artifactPath,
    manifest,
    snapshot: parsedSnapshot
  };
}

export function formatUtcTimestampForPath(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}
