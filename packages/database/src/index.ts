import { assertServerRuntime } from '@afrolink/config';
import type { SupportedLocale } from '@afrolink/i18n';
import type { CatalogSearchQuery } from '@afrolink/schemas';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import { createRepositories } from './repositories';

assertServerRuntime('@afrolink/database');

export { normalizeIdempotencyKey } from '@afrolink/utils';
export * from './supabase-bridge';
export * from './schema';
export * from './errors';
export * from './seed-data';
export * from './memory-store';
export * from './repositories';
export * from './data-access';
export * from './private-documents';
export * from './chat-crypto';
export * from './web-push-vapid';
export { closeSqlClient, withRlsSession } from './postgres/client';

export function queryPilotCatalog(
  rawFilter: Partial<CatalogSearchQuery>,
  locale: SupportedLocale = 'fr'
) {
  return createRepositories({ mode: 'memory', actor: null }).catalog.searchListings(
    rawFilter,
    locale
  ).items;
}

export function getPilotListingBySlug(
  slug: string,
  locale: SupportedLocale = 'fr'
) {
  return createRepositories({ mode: 'memory', actor: null }).catalog.getBySlug(slug, locale);
}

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
