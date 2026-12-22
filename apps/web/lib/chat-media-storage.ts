import fs from 'node:fs/promises';
import path from 'node:path';

const BUCKET_NAME = 'chat-media';
const LOCAL_CHAT_DIR = path.join(process.cwd(), '.afrolink-private-media', 'chat');

function getSupabaseStorageConfig(): { url: string; serviceKey: string } | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

/**
 * Persists private chat media to Supabase Storage (private bucket `chat-media`) when
 * configured in production/staging, with automatic local private-disk fallback for dev/offline.
 */
export async function savePrivateChatMedia(
  filename: string,
  buffer: Buffer,
  contentType: string
): Promise<'supabase' | 'local'> {
  const supa = getSupabaseStorageConfig();
  if (supa) {
    try {
      const res = await fetch(`${supa.url}/storage/v1/object/${BUCKET_NAME}/${encodeURIComponent(filename)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supa.serviceKey}`,
          apikey: supa.serviceKey,
          'Content-Type': contentType,
          'x-upsert': 'true'
        },
        body: new Uint8Array(buffer),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) return 'supabase';
    } catch {
      // Fall through to local private disk storage
    }
  }

  await fs.mkdir(LOCAL_CHAT_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_CHAT_DIR, filename), buffer);
  return 'local';
}

/**
 * Loads private chat media from local private disk or Supabase Storage private bucket.
 */
export async function loadPrivateChatMedia(filename: string): Promise<Buffer | null> {
  // 1. Check local private disk first (fast path)
  try {
    return await fs.readFile(path.join(LOCAL_CHAT_DIR, filename));
  } catch {
    // Try Supabase private bucket
  }

  const supa = getSupabaseStorageConfig();
  if (supa) {
    try {
      const res = await fetch(`${supa.url}/storage/v1/object/authenticated/${BUCKET_NAME}/${encodeURIComponent(filename)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${supa.serviceKey}`,
          apikey: supa.serviceKey
        },
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        return Buffer.from(await res.arrayBuffer());
      }
    } catch {
      return null;
    }
  }

  return null;
}
