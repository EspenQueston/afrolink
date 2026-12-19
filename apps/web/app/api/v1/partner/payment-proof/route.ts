import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf'
};

const uploadBuckets = new Map<string, { count: number; resetAt: number }>();

function checkUploadLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const cur = uploadBuckets.get(ip);
  if (!cur || cur.resetAt <= now) {
    uploadBuckets.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= 12) return false;
  cur.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') || 'local';
}

export async function POST(request: Request) {
  if (!checkUploadLimit(getClientIp(request))) {
    return NextResponse.json(
      { error: 'RATE_LIMITED', message: 'Trop de tentatives. Réessayez dans quelques minutes.' },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'INVALID_FORM', message: 'Formulaire multipart requis.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'MISSING_FILE', message: 'Fichier preuve requis.' },
      { status: 400 }
    );
  }

  const ext = ALLOWED_MIMES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: 'UNSUPPORTED_TYPE', message: 'Formats acceptés : JPG, PNG, WebP ou PDF.' },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: 'INVALID_SIZE', message: 'Taille maximale : 5 Mo.' },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const matchesMagicBytes = (buf: Buffer, mime: string): boolean => {
    if (buf.length < 8) return false;
    if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (mime === 'image/png')
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    if (mime === 'image/webp')
      return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (mime === 'application/pdf') return buf.subarray(0, 5).toString('ascii') === '%PDF-';
    return false;
  };
  if (!matchesMagicBytes(buffer, file.type)) {
    return NextResponse.json(
      { error: 'INVALID_FILE_SIGNATURE', message: 'Contenu du fichier non conforme au format déclaré.' },
      { status: 400 }
    );
  }
  const fileName = `proof-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  // Prefer Supabase Storage partner-media bucket when configured.
  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey && supabaseUrl.startsWith('https://')) {
    const objectPath = `payment-proofs/${fileName}`;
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
        return NextResponse.json(
          { url: publicUrl, fileName: file.name, mimeType: file.type, byteSize: file.size },
          { status: 201, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    } catch {
      // Fall through to local public/uploads/payment-proofs/ storage
    }
  }

  const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'payment-proofs');
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, fileName), buffer);

  return NextResponse.json(
    {
      url: `/uploads/payment-proofs/${fileName}`,
      fileName: file.name,
      mimeType: file.type,
      byteSize: file.size
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
