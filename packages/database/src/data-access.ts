import { DomainError } from './errors';
import { createEmptyMemoryState, type MemoryDatabaseState } from './memory-store';
import {
  createRepositories,
  resolveExecutionMode,
  type RepositoryContext
} from './repositories';
import { withRlsSession, type SqlTransaction } from './postgres/client';
import { buildPostgresRepositories } from './postgres/repositories-pg';
import { loadCatalogSnapshot, loadGuidesSnapshot } from './postgres/snapshot';

type Repositories = ReturnType<typeof createRepositories>;
type AsyncMethod<F> = F extends (...args: infer A) => infer R
  ? (...args: A) => Promise<Awaited<R>>
  : never;
type AsyncGroup<G> = { [K in keyof G]: AsyncMethod<G[K]> };

/**
 * Async data access used by the web and admin apps. Same groups and methods as
 * `createRepositories`, but every method returns a Promise so it can be served from
 * Postgres. `idempotency` keeps its generic signature (it is already async).
 */
export type DataAccess = {
  [G in Exclude<keyof Repositories, 'idempotency'>]: AsyncGroup<Repositories[G]>;
} & { idempotency: Repositories['idempotency'] };

/**
 * Methods served from Postgres under RLS today. Every remaining method fails closed
 * with NOT_IMPLEMENTED (501) in postgres mode instead of silently falling back to memory.
 */
export const POSTGRES_PORTED_METHODS = [
  'auth.requireStaffPermission',
  'catalog.searchListings',
  'catalog.autocomplete',
  'catalog.getBySlug',
  'trust.listListingReviews',
  'content.listPublishedGuides',
  'content.getPublishedGuideBySlug',
  'account.ensureProfile',
  'account.getProfile',
  'account.updatePhone',
  'account.updateProfile',
  'account.deleteAccountAndAnonymize',
  'account.listConsents',
  'account.recordConsent',
  'account.listFavorites',
  'account.upsertFavorite',
  'account.removeFavorite',
  'account.listTrips',
  'account.createTrip',
  'account.getTrip',
  'account.updateTrip',
  'account.deleteTrip',
  'account.addTripItem',
  'account.reorderTripItems',
  'account.getSharedTripByToken',
  'account.getOfflineTripBundle',
  'notifications.listMyNotifications',
  'notifications.markRead',
  'audit.listAuditLogs',
  'audit.listStaffRoles',
  'audit.adminManageRole',
  'analytics.recordEvent',
  'idempotency.executeIdempotent'
] as const;

function asyncifyGroup(group: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(group)) {
    if (typeof fn !== 'function') continue;
    out[name] = (...args: unknown[]) =>
      Promise.resolve().then(() => (fn as (...a: unknown[]) => unknown).apply(group, args));
  }
  return out;
}

function createMemoryDataAccess(ctx: RepositoryContext): DataAccess {
  const repos = createRepositories({ ...ctx, mode: 'memory' });
  const out: Record<string, unknown> = {};
  for (const [groupName, group] of Object.entries(repos)) {
    out[groupName] =
      groupName === 'idempotency' ? group : asyncifyGroup(group as Record<string, unknown>);
  }
  return out as DataAccess;
}

function createPostgresDataAccess(ctx: RepositoryContext): DataAccess {
  // Used only to enumerate groups/methods and for checks that depend on the actor alone.
  const template = createRepositories({ ...ctx, mode: 'memory', store: createEmptyMemoryState() });

  const out: Record<string, Record<string, unknown>> = {};
  for (const [groupName, group] of Object.entries(template)) {
    out[groupName] = {};
    for (const methodName of Object.keys(group as Record<string, unknown>)) {
      out[groupName][methodName] = async () => {
        throw new DomainError(
          'NOT_IMPLEMENTED',
          501,
          `${groupName}.${methodName} is not available in postgres mode yet.`
        );
      };
    }
  }

  /** Loads a per-request snapshot under RLS, then runs the shared repository logic on it. */
  const fromSnapshot =
    <A extends unknown[], R>(
      loader: (tx: SqlTransaction, target: MemoryDatabaseState) => Promise<MemoryDatabaseState>,
      run: (repos: Repositories, ...args: A) => R
    ) =>
    (...args: A): Promise<Awaited<R>> =>
      withRlsSession<Awaited<R>>(ctx.actor, async (tx): Promise<Awaited<R>> => {
        const store = await loader(tx, createEmptyMemoryState());
        const value: Awaited<R> = await run(createRepositories({ ...ctx, mode: 'memory', store }), ...args);
        return value;
      });

  const catalog = out.catalog as Record<string, unknown>;
  catalog.searchListings = fromSnapshot(loadCatalogSnapshot, (r, ...a: Parameters<Repositories['catalog']['searchListings']>) =>
    r.catalog.searchListings(...a)
  );
  catalog.autocomplete = fromSnapshot(loadCatalogSnapshot, (r, ...a: Parameters<Repositories['catalog']['autocomplete']>) =>
    r.catalog.autocomplete(...a)
  );
  catalog.getBySlug = fromSnapshot(loadCatalogSnapshot, (r, ...a: Parameters<Repositories['catalog']['getBySlug']>) =>
    r.catalog.getBySlug(...a)
  );

  const trust = out.trust as Record<string, unknown>;
  trust.listListingReviews = fromSnapshot(loadCatalogSnapshot, (r, ...a: Parameters<Repositories['trust']['listListingReviews']>) =>
    r.trust.listListingReviews(...a)
  );

  const content = out.content as Record<string, unknown>;
  content.listPublishedGuides = fromSnapshot(loadGuidesSnapshot, (r, ...a: Parameters<Repositories['content']['listPublishedGuides']>) =>
    r.content.listPublishedGuides(...a)
  );
  content.getPublishedGuideBySlug = fromSnapshot(loadGuidesSnapshot, (r, ...a: Parameters<Repositories['content']['getPublishedGuideBySlug']>) =>
    r.content.getPublishedGuideBySlug(...a)
  );

  // Staff checks use the roles carried by the verified session (actor), not stored data.
  (out.auth as Record<string, unknown>).requireStaffPermission = async (permission: string) =>
    template.auth.requireStaffPermission(permission);

  // Real Postgres RLS repositories for account, engagement, notifications, audit/RBAC, analytics & idempotency.
  const pgRepos = buildPostgresRepositories(ctx, (permission) =>
    template.auth.requireStaffPermission(permission)
  );
  Object.assign(out.account as Record<string, unknown>, pgRepos.account);
  Object.assign(out.notifications as Record<string, unknown>, pgRepos.notifications);
  Object.assign(out.audit as Record<string, unknown>, pgRepos.audit);
  Object.assign(out.analytics as Record<string, unknown>, pgRepos.analytics);
  Object.assign(out.idempotency as Record<string, unknown>, pgRepos.idempotency);

  return out as unknown as DataAccess;
}

/**
 * Entry point for the apps. `AFROLINK_DB_MODE` (or `AFROLINK_DATABASE_MODE`) selects
 * `memory` (default, pilot seed) or `postgres` (DATABASE_URL, RLS enforced per request).
 */
export function createDataAccess(ctx: RepositoryContext): DataAccess {
  const mode = ctx.mode ?? resolveExecutionMode();
  return mode === 'postgres' ? createPostgresDataAccess(ctx) : createMemoryDataAccess(ctx);
}
