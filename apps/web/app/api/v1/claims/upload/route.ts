import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getRequestContext } from '@/lib/api-helpers';

function jsonResponse(body: unknown, opts: { status: number; requestId: string }) {
  return NextResponse.json(body, {
    status: opts.status,
    headers: { 'X-Request-Id': opts.requestId }
  });
}

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_DOC_TYPES = new Set(['business_license', 'representative_id', 'storefront_photo']);

function detectKybFile(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: 'pdf', mime: 'application/pdf' };
  }
  return null;
}

function resolvePrivateKybDir(): string {
  const cwd = process.cwd();
  const root =
    cwd.endsWith('apps\\web') || cwd.endsWith('apps/web')
      ? path.resolve(cwd, '..', '..')
      : cwd;
  return path.join(root, '.afrolink-private-kyb');
}

/**
 * POST /api/v1/claims/upload
 * Authenticated private upload for KYB supporting documents (PNG/JPG/WEBP/PDF).
 * Files are stored outside public/ and are only streamed to AAL2 admin verifiers.
 */
export async function POST(request: Request) {
  const ctx = await getRequestContext(request);
  if (!ctx.actor) {
    return jsonResponse(
      { error: 'UNAUTHORIZED', message: 'Authentication required to upload KYB documents.' },
      { status: 401, requestId: ctx.requestId }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawDocType = String(formData.get('documentType') ?? 'business_license').trim();
    const documentType = ALLOWED_DOC_TYPES.has(rawDocType) ? rawDocType : 'business_license';

    if (!(file instanceof File)) {
      return jsonResponse(
        { error: 'MISSING_FILE', message: 'Document file is required.' },
        { status: 400, requestId: ctx.requestId }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return jsonResponse(
        { error: 'INVALID_SIZE', message: 'File must be between 1 B and 10 MB.' },
        { status: 400, requestId: ctx.requestId }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const detected = detectKybFile(buf);
    if (!detected) {
      return jsonResponse(
        { error: 'UNSUPPORTED_MEDIA', message: 'Only PNG, JPG, WEBP, and PDF files are accepted.' },
        { status: 400, requestId: ctx.requestId }
      );
    }

    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    const storageKey = `kyb-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;
    const dir = resolvePrivateKybDir();
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, storageKey), buf);

    return jsonResponse(
      {
        storageKey,
        documentType,
        mimeType: detected.mime,
        fileName: file.name || storageKey,
        byteSize: buf.length,
        sha256
      },
      { status: 201, requestId: ctx.requestId }
    );
  } catch {
    return jsonResponse(
      { error: 'UPLOAD_FAILED', message: 'Could not process uploaded KYB document.' },
      { status: 500, requestId: ctx.requestId }
    );
  }
}
