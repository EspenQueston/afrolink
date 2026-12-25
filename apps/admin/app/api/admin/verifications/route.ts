import crypto from 'node:crypto';
import {
  getMemoryStore,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

function tryDecryptRegistration(encrypted: string | null | undefined, aad: string): string | null {
  if (!encrypted) return null;
  const parts = encrypted.split('.');
  if (parts.length !== 4) return null;
  const [, ivB64, tagB64, ctB64] = parts;
  if (!ivB64 || !tagB64 || ctB64 === undefined) return null;
  const rawKey =
    process.env.AFROLINK_ENCRYPTION_KEY?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    'dev-only-afrolink-encryption-key-32bytes!!';
  const key = crypto.createHash('sha256').update(rawKey, 'utf8').digest();
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(ctB64, 'base64url')),
      decipher.final()
    ]);
    return dec.toString('utf8');
  } catch {
    return null;
  }
}

function maskRegistration(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.length <= 4) return '••••';
  return `${raw.slice(0, 4)}${'•'.repeat(Math.max(4, raw.length - 6))}${raw.slice(-2)}`;
}

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const data = await repos.trust.adminListVerifications();
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();

    const enrichedCases = data.cases.map((c) => {
      const fullCase = store.verificationCases.get(c.id);
      const org = store.organizations.get(c.organizationId) ?? null;
      const claim = fullCase?.claimId ? (store.claims.get(fullCase.claimId) ?? null) : null;
      const listingId = fullCase?.listingId ?? claim?.listingId ?? null;
      const listing = listingId ? (store.listings.get(listingId) ?? null) : null;
      const claimantProfile = claim?.claimantUserId
        ? (store.profiles.get(claim.claimantUserId) ?? null)
        : null;

      const regPlain = claim
        ? tryDecryptRegistration(claim.registrationNoEncrypted, claim.id)
        : org?.registrationNoEncrypted
          ? tryDecryptRegistration(org.registrationNoEncrypted, org.id)
          : null;

      const docs = (fullCase?.documentIds ?? [])
        .map((docId) => store.verificationDocuments.get(docId))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .map((d) => ({
          id: d.id,
          documentType: d.documentType,
          mimeType: d.mimeType,
          byteSize: d.byteSize,
          fileUrl: `/api/admin/verifications/documents/${encodeURIComponent(d.id)}/file`,
          createdAt: d.createdAt
        }));

      return {
        ...c,
        createdAt: fullCase?.createdAt ?? null,
        decidedAt: fullCase?.decidedAt ?? null,
        expiresAt: fullCase?.expiresAt ?? null,
        organization: org
          ? {
              id: org.id,
              legalName: org.legalName,
              displayName: org.displayName,
              trustStatus: org.trustStatus,
              status: org.status
            }
          : null,
        claim: claim
          ? {
              id: claim.id,
              legalName: claim.legalName,
              displayName: claim.displayName,
              representativeRole: claim.representativeRole,
              registrationMasked: maskRegistration(regPlain),
              registrationPlain: regPlain,
              status: claim.status,
              createdAt: claim.createdAt
            }
          : null,
        listing: listing
          ? {
              id: listing.id,
              slug: listing.slug,
              name: listing.commonName ?? listing.officialName,
              cityCode: listing.cityCode,
              categoryKey: listing.categoryKey,
              trustStatus: listing.trustStatus
            }
          : null,
        claimant: claimantProfile
          ? {
              userId: claimantProfile.id,
              displayName: claimantProfile.displayName,
              email: claimantProfile.email,
              phoneE164: claimantProfile.phoneE164 ?? null
            }
          : null,
        documents: docs
      };
    });

    enrichedCases.sort((a, b) => {
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return tb - ta;
    });

    return adminJsonResponse({ cases: enrichedCases }, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
