import { NextResponse } from 'next/server';
import { getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import { getRequestContext } from '@/lib/api-helpers';

/**
 * GET /api/v1/claims/mine
 * Lists all KYB claims & verification dossiers belonging to the authenticated user,
 * including the verifier's latest decision note/reason and uploaded documents.
 */
export async function GET(request: Request) {
  const ctx = await getRequestContext(request);
  if (!ctx.actor) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Authentication required.' },
      { status: 401, headers: { 'X-Request-Id': ctx.requestId } }
    );
  }

  syncMemoryStoreFromDisk();
  const store = getMemoryStore();

  const userClaims = Array.from(store.claims.values()).filter(
    (c) => c.claimantUserId === ctx.actor!.userId
  );

  const items = userClaims.map((claim) => {
    const vCase =
      Array.from(store.verificationCases.values()).find((vc) => vc.claimId === claim.id) ?? null;
    const listing = store.listings.get(claim.listingId) ?? null;

    const docs = (vCase?.documentIds ?? [])
      .map((docId) => store.verificationDocuments.get(docId))
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
      .map((d) => ({
        id: d.id,
        documentType: d.documentType,
        mimeType: d.mimeType,
        createdAt: d.createdAt
      }));

    // Find latest verifier message from kyb_decided notification for this case
    const latestNotif = vCase
      ? store.notifications.find(
          (n) =>
            n.recipientUserId === ctx.actor!.userId &&
            (n.notificationType === 'kyb_decided' || n.notificationType === 'partner_kyb_decided') &&
            n.payload?.caseId === vCase.id
        )
      : null;

    const verifierMessage =
      typeof latestNotif?.payload?.reason === 'string' && latestNotif.payload.reason.trim()
        ? latestNotif.payload.reason.trim()
        : null;

    return {
      claimId: claim.id,
      caseId: vCase?.id ?? null,
      status: vCase?.status ?? (claim.status === 'approved' ? 'approved' : 'open'),
      legalName: claim.legalName,
      displayName: claim.displayName,
      representativeRole: claim.representativeRole,
      listing: listing
        ? {
            id: listing.id,
            slug: listing.slug,
            name: listing.commonName ?? listing.officialName,
            cityCode: listing.cityCode,
            categoryKey: listing.categoryKey
          }
        : null,
      documents: docs,
      verifierMessage,
      createdAt: claim.createdAt,
      decidedAt: vCase?.decidedAt ?? null
    };
  });

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return NextResponse.json(
    { items },
    { status: 200, headers: { 'X-Request-Id': ctx.requestId } }
  );
}
