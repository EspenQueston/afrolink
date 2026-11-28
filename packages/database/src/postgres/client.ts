import postgres from 'postgres';
import { assertServerRuntime } from '@afrolink/config';
import { DomainError } from '../errors';
import type { RepositoryActor } from '../repositories';

export type SqlClient = postgres.Sql;
export type SqlTransaction = postgres.TransactionSql;

const GLOBAL_SQL_KEY = '__AFROLINK_POSTGRES_CLIENT__';

/**
 * Shared server-side postgres.js client (one pool per process, reused across hot reloads).
 * DATABASE_URL must point at the Supabase database (or a local copy built from
 * supabase/migrations). It is never exposed to clients.
 */
export function getSqlClient(connectionString = process.env.DATABASE_URL): SqlClient {
  assertServerRuntime('@afrolink/database:getSqlClient');
  if (!connectionString) {
    throw new DomainError(
      'NOT_IMPLEMENTED',
      503,
      'DATABASE_URL is required when AFROLINK_DB_MODE=postgres.'
    );
  }
  const g = globalThis as Record<string, unknown>;
  const existing = g[GLOBAL_SQL_KEY] as { url: string; sql: SqlClient } | undefined;
  if (existing && existing.url === connectionString) return existing.sql;

  const sql = postgres(connectionString, {
    prepare: false, // required by the Supabase transaction pooler
    max: Number(process.env.AFROLINK_DB_POOL_MAX ?? 5),
    idle_timeout: 20,
    connect_timeout: 10
  });
  g[GLOBAL_SQL_KEY] = { url: connectionString, sql };
  return sql;
}

/** Closes the shared client (tests and scripts). */
export async function closeSqlClient(): Promise<void> {
  const g = globalThis as Record<string, unknown>;
  const existing = g[GLOBAL_SQL_KEY] as { sql: SqlClient } | undefined;
  if (existing) {
    delete g[GLOBAL_SQL_KEY];
    await existing.sql.end({ timeout: 5 });
  }
}

/**
 * Runs `fn` in a transaction that behaves like a Supabase API request:
 * the role is switched to `anon` (no actor) or `authenticated` (actor), and
 * `request.jwt.claims` carries the actor, so every RLS policy applies exactly as it
 * would through PostgREST. The connection's own privileges are never used for data access.
 */
export async function withRlsSession<T>(
  actor: RepositoryActor | null,
  fn: (tx: SqlTransaction) => Promise<T>,
  sql: SqlClient = getSqlClient()
): Promise<T> {
  const role = actor ? 'authenticated' : 'anon';
  const claims = actor
    ? { sub: actor.userId, role, aal: actor.aal, email: actor.email ?? null }
    : { role };

  return (await sql.begin(async (tx) => {
    await tx`select set_config('role', ${role}, true), set_config('request.jwt.claims', ${JSON.stringify(claims)}, true)`;
    return fn(tx);
  })) as T;
}
