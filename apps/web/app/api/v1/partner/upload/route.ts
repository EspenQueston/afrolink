import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['application/pdf', 'pdf']
]);

type PartnerUploadPurpose = 'kyb_license' | 'kyb_office' | 'wechat_qr' | 'listing_photo' | 'logo';

function resolvePurpose(raw: string): PartnerUploadPurpose {
  if (
    raw === 'kyb_office' ||
    raw === 'wechat_qr' ||
    raw === 'listing_photo' ||
    raw === 'logo'
  ) {
    return raw;
  }
  return 'kyb_license';
}

function hasValidMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 4) return false;
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'application/pdf') return buf.subarray(0, 4).toString('ascii') === '%PDF';
  return false;
}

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
    const purpose = resolvePurpose(String(formData.get('purpose') ?? 'kyb_license'));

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
    const isImageOnly = purpose === 'wechat_qr' || purpose === 'listing_photo' || purpose === 'logo';
    if (isImageOnly && file.type === 'application/pdf') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Please upload an image (JPG, PNG, WebP).' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'File must be smaller than 8 MB.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (!hasValidMagicBytes(bytes, file.type)) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid or corrupted file signature.' },
        { status: 400, headers: { 'X-Request-Id': requestId } }
      );
    }

    const fileName = `${purpose}-${crypto.randomUUID()}.${ext}`;
    const objectPath = `${orgId}/${fileName}`;
    const bucket = isImageOnly ? 'partner-media' : 'kyb-documents';

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      try {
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
      } catch {
        // Fall through to local disk storage when Supabase Storage is unreachable
      }
    }

    // Local disk storage fallback (served immediately by Web :3100 and mirrored to Admin :3101)
    const webUploadsDir = path.join(process.cwd(), 'public', 'uploads', 'partner', orgId);
    await fs.mkdir(webUploadsDir, { recursive: true });
    await fs.writeFile(path.join(webUploadsDir, fileName), bytes);

    try {
      const adminUploadsDir = path.resolve(
        process.cwd(),
        '..',
        'admin',
        'public',
        'uploads',
        'partner',
        orgId
      );
      await fs.mkdir(adminUploadsDir, { recursive: true });
      await fs.writeFile(path.join(adminUploadsDir, fileName), bytes);
    } catch {
      // Best-effort mirror to admin app in monorepo
    }

    const publicRelativeUrl = `/uploads/partner/${orgId}/${fileName}`;
    return NextResponse.json(
      {
        url: publicRelativeUrl,
        storagePath: `local/${orgId}/${fileName}`,
        bucket
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
