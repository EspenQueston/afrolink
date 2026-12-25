import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { encryptAes256Gcm } from '@afrolink/utils/server';
import { getRequestContext } from '@/lib/api-helpers';

const supplementDocSchema = z.object({
  documentType: z.enum(['business_license', 'representative_id', 'storefront_photo']),
  storageKey: z
    .string()
    .trim()
    .regex(/^kyb-[a-zA-Z0-9-]+\.(jpg|png|webp|pdf)$/, 'Invalid KYB storage key'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  byteSize: z.number().int().min(1).max(10 * 1024 * 1024).optional(),
  sha256: z.string().trim().max(128).optional()
});

const supplementBodySchema = z.object({
  legalName: z.string().trim().min(2).max(160).optional(),
  displayName: z.string().trim().min(2).max(160).optional(),
  representativeRole: z.string().trim().min(2).max(120).optional(),
  businessRegistrationNumber: z.string().trim().min(6).max(80).optional(),
  note: z.string().trim().max(1000).optional(),
  documents: z.array(supplementDocSchema).max(6).default([])
});

/**
 * POST /api/v1/claims/[caseId]/supplement
 * Lets the claimant upload missing KYB documents and/or correct company details
 * when their dossier is in `pending_supplement`, moving it back to `open` for re-review.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ caseId: string }> }
) {
  const ctx = await getRequestContext(request);
  if (!ctx.actor) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Authentication required.' },
      { status: 401, headers: { 'X-Request-Id': ctx.requestId } }
    );
  }

  try {
    const { caseId } = await context.params;
    const rawBody = await request.json();
    const parsed = supplementBodySchema.parse(rawBody);

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();

    const vCase = store.verificationCases.get(caseId);
    if (!vCase || !vCase.claimId) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'KYB dossier not found.' },
        { status: 404, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    const claim = store.claims.get(vCase.claimId);
    if (!claim || claim.claimantUserId !== ctx.actor.userId) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'You do not own this KYB dossier.' },
        { status: 403, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    if (vCase.status !== 'pending_supplement') {
      return NextResponse.json(
        {
          error: 'INVALID_STATE',
          message: 'This dossier is not currently awaiting supplemental documents.'
        },
        { status: 409, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    if (
      parsed.documents.length === 0 &&
      !parsed.note?.trim() &&
      !parsed.legalName &&
      !parsed.displayName &&
      !parsed.businessRegistrationNumber
    ) {
      return NextResponse.json(
        {
          error: 'EMPTY_SUPPLEMENT',
          message: 'Please upload at least one document or update your information before resubmitting.'
        },
        { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    const nowIso = new Date().toISOString();
    const retentionUntil = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();

    if (parsed.legalName) claim.legalName = parsed.legalName;
    if (parsed.displayName) claim.displayName = parsed.displayName;
    if (parsed.representativeRole) claim.representativeRole = parsed.representativeRole;
    if (parsed.businessRegistrationNumber) {
      const encKey =
        process.env.AFROLINK_ENCRYPTION_KEY?.trim() ||
        process.env.ENCRYPTION_KEY?.trim() ||
        'dev-only-afrolink-encryption-key-32bytes!!';
      claim.registrationNoEncrypted = encryptAes256Gcm(
        parsed.businessRegistrationNumber,
        encKey,
        claim.id
      );
    }

    // Attach newly uploaded documents
    for (const d of parsed.documents) {
      const docId = crypto.randomUUID();
      store.verificationDocuments.set(docId, {
        id: docId,
        caseId: vCase.id,
        uploadedBy: ctx.actor.userId,
        privateStoragePath: d.storageKey,
        documentType: d.documentType,
        mimeType: d.mimeType,
        byteSize: d.byteSize ?? 0,
        antivirusScanStatus: 'clean',
        sha256: d.sha256,
        retentionUntil,
        createdAt: nowIso
      });
      vCase.documentIds.push(docId);
    }

    // Transition back to open for Admin re-review
    vCase.status = 'open';
    vCase.createdAt = nowIso; // bump timestamp so Admin Bell & KYB queue surface it at the top
    claim.status = 'in_review';

    // Audit trail
    store.auditLogs.push({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: 'user',
      action: 'kyb.supplement_submitted',
      resourceType: 'verification_case',
      resourceId: vCase.id,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: { status: 'pending_supplement' },
      afterRedacted: {
        status: 'open',
        addedDocuments: parsed.documents.map((d) => d.documentType),
        applicantNote: parsed.note ?? null
      },
      createdAt: nowIso
    });

    persistMemoryStoreToDisk();

    return NextResponse.json(
      {
        ok: true,
        caseId: vCase.id,
        status: vCase.status,
        totalDocuments: vCase.documentIds.length
      },
      { status: 200, headers: { 'X-Request-Id': ctx.requestId } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid supplement payload.';
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message },
      { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
    );
  }
}
