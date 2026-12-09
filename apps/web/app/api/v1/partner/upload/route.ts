import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['application/pdf', 'pdf']
]);

export async function POST(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Authentication required.' },
        { status: 401, headers: { 'X-Request-Id': requestId } }
      );
    }
    const orgId = actor.orgMemberships[0]?.organizationId;
    if (!orgId) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Partner organization membership required.' },
        { status: 403, headers: { 'X-Request-Id': requestId } }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const rawPurpose = String(formData.get('purpose') ?? 'kyb_license');
    const purpose =
      rawPurpose === 'kyb_office' || rawPurpose === 'wechat_qr' ? rawPurpose : 'kyb_license';

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'File is required.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }
    const ext = ALLOWED_MIME.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Supported formats: JPG, PNG, WebP, PDF.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }
    if (purpose === 'wechat_qr' && file.type === 'application/pdf') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'WeChat QR must be an image (JPG, PNG, WebP).' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'File must be smaller than 5 MB.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `${purpose}-${crypto.randomUUID()}.${ext}`;
    const objectPath = `${orgId}/${fileName}`;
    const bucket = purpose === 'wechat_qr' ? 'partner-media' : 'kyb-documents';

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const uploadRes = await fetch(
        `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${objectPath}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
            'Content-Type': file.type,
            'x-upsert': 'true'
          },
          body: bytes
        }
      );

      if (uploadRes.ok) {
        if (bucket === 'partner-media') {
          const publicUrl = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${objectPath}`;
          return NextResponse.json(
            { url: publicUrl, storagePath: `${bucket}/${objectPath}`, bucket },
            { status: 201, headers: { 'X-Request-Id': requestId } }
          );
        }
        // Private KYB bucket: return short-lived signed URL (120s) + private storage path
        const signRes = await fetch(
          `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/sign/${bucket}/${objectPath}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${serviceRoleKey}`,
              apikey: serviceRoleKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ expiresIn: 120 })
          }
        );
        const signed = signRes.ok
          ? ((await signRes.json()) as { signedURL?: string })
          : null;
        const signedUrl = signed?.signedURL
          ? `${supabaseUrl.replace(/\/$/, '')}/storage/v1${signed.signedURL}`
          : `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/authenticated/${bucket}/${objectPath}`;
        return NextResponse.json(
          { url: signedUrl, storagePath: `${bucket}/${objectPath}`, bucket, private: true },
          { status: 201, headers: { 'X-Request-Id': requestId } }
        );
      }
    }

    // Local development fallback when Supabase Storage service role is not configured
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'partner', orgId);
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, fileName), bytes);
    const origin =
      process.env.NEXT_PUBLIC_WEB_URL?.replace(/\/$/, '') || 'https://afrolink.local';
    return NextResponse.json(
      {
        url: `${origin}/uploads/partner/${orgId}/${fileName}`,
        storagePath: `local/${orgId}/${fileName}`,
        bucket
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
