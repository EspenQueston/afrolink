import crypto from 'node:crypto';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const assignSchema = z.object({
  organizationId: z.string().trim().min(1).max(120).nullable(),
  reason: z.string().trim().min(5, 'Please provide a clear reason (min 5 characters).').max(500)
});

/**
 * POST /api/admin/listings/[id]/assign
 * Directly assigns (or unassigns) an existing listing to an existing Partner Organization.
 * Requires a mandatory reason and writes an immutable Audit Log entry + notifies the partner.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'sales')) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403, {
        'X-Request-Id': ctx.requestId
      });
    }

    const { id } = await context.params;
    const parsed = assignSchema.parse(await parseAdminJsonBody(request));

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();

    const listing = store.listings.get(id);
    if (!listing) {
      return adminJsonResponse({ error: 'NOT_FOUND', message: 'Listing not found.' }, 404, {
        'X-Request-Id': ctx.requestId
      });
    }

    const previousOrgId = listing.organizationId ?? null;
    const previousOrg = previousOrgId ? store.organizations.get(previousOrgId) : null;
    const previousTrust = listing.trustStatus;

    let newOrg = null;
    if (parsed.organizationId) {
      newOrg = store.organizations.get(parsed.organizationId) ?? null;
      if (!newOrg) {
        return adminJsonResponse(
          { error: 'PARTNER_NOT_FOUND', message: 'Selected partner organization not found.' },
          404,
          { 'X-Request-Id': ctx.requestId }
        );
      }
    }

    const nowIso = new Date().toISOString();
    listing.organizationId = newOrg ? newOrg.id : null;
    if (newOrg && listing.trustStatus === 'unclaimed') {
      listing.trustStatus = 'claimed';
    } else if (!newOrg && listing.trustStatus === 'claimed') {
      listing.trustStatus = 'unclaimed';
    }
    listing.updatedAt = nowIso;

    // Immutable Audit Log entry
    const auditEntry = {
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'admin',
      action: newOrg ? 'listing.assign_partner' : 'listing.unassign_partner',
      resourceType: 'listing',
      resourceId: listing.id,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: {
        organizationId: previousOrgId,
        organizationName: previousOrg?.displayName ?? null,
        trustStatus: previousTrust
      },
      afterRedacted: {
        listingSlug: listing.slug,
        listingName: listing.commonName ?? listing.officialName,
        organizationId: newOrg?.id ?? null,
        organizationName: newOrg?.displayName ?? null,
        trustStatus: listing.trustStatus,
        reason: parsed.reason
      },
      createdAt: nowIso
    };
    store.auditLogs.push(auditEntry);

    // Notify partner owner(s) if linked via claims or partner subscriptions
    if (newOrg) {
      const notifiedUsers = new Set<string>();
      for (const claim of store.claims.values()) {
        if (claim.organizationId === newOrg.id && claim.claimantUserId) {
          notifiedUsers.add(claim.claimantUserId);
        }
      }
      for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
        if (sub.organizationId === newOrg.id && sub.email) {
          const emailLower = sub.email.trim().toLowerCase();
          for (const prof of store.profiles.values()) {
            if (prof.email.trim().toLowerCase() === emailLower) {
              notifiedUsers.add(prof.id);
            }
          }
        }
      }
      for (const recipientUserId of notifiedUsers) {
        store.notifications.unshift({
          id: crypto.randomUUID(),
          recipientUserId,
          notificationType: 'listing_assigned',
          payload: {
            listingId: listing.id,
            listingSlug: listing.slug,
            listingName: listing.commonName ?? listing.officialName,
            organizationId: newOrg.id,
            organizationName: newOrg.displayName,
            reason: parsed.reason
          },
          readAt: null,
          createdAt: nowIso
        });
      }
    }

    persistMemoryStoreToDisk();

    return adminJsonResponse(
      {
        ok: true,
        listingId: listing.id,
        organizationId: listing.organizationId,
        organizationName: newOrg?.displayName ?? null,
        trustLevel: listing.trustStatus,
        auditId: auditEntry.id
      },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
