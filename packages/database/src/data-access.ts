import { DomainError } from './errors';
import {
  createEmptyMemoryState,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk,
  type MemoryDatabaseState
} from './memory-store';
import {
  createRepositories,
  resolveExecutionMode,
  type RepositoryContext
} from './repositories';
import { withRlsSession, type SqlTransaction } from './postgres/client';
import { buildPostgresRepositories } from './postgres/repositories-pg';
import { buildPostgresWorkflowRepositories } from './postgres/repositories-pg-workflows';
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
 * Complete registry of methods served from live Supabase Postgres under RLS.
 */
export const POSTGRES_PORTED_METHODS = [
  'auth.requireStaffPermission',
  'catalog.searchListings',
  'catalog.autocomplete',
  'catalog.getBySlug',
  'catalog.adminListListings',
  'catalog.adminCreateListing',
  'catalog.adminPatchListing',
  'catalog.adminUpdateListingStatus',
  'account.ensureProfile',
  'account.getProfile',
  'account.updatePhone',
  'account.updateProfile',
  'account.deleteAccountAndAnonymize',
  'account.exportMyData',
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
  'requests.createDraft',
  'requests.listMyRequests',
  'requests.getRequestDetail',
  'requests.verifyContact',
  'requests.recordConsent',
  'requests.transitionStatus',
  'requests.submitFeedback',
  'requests.adminListRequests',
  'requests.adminAssignRequest',
  'requests.adminInvalidateAndRefund',
  'partners.submitClaim',
  'partners.getClaimUploadTarget',
  'partners.attachClaimDocument',
  'partners.recordRejectedClaimDocument',
  'partners.listClaimDocuments',
  'partners.listPartnerAssignments',
  'partners.acceptAssignment',
  'partners.declineAssignment',
  'partners.updateAssignmentStatus',
  'partners.getCredits',
  'partners.getMetrics',
  'partners.listPartnerListings',
  'partners.updatePartnerListing',
  'partners.adminTopupWallet',
  'trust.listListingReviews',
  'trust.submitReview',
  'trust.submitReport',
  'trust.adminListVerifications',
  'trust.adminIssueDocumentSignedUrl',
  'trust.adminDecideVerification',
  'trust.adminListModeration',
  'trust.adminDecideModeration',
  'content.listPublishedGuides',
  'content.getPublishedGuideBySlug',
  'content.adminListGuides',
  'content.adminPatchGuide',
  'content.adminUpsertGuide',
  'notifications.listMyNotifications',
  'notifications.markRead',
  'audit.listAuditLogs',
  'audit.listStaffRoles',
  'audit.adminManageRole',
  'audit.adminListUsers',
  'audit.adminCreateUser',
  'audit.adminUpdateUser',
  'audit.adminAnonymizeUser',
  'analytics.recordEvent',
  'maintenance.runScheduledJobs',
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

  const requireStaffPermission = (permission: string) =>
    template.auth.requireStaffPermission(permission);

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
    requireStaffPermission(permission);

  // Core account, notifications, audit/RBAC, analytics & idempotency
  const pgRepos = buildPostgresRepositories(ctx, requireStaffPermission);
  Object.assign(out.account as Record<string, unknown>, pgRepos.account);
  Object.assign(out.notifications as Record<string, unknown>, pgRepos.notifications);
  Object.assign(out.audit as Record<string, unknown>, pgRepos.audit);
  Object.assign(out.analytics as Record<string, unknown>, pgRepos.analytics);
  Object.assign(out.idempotency as Record<string, unknown>, pgRepos.idempotency);

  // Workflow repositories: catalog admin, qualified requests, partners/KYB/credits, trust/moderation & guides CMS
  const wfRepos = buildPostgresWorkflowRepositories(ctx, requireStaffPermission);
  Object.assign(out.catalog as Record<string, unknown>, wfRepos.catalogAdmin);
  Object.assign(out.requests as Record<string, unknown>, wfRepos.requests);
  Object.assign(out.partners as Record<string, unknown>, wfRepos.partners);
  Object.assign(out.trust as Record<string, unknown>, wfRepos.trust);
  Object.assign(out.content as Record<string, unknown>, wfRepos.contentAdmin);
  Object.assign(out.maintenance as Record<string, unknown>, wfRepos.maintenance);

  return out as unknown as DataAccess;
}

const READ_ONLY_METHOD_RE = /^(get|list|search|find|suggest|export|compute|check|resolve|is|has)/i;

function wrapWithSharedLocalSync(repos: DataAccess): DataAccess {
  if (!process.env.AFROLINK_LOCAL_STATE_FILE?.trim() || process.env.VITEST === 'true') {
    return repos;
  }

  const wrapped: Record<string, unknown> = {};
  for (const [repoKey, repoObj] of Object.entries(repos)) {
    if (!repoObj || typeof repoObj !== 'object') {
      wrapped[repoKey] = repoObj;
      continue;
    }
    wrapped[repoKey] = new Proxy(repoObj as Record<string, unknown>, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        if (typeof value !== 'function' || typeof prop !== 'string') {
          return value;
        }
        const isReadOnly = READ_ONLY_METHOD_RE.test(prop);
        return (...args: unknown[]) => {
          syncMemoryStoreFromDisk();
          const result = (value as (...a: unknown[]) => unknown).apply(target, args);
          if (isReadOnly) {
            return result;
          }
          if (result && typeof (result as Promise<unknown>).then === 'function') {
            return (result as Promise<unknown>).then((resolved) => {
              persistMemoryStoreToDisk();
              return resolved;
            });
          }
          persistMemoryStoreToDisk();
          return result;
        };
      }
    });
  }

  return wrapped as unknown as DataAccess;
}

/**
 * Entry point for the apps. `AFROLINK_DB_MODE` (or `AFROLINK_DATABASE_MODE`) selects
 * `memory` (default, pilot seed) or `postgres` (DATABASE_URL, RLS enforced per request).
 * When `AFROLINK_LOCAL_STATE_FILE` is set in local mode, Admin, Web, and Mobile share
 * live mutations automatically across processes.
 */
export function createDataAccess(ctx: RepositoryContext): DataAccess {
  const mode = ctx.mode ?? resolveExecutionMode();
  return mode === 'postgres'
    ? createPostgresDataAccess(ctx)
    : wrapWithSharedLocalSync(createMemoryDataAccess(ctx));
}
