import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { adminJsonResponse, getAdminRequestContext } from '@/lib/admin-api';

function resolvePrivateKybDir(): string {
  const cwd = process.cwd();
  const root =
    cwd.endsWith('apps\\admin') || cwd.endsWith('apps/admin')
      ? path.resolve(cwd, '..', '..')
      : cwd;
  return path.join(root, '.afrolink-private-kyb');
}

/**
 * GET /api/admin/verifications/documents/[docId]/file
 * Streams a private KYB supporting document directly to an authenticated AAL2 staff verifier.
 * Every view is immutably recorded in store.auditLogs.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  const ctx = await getAdminRequestContext(request);
  if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'verifier')) {
    return adminJsonResponse({ error: 'FORBIDDEN', message: 'KYB verifier access required.' }, 403, {
      'X-Request-Id': ctx.requestId
    });
  }

  const { docId } = await context.params;
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const doc = store.verificationDocuments.get(docId);
  if (!doc) {
    return adminJsonResponse({ error: 'NOT_FOUND', message: 'Document not found.' }, 404, {
      'X-Request-Id': ctx.requestId
    });
  }

  if (doc.antivirusScanStatus === 'quarantined') {
    return adminJsonResponse(
      { error: 'QUARANTINED', message: 'Document quarantined and blocked.' },
      403,
      { 'X-Request-Id': ctx.requestId }
    );
  }

  const baseName = path.basename(doc.privateStoragePath);
  if (!baseName || baseName.includes('..')) {
    return adminJsonResponse({ error: 'INVALID_PATH' }, 400, { 'X-Request-Id': ctx.requestId });
  }

  const fullPath = path.join(resolvePrivateKybDir(), baseName);
  try {
    const buf = await fs.readFile(fullPath);

    store.auditLogs.push({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'verifier',
      action: 'kyb.document_viewed',
      resourceType: 'verification_document',
      resourceId: doc.id,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: {
        caseId: doc.caseId,
        documentType: doc.documentType,
        mimeType: doc.mimeType
      },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${baseName}"`,
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff',
        'X-Request-Id': ctx.requestId
      }
    });
  } catch {
    return adminJsonResponse(
      {
        error: 'FILE_UNAVAILABLE',
        message: 'Seeded demo document has no binary file on disk; newly uploaded KYB proofs render here.'
      },
      404,
      { 'X-Request-Id': ctx.requestId }
    );
  }
}
