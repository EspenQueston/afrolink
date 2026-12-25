import { NextResponse } from 'next/server';
import { hydrateActor, isAuthServiceError, resolveRequestActor, type RequestActor } from '@afrolink/auth';
import {
  createDataAccess,
  type DataAccess,
  DomainError,
  getMemoryStore,
  isDomainError,
  persistMemoryStoreToDisk,
  resolveExecutionMode,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { ZodError } from '@afrolink/schemas';

function enrichActorWithApprovedPartnerships(actor: RequestActor | null): RequestActor | null {
  if (!actor) return null;
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();

  const existingIds = new Set(actor.orgMemberships.map((m) => m.organizationId));
  const merged = [...actor.orgMemberships];
  let mutatedStore = false;

  const addIfActiveOrg = (orgId: string | null | undefined) => {
    if (!orgId || existingIds.has(orgId)) return;
    const org = store.organizations.get(orgId);
    if (!org || org.status === 'suspended' || org.status === 'archived') return;
    existingIds.add(orgId);
    merged.push({ organizationId: orgId, role: 'owner' });
  };

  // 1. Approved KYB claims (or approved verification cases linked to the claim) grant owner access
  for (const claim of store.claims.values()) {
    if (claim.claimantUserId !== actor.userId) continue;
    const vCase = Array.from(store.verificationCases.values()).find((vc) => vc.claimId === claim.id);
    if (claim.status === 'approved' || vCase?.status === 'approved') {
      const targetOrgId = claim.organizationId ?? vCase?.organizationId ?? claim.id;
      // Auto-heal missing organization entry for claims created before org auto-creation
      if (!store.organizations.has(targetOrgId)) {
        const nowIso = new Date().toISOString();
        store.organizations.set(targetOrgId, {
          id: targetOrgId,
          legalName: claim.legalName,
          displayName: claim.displayName,
          orgType: 'partner',
          registrationNoEncrypted: claim.registrationNoEncrypted,
          trustStatus: 'identity_checked',
          lastVerifiedAt: vCase?.decidedAt ?? nowIso,
          verificationExpiresAt:
            vCase?.expiresAt ?? new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
          status: 'active'
        });
        if (!store.creditWallets.has(targetOrgId)) {
          store.creditWallets.set(targetOrgId, 0);
        }
        claim.organizationId = targetOrgId;
        const listing = store.listings.get(claim.listingId);
        if (listing && !listing.organizationId) {
          listing.organizationId = targetOrgId;
        }
        mutatedStore = true;
      }
      addIfActiveOrg(targetOrgId);
    }
  }

  if (mutatedStore) {
    persistMemoryStoreToDisk();
  }

  // 2. Active partner subscriptions matching user's email also grant owner access
  const profileEmail = (actor.email ?? store.profiles.get(actor.userId)?.email ?? '')
    .trim()
    .toLowerCase();
  if (profileEmail) {
    for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
      if (sub.status === 'active' && sub.email.trim().toLowerCase() === profileEmail) {
        addIfActiveOrg(sub.organizationId);
      }
    }
  }

  // 3. Real-time revocation: filter out any suspended/archived organizations
  const activeMemberships = merged.filter((m) => {
    const org = store.organizations.get(m.organizationId);
    return !org || (org.status !== 'suspended' && org.status !== 'archived');
  });

  return {
    ...actor,
    orgMemberships: activeMemberships
  };
}

export async function getRequestContext(request: Request): Promise<{
  actor: RequestActor | null;
  requestId: string;
  repos: DataAccess;
}> {
  const requestId = request.headers.get('X-Request-Id') ?? globalThis.crypto.randomUUID();
  const rawActor = await hydrateActor(await resolveRequestActor(request));
  const actor = enrichActorWithApprovedPartnerships(rawActor);
  const requestIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    null;

  const repos = createDataAccess({
    mode: resolveExecutionMode(),
    actor,
    requestIp,
    requestId
  });

  return { actor, requestId, repos };
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw || raw.trim().length === 0) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new DomainError('VALIDATION_ERROR', 400, 'Malformed JSON request body.');
  }
}

export function jsonErrorResponse(err: unknown, requestId?: string): NextResponse {
  const headers: Record<string, string> = {};
  if (requestId) headers['X-Request-Id'] = requestId;

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed.',
        issues: err.flatten()
      },
      { status: 422, headers }
    );
  }

  if (isAuthServiceError(err)) {
    return NextResponse.json(
      { error: err.code, code: err.code, message: err.message },
      { status: err.httpStatus, headers }
    );
  }

  if (isDomainError(err)) {
    const detailCode =
      err.details &&
      typeof err.details === 'object' &&
      'code' in err.details &&
      typeof (err.details as { code?: unknown }).code === 'string'
        ? (err.details as { code: string }).code
        : err.code;

    return NextResponse.json(
      {
        error: detailCode,
        code: detailCode,
        message: err.message,
        ...(err.details ? { details: err.details } : {})
      },
      { status: err.httpStatus, headers }
    );
  }

  return NextResponse.json(
    {
      error: 'INTERNAL_SERVER_ERROR',
      code: 'INTERNAL_SERVER_ERROR',
      message: err instanceof Error ? err.message : 'Unexpected server error.'
    },
    { status: 500, headers }
  );
}

export async function handleIdempotentMutation<T>(
  request: Request,
  options: {
    allowAnonymous?: boolean;
    handler: (ctx: {
      actor: RequestActor | null;
      requestId: string;
      idempotencyKey: string;
      body: unknown;
      repos: DataAccess;
    }) => Promise<{ status: number; body: T; headers?: Record<string, string> }> | {
      status: number;
      body: T;
      headers?: Record<string, string>;
    };
  }
): Promise<NextResponse> {
  const { actor, requestId, repos } = await getRequestContext(request);
  try {
    if (!options.allowAnonymous && !actor) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    const rawKey = request.headers.get('Idempotency-Key') ?? request.headers.get('idempotency-key');
    const body = await parseJsonBody(request);
    const pathname = new URL(request.url).pathname;

    let extraHeaders: Record<string, string> | undefined;
    const outcome = await repos.idempotency.executeIdempotent({
      rawKey,
      method: request.method,
      path: pathname,
      payload: body,
      handler: async () => {
        const res = await options.handler({
          actor,
          requestId,
          idempotencyKey: rawKey!.trim(),
          body,
          repos
        });
        extraHeaders = res.headers;
        return { status: res.status, body: res.body };
      }
    });

    const responseHeaders: Record<string, string> = {
      'X-Request-Id': requestId,
      ...(extraHeaders ?? {})
    };
    return NextResponse.json(outcome.body, {
      status: outcome.status,
      headers: responseHeaders
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
