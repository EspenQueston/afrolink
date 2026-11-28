#!/usr/bin/env node
// Starts the web or admin dev server in Postgres mode (AFROLINK_DB_MODE=postgres).
//
// Usage:  node scripts/dev-postgres.mjs [web|admin] [port]
//
// DATABASE_URL defaults to the local database started by
//   KEEP_DB=1 bash scripts/ci/verify-database.sh
// To use the hosted Supabase project instead, set DATABASE_URL to its connection string
// (Project settings -> Database). Never commit that string.
import { spawn } from 'node:child_process';

const app = process.argv[2] ?? 'web';
if (!['web', 'admin'].includes(app)) {
  console.error('Usage: node scripts/dev-postgres.mjs [web|admin] [port]');
  process.exit(1);
}
const port = process.argv[3] ?? (app === 'web' ? '3002' : '3003');
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:verify-only@localhost:54330/postgres';

console.log(`Starting @afrolink/${app} on port ${port} in postgres mode (${databaseUrl.replace(/:[^:@/]+@/, ':***@')})`);

const child = spawn(
  'pnpm',
  ['--filter', `@afrolink/${app}`, 'exec', 'next', 'dev', '--port', port, '--hostname', '0.0.0.0'],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      AFROLINK_DB_MODE: 'postgres',
      AFROLINK_DATABASE_MODE: 'postgres',
      DATABASE_URL: databaseUrl
    }
  }
);
child.on('exit', (code) => process.exit(code ?? 0));
