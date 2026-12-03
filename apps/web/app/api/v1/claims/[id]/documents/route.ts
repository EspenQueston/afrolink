import { NextResponse } from 'next/server';
import {
  createAntivirusScannerFromEnv,
  createPrivateDocumentStorageFromEnv,
  DomainError,
  extensionForMime,
  inspectKybFile,
  KYB_MAX_BYTES,
  sha256OfBytes
} from '@afrolink/database';
import { kybDocumentTypeSchema } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

// node:net (ClamAV) and node:fs (local storage) need the Node.js runtime.
export const runtime = 'nodejs';

const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { repos, requestId, actor } = await getRequestContext(request);
  try {
    if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    const { id } = await context.params;
    const data = await repos.partners.listClaimDocuments(id);
    return NextResponse.json(data, { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

/**
 * multipart/form-data: file (PDF, JPEG, PNG or WebP, 10 MB max) + documentType.
 * Order: auth -> size -> real file type -> antivirus -> private storage -> case record.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { repos, requestId, actor } = await getRequestContext(request);
  try {
    if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    const { id: claimId } = await context.params;

    const declaredLength = Number(request.headers.get('content-length') ?? '0');
    if (declaredLength > KYB_MAX_BYTES + MULTIPART_OVERHEAD_BYTES) {
      throw new DomainError('VALIDATION_ERROR', 413, 'File too large.', { code: 'FILE_TOO_LARGE' });
    }
    // Fail before reading the body when the claim cannot take documents.
    const target = await repos.partners.getClaimUploadTarget(claimId);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new DomainError('VALIDATION_ERROR', 400, 'Expected multipart/form-data.');
    }
    const file = form.get('file');
    const documentType = kybDocumentTypeSchema.parse(form.get('documentType'));
    if (!(file instanceof Blob)) {
      throw new DomainError('VALIDATION_ERROR', 400, 'A file is required.', { code: 'FILE_EMPTY' });
    }
    if (file.size > KYB_MAX_BYTES) {
      throw new DomainError('VALIDATION_ERROR', 413, 'File too large.', { code: 'FILE_TOO_LARGE' });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const inspection = inspectKybFile(bytes, file.type);
    if (!inspection.ok) {
      await repos.partners.recordRejectedClaimDocument({ claimId, reason: inspection.reason });
      const status = inspection.reason === 'FILE_TOO_LARGE' ? 413 : 415;
      throw new DomainError('VALIDATION_ERROR', status, 'File refused.', { code: inspection.reason });
    }

    const scanner = createAntivirusScannerFromEnv();
    if (!scanner) {
      throw new DomainError('SERVICE_UNAVAILABLE', 503, 'Document scanning is unavailable.', { code: 'SCANNER_UNAVAILABLE' });
    }
    let scan;
    try {
      scan = await scanner.scan(bytes);
    } catch {
      throw new DomainError('SERVICE_UNAVAILABLE', 503, 'Document scanning is unavailable.', { code: 'SCANNER_UNAVAILABLE' });
    }
    if (scan.status === 'infected') {
      await repos.partners.recordRejectedClaimDocument({ claimId, reason: 'FILE_INFECTED', signature: scan.signature });
      throw new DomainError('VALIDATION_ERROR', 422, 'File refused by the antivirus.', { code: 'FILE_INFECTED' });
    }

    const documentId = globalThis.crypto.randomUUID();
    const storagePath = `${target.organizationId}/${target.caseId}/${documentId}.${extensionForMime(inspection.mimeType)}`;
    const storage = createPrivateDocumentStorageFromEnv();
    await storage.put(storagePath, bytes, inspection.mimeType);

    try {
      const document = await repos.partners.attachClaimDocument({
        claimId,
        documentId,
        documentType,
        privateStoragePath: storagePath,
        mimeType: inspection.mimeType,
        byteSize: bytes.length,
        sha256: sha256OfBytes(bytes),
        scanEngine: scan.engine
      });
      return NextResponse.json(
        { document, item: document },
        { status: 201, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
      );
    } catch (err) {
      await storage.remove(storagePath).catch(() => undefined);
      throw err;
    }
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
