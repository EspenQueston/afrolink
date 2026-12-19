import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

export async function POST(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    // Verify staff sales:manage_credits permission via a no-op read/check
    await repos.partnerSubscriptions.adminList();

    const formData = await request.formData();
    const file = formData.get('file');
    const channel = String(formData.get('channel') ?? 'wechat');
    if (!(file instanceof File)) {
      return adminJsonResponse({ error: 'MISSING_FILE', message: 'Image QR requise.' }, 400, {
        'X-Request-Id': requestId
      });
    }
    const ext = ALLOWED_MIMES[file.type];
    if (!ext) {
      return adminJsonResponse(
        { error: 'UNSUPPORTED_TYPE', message: 'Formats acceptés : JPG, PNG ou WebP.' },
        400,
        { 'X-Request-Id': requestId }
      );
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return adminJsonResponse(
        { error: 'INVALID_SIZE', message: 'Taille maximale : 4 Mo.' },
        400,
        { 'X-Request-Id': requestId }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeChannel = channel === 'alipay' ? 'alipay' : 'wechat';
    const fileName = `${safeChannel}-qr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;

    const supabaseUrl =
      process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (supabaseUrl && serviceKey && supabaseUrl.startsWith('https://')) {
      const objectPath = `payment-qr/${fileName}`;
      try {
        const uploadRes = await fetch(
          `${supabaseUrl}/storage/v1/object/partner-media/${objectPath}`,
          {
            method: 'POST',
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              'Content-Type': file.type,
              'x-upsert': 'true'
            },
            body: buffer
          }
        );
        if (uploadRes.ok) {
          const publicUrl = `${supabaseUrl}/storage/v1/object/public/partner-media/${objectPath}`;
          return adminJsonResponse({ url: publicUrl }, 201, { 'X-Request-Id': requestId });
        }
      } catch {
        // Fallback to shared web public directory
      }
    }

    // Write to apps/web/public/uploads/payment-qr so Web, PWA & Mobile can serve it directly
    const webPublicDir = path.resolve(process.cwd(), '..', 'web', 'public', 'uploads', 'payment-qr');
    await fs.mkdir(webPublicDir, { recursive: true });
    await fs.writeFile(path.join(webPublicDir, fileName), buffer);

    return adminJsonResponse({ url: `/uploads/payment-qr/${fileName}` }, 201, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
