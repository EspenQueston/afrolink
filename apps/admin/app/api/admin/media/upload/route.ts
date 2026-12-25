import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

function detectImageExtension(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function resolveMonorepoRoot(): string {
  const cwd = process.cwd();
  if (cwd.endsWith('apps\\admin') || cwd.endsWith('apps/admin')) {
    return path.resolve(cwd, '..', '..');
  }
  return cwd;
}

/**
 * POST /api/admin/media/upload
 * Uploads a listing photo or WeChat QR image from computer/mobile device.
 * Writes to both apps/web/public/uploads/listings and apps/admin/public/uploads/listings
 * so the returned relative path (/uploads/listings/<id>.<ext>) renders across Admin, Web/PWA, and Mobile.
 */
export async function POST(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || ctx.actor.staffRoles.length === 0) {
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Staff access required.' }, 403, {
        'X-Request-Id': ctx.requestId
      });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const kind = String(formData.get('kind') ?? 'photo');

    if (!(file instanceof File)) {
      return adminJsonResponse({ error: 'MISSING_FILE', message: 'Image file is required.' }, 400, {
        'X-Request-Id': ctx.requestId
      });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return adminJsonResponse(
        { error: 'INVALID_SIZE', message: 'Image must be under 8 MB.' },
        400,
        { 'X-Request-Id': ctx.requestId }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const detected = detectImageExtension(buf);
    if (!detected) {
      return adminJsonResponse(
        { error: 'UNSUPPORTED_MEDIA', message: 'Only PNG, JPG, and WEBP images are supported.' },
        400,
        { 'X-Request-Id': ctx.requestId }
      );
    }

    const prefix = kind === 'wechat_qr' ? 'qr' : 'place';
    const filename = `${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;
    const root = resolveMonorepoRoot();
    const targets = [
      path.join(root, 'apps', 'admin', 'public', 'uploads', 'listings'),
      path.join(root, 'apps', 'web', 'public', 'uploads', 'listings')
    ];

    for (const dir of targets) {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, filename), buf);
    }

    const url = `/uploads/listings/${filename}`;
    return adminJsonResponse(
      { url, filename, mime: detected.mime, sizeBytes: buf.length },
      201,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
