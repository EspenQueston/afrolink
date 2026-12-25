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

const supplementRequestSchema = z.object({
  caseId: z.string().trim().min(1, 'Dossier ID manquant.'),
  legalName: z.string().trim().min(2, 'Raison sociale obligatoire (min 2 car.).').max(160),
  displayName: z.string().trim().min(2, 'Nom commercial obligatoire (min 2 car.).').max(160),
  representativeRole: z.string().trim().min(2).max(120).optional(),
  businessRegistrationNumber: z.string().trim().max(80).optional(),
  note: z.string().trim().max(1000).optional(),
  documents: z.array(supplementDocSchema).max(6).default([])
});

/**
 * POST /api/v1/claims/supplement
 * Server-side validated KYB supplement resubmission.
 * Verifies ownership, ensures mandatory company fields + Business License & Representative ID are present,
 * attaches newly uploaded documents, transitions case back to `open`, and logs to Audit Logs.
 */
export async function POST(request: Request) {
  const ctx = await getRequestContext(request);
  if (!ctx.actor) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Connexion requise pour renvoyer votre dossier KYB.' },
      { status: 401, headers: { 'X-Request-Id': ctx.requestId } }
    );
  }

  try {
    const rawBody = await request.json();
    const parsedResult = supplementRequestSchema.safeParse(rawBody);
    if (!parsedResult.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsedResult.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: parsedResult.error.issues[0]?.message ?? 'Veuillez remplir tous les champs obligatoires (*).',
          fieldErrors
        },
        { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    const parsed = parsedResult.data;

    if (parsed.businessRegistrationNumber && parsed.businessRegistrationNumber.length < 6) {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Le numéro de licence / USCC doit contenir au moins 6 caractères.',
          fieldErrors: { businessRegistrationNumber: 'Minimum 6 caractères.' }
        },
        { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();

    const vCase = store.verificationCases.get(parsed.caseId);
    if (!vCase || !vCase.claimId) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Dossier KYB introuvable.' },
        { status: 404, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    const claim = store.claims.get(vCase.claimId);
    if (!claim || claim.claimantUserId !== ctx.actor.userId) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Vous n’êtes pas propriétaire de ce dossier KYB.' },
        { status: 403, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    if (vCase.status !== 'pending_supplement') {
      return NextResponse.json(
        {
          error: 'INVALID_STATE',
          message: 'Ce dossier n’est plus en attente de complément.'
        },
        { status: 409, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    // Check existing + new document types server-side: both business_license & representative_id are mandatory
    const existingTypes = new Set(
      vCase.documentIds
        .map((id) => store.verificationDocuments.get(id)?.documentType)
        .filter((t): t is string => Boolean(t))
    );
    for (const d of parsed.documents) existingTypes.add(d.documentType);

    const missingDocs: string[] = [];
    const docFieldErrors: Record<string, string> = {};
    if (!existingTypes.has('business_license')) {
      missingDocs.push('Licence commerciale');
      docFieldErrors.business_license = 'Licence commerciale obligatoire.';
    }
    if (!existingTypes.has('representative_id')) {
      missingDocs.push('Pièce d’identité du représentant');
      docFieldErrors.representative_id = 'Pièce d’identité obligatoire.';
    }
    if (missingDocs.length > 0) {
      return NextResponse.json(
        {
          error: 'MISSING_REQUIRED_DOCUMENTS',
          message: `Justificatif(s) obligatoire(s) manquant(s) : ${missingDocs.join(' et ')}.`,
          fieldErrors: docFieldErrors
        },
        { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
      );
    }

    const nowIso = new Date().toISOString();
    const retentionUntil = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();

    claim.legalName = parsed.legalName;
    claim.displayName = parsed.displayName;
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
    vCase.createdAt = nowIso;
    claim.status = 'in_review';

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
    const message = err instanceof Error ? err.message : 'Erreur lors du traitement du complément KYB.';
    return NextResponse.json(
      { error: 'SERVER_ERROR', message },
      { status: 400, headers: { 'X-Request-Id': ctx.requestId } }
    );
  }
}
