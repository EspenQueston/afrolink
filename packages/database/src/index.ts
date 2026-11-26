import { assertServerRuntime } from '@afrolink/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

assertServerRuntime('@afrolink/database');

export * from './schema';
export * from './catalog-repository';

let cachedDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

/**
 * Connexion PostgreSQL/Supabase exclusivement côté serveur (Server Components, Route Handlers, Jobs).
 */
export function getServerDatabase(connectionString = process.env.DATABASE_URL) {
  assertServerRuntime('@afrolink/database:getServerDatabase');
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to initialize server database connection.');
  }
  if (!cachedDb) {
    const sqlClient = postgres(connectionString, { prepare: false, max: 10 });
    cachedDb = drizzle(sqlClient, { schema });
  }
  return cachedDb;
}
