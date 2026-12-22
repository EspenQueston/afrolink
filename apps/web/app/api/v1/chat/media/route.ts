import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DomainError } from '@afrolink/database';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

function detectMediaByMagicBytes(buf: Buffer): { mime: string; ext: string; kind: 'image' | 'video' } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg', kind: 'image' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png', kind: 'image' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp', kind: 'image' };
  }
  // MP4 / MOV: ....ftyp
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    const isMov = brand.startsWith('qt');
    return {
      mime: isMov ? 'video/quicktime' : 'video/mp4',
      ext: isMov ? 'mov' : 'mp4',
      kind: 'video'
    };
  }
  // WebM: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mime: 'video/webm', ext: 'webm', kind: 'video' };
  }
  return null;
}

/**
 * POST /api/v1/chat/media
 * Validates uploaded photo/video via strict magic-byte inspection (no spoofed files)
 * and stores safely under public/uploads/chat/.
 */
export async function POST(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Missing file field.');
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const detected = detectMediaByMagicBytes(buf);
    if (!detected) {
      throw new DomainError(
        'VALIDATION_ERROR',
        415,
        'Unsupported media format. Allowed: JPG, PNG, WebP, MP4, MOV, WebM.'
      );
    }
    const maxBytes = detected.kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (buf.length > maxBytes) {
      throw new DomainError(
        'VALIDATION_ERROR',
        413,
        detected.kind === 'video'
          ? 'Video exceeds 25 MB limit.'
          : 'Image exceeds 5 MB limit.'
      );
    }

    const dir = path.join(process.cwd(), '.afrolink-private-media', 'chat');
    await fs.mkdir(dir, { recursive: true });
    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    await fs.writeFile(path.join(dir, filename), buf);

    const g = globalThis as unknown as Record<string, Map<string, string> | undefined>;
    if (!g.__afrolinkChatMediaOwnersV1) g.__afrolinkChatMediaOwnersV1 = new Map();
    g.__afrolinkChatMediaOwnersV1.set(filename, actor.userId);

    return NextResponse.json(
      {
        url: `/api/v1/chat/media/${filename}`,
        mime: detected.mime,
        sizeBytes: buf.length,
        kind: detected.kind
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
