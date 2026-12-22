import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { DomainError, getMemoryStore, syncMemoryStoreFromDisk } from '@afrolink/database';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { getParticipantRole } from '@/lib/chat-service';

const SAFE_FILENAME_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|mp4|mov|webm)$/i;

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm'
};

/**
 * GET /api/v1/chat/media/[filename]
 * Serves private chat media strictly to authenticated conversation participants,
 * the original uploader (pre-send preview), or moderation staff.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    if (!SAFE_FILENAME_RE.test(filename)) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid media identifier.');
    }

    const g = globalThis as unknown as Record<string, Map<string, string> | undefined>;
    const ownerId = g.__afrolinkChatMediaOwnersV1?.get(filename);
    const isStaff = actor.staffRoles.some((r) => r === 'admin' || r === 'moderator');

    let authorized = isStaff || ownerId === actor.userId;

    if (!authorized) {
      syncMemoryStoreFromDisk();
      const store = getMemoryStore();
      const targetUrl = `/api/v1/chat/media/${filename}`;
      for (const [convId, msgs] of store.chatMessages.entries()) {
        if (!msgs.some((m) => m.attachmentUrl === targetUrl)) continue;
        const conv = store.chatConversations.get(convId);
        if (conv && getParticipantRole(conv, actor)) {
          authorized = true;
          break;
        }
      }
    }

    if (!authorized) {
      throw new DomainError('FORBIDDEN', 403, 'You do not have access to this media file.');
    }

    const filePath = path.join(process.cwd(), '.afrolink-private-media', 'chat', filename);
    let data: Buffer;
    try {
      data = await fs.readFile(filePath);
    } catch {
      throw new DomainError('NOT_FOUND', 404, 'Media file not found.');
    }

    const ext = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
    const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(data.length),
        'Cache-Control': 'private, max-age=3600',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'X-Request-Id': requestId
      }
    });
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
