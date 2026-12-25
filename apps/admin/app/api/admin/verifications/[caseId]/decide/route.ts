import crypto from 'node:crypto';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { recordVerificationDecisionSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

async function notifyClaimantEmail(params: {
  to: string;
  companyName: string;
  listingName: string;
  outcome: string;
  notes: string;
}) {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) return;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.AFROLINK_FROM_EMAIL?.trim() ||
    'AfroLink <onboarding@resend.dev>';

  const subjectMap: Record<string, string> = {
    approved: `[AfroLink] KYB Approved — ${params.companyName}`,
    more_info_required: `[AfroLink] Additional Documents Needed — ${params.companyName}`,
    rejected: `[AfroLink] KYB Application Update — ${params.companyName}`,
    suspended: `[AfroLink] KYB Verification Suspended — ${params.companyName}`
  };

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: subjectMap[params.outcome] ?? `[AfroLink] KYB Update — ${params.companyName}`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #E2E7DC;border-radius:16px;">
            <p style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:#064E3B;text-transform:uppercase;margin:0;">
              AfroLink KYB Verification
            </p>
            <h2 style="margin:8px 0 12px;color:#0B1F17;">${params.companyName} · ${params.listingName}</h2>
            <p style="font-size:13px;color:#0B1F17;"><strong>Decision:</strong> ${params.outcome.replace(/_/g, ' ').toUpperCase()}</p>
            <p style="font-size:13px;color:#4B5B53;background:#F3F5EE;padding:12px;border-radius:10px;">${params.notes}</p>
          </div>
        `
      })
    });
  } catch {
    // Non-blocking
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const rawObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const parsed = recordVerificationDecisionSchema.parse({
        ...rawObj,
        caseId: rawObj.caseId ?? caseId
      });
      const result = await repos.trust.adminDecideVerification(caseId, parsed);

      // Sync listing ownership & notify claimant with exact decision + reason
      syncMemoryStoreFromDisk();
      const store = getMemoryStore();
      const vCase = store.verificationCases.get(caseId);
      if (vCase) {
        const claim = vCase.claimId ? store.claims.get(vCase.claimId) : null;
        const listingId = vCase.listingId ?? claim?.listingId ?? null;
        const listing = listingId ? store.listings.get(listingId) : null;
        const org = store.organizations.get(vCase.organizationId);

        if (parsed.decisionOutcome === 'approved') {
          const nowIso = new Date().toISOString();
          let targetOrg = org;
          if (!targetOrg) {
            targetOrg = {
              id: vCase.organizationId,
              legalName: claim?.legalName ?? listing?.officialName ?? 'AfroLink Partner',
              displayName: claim?.displayName ?? listing?.commonName ?? listing?.officialName ?? 'AfroLink Partner',
              orgType: 'partner',
              registrationNoEncrypted: claim?.registrationNoEncrypted ?? null,
              trustStatus: parsed.grantedTrustLevel,
              lastVerifiedAt: nowIso,
              verificationExpiresAt: parsed.expiresAt,
              status: 'active'
            };
            store.organizations.set(targetOrg.id, targetOrg);
          } else {
            targetOrg.status = 'active';
            targetOrg.trustStatus = parsed.grantedTrustLevel;
            targetOrg.lastVerifiedAt = nowIso;
            targetOrg.verificationExpiresAt = parsed.expiresAt;
          }
          if (!store.creditWallets.has(targetOrg.id)) {
            store.creditWallets.set(targetOrg.id, 0);
          }
          if (listing) {
            listing.organizationId = targetOrg.id;
            listing.trustStatus = parsed.grantedTrustLevel;
            listing.updatedAt = nowIso;
          }
          if (claim) {
            claim.organizationId = targetOrg.id;
            claim.status = 'approved';
          }
        } else if (parsed.decisionOutcome === 'rejected' && claim) {
          claim.status = 'rejected';
        } else if (parsed.decisionOutcome === 'suspended' && org) {
          org.status = 'suspended';
        }

        if (claim?.claimantUserId) {
          const nowIso = new Date().toISOString();
          store.notifications.unshift({
            id: crypto.randomUUID(),
            recipientUserId: claim.claimantUserId,
            notificationType: 'kyb_decided',
            payload: {
              caseId: vCase.id,
              decisionOutcome: parsed.decisionOutcome,
              grantedTrustLevel: parsed.grantedTrustLevel,
              reason: parsed.internalNotes,
              listingSlug: listing?.slug ?? null,
              listingName: listing?.commonName ?? listing?.officialName ?? org?.displayName ?? 'Listing'
            },
            readAt: null,
            createdAt: nowIso
          });

          const claimantProfile = store.profiles.get(claim.claimantUserId);
          if (claimantProfile?.email) {
            void notifyClaimantEmail({
              to: claimantProfile.email,
              companyName: claim.displayName || org?.displayName || 'Partner',
              listingName: listing?.commonName ?? listing?.officialName ?? 'AfroLink Listing',
              outcome: parsed.decisionOutcome,
              notes: parsed.internalNotes
            });
          }
        }
        persistMemoryStoreToDisk();
      }

      return { status: 200, body: result };
    },
    { requiredPermission: 'verification:review' }
  );
}
