import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DomainError } from './errors';

/**
 * KYB documents (spec §5.7, §14.1): every upload is size-checked, its real type is read
 * from the file's first bytes (never trusted from the browser), PDFs carrying active
 * content are refused, the bytes are scanned by an antivirus, then stored in a private
 * bucket. Verifiers only ever get a short-lived signed link.
 */

export const KYB_BUCKET = 'partner-kyb-private';
export const KYB_MAX_BYTES = 10 * 1024 * 1024;
export const KYB_MAX_DOCUMENTS_PER_CASE = 6;
export const KYB_SIGNED_URL_TTL_SECONDS = 120;

export type KybMimeType = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

const EXTENSIONS: Record<KybMimeType, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

export function extensionForMime(mime: KybMimeType): string {
  return EXTENSIONS[mime];
}

// ---------------------------------------------------------------------------
// File type
// ---------------------------------------------------------------------------

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((b, i) => bytes[offset + i] === b);
}

/** Reads the real type from the file signature. Returns null for anything not accepted. */
export function sniffKybMimeType(bytes: Uint8Array): KybMimeType | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp';
  }
  return null;
}

/** PDF features that run code or carry other files: never needed for a licence scan. */
const PDF_ACTIVE_CONTENT = /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/;

export function pdfHasActiveContent(bytes: Uint8Array): boolean {
  // latin1 keeps a 1:1 byte mapping so the keywords are found anywhere in the file.
  return PDF_ACTIVE_CONTENT.test(Buffer.from(bytes).toString('latin1'));
}

export type KybFileRejection = 'FILE_EMPTY' | 'FILE_TOO_LARGE' | 'FILE_TYPE_NOT_ALLOWED' | 'FILE_TYPE_MISMATCH' | 'FILE_ACTIVE_CONTENT';

export function inspectKybFile(
  bytes: Uint8Array,
  declaredMime: string | null | undefined
): { ok: true; mimeType: KybMimeType } | { ok: false; reason: KybFileRejection } {
  if (bytes.length === 0) return { ok: false, reason: 'FILE_EMPTY' };
  if (bytes.length > KYB_MAX_BYTES) return { ok: false, reason: 'FILE_TOO_LARGE' };
  const sniffed = sniffKybMimeType(bytes);
  if (!sniffed) return { ok: false, reason: 'FILE_TYPE_NOT_ALLOWED' };
  const declared = (declaredMime ?? '').toLowerCase().replace('image/jpg', 'image/jpeg');
  if (declared && declared !== 'application/octet-stream' && declared !== sniffed) {
    return { ok: false, reason: 'FILE_TYPE_MISMATCH' };
  }
  if (sniffed === 'application/pdf' && pdfHasActiveContent(bytes)) {
    return { ok: false, reason: 'FILE_ACTIVE_CONTENT' };
  }
  return { ok: true, mimeType: sniffed };
}

export function sha256OfBytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

// ---------------------------------------------------------------------------
// Antivirus
// ---------------------------------------------------------------------------

export interface AntivirusResult {
  status: 'clean' | 'infected';
  signature?: string;
  engine: string;
}

export interface AntivirusScanner {
  readonly engine: string;
  scan(bytes: Uint8Array): Promise<AntivirusResult>;
}

/** ClamAV daemon over TCP (INSTREAM). Run it with the official clamav/clamav image. */
export function createClamAvScanner(options: { host: string; port?: number; timeoutMs?: number }): AntivirusScanner {
  const port = options.port ?? 3310;
  const timeoutMs = options.timeoutMs ?? 30_000;
  return {
    engine: 'clamav',
    scan(bytes) {
      return new Promise<AntivirusResult>((resolve, reject) => {
        const socket = net.createConnection({ host: options.host, port });
        const chunks: Buffer[] = [];
        socket.setTimeout(timeoutMs, () => socket.destroy(new Error('ClamAV timeout')));
        socket.on('error', reject);
        socket.on('data', (d) => chunks.push(d));
        socket.on('end', () => {
          const reply = Buffer.concat(chunks).toString('utf8').replace(/\0/g, '').trim();
          // "stream: OK" | "stream: Eicar-Signature FOUND" | "... ERROR"
          if (/\bOK$/.test(reply)) return resolve({ status: 'clean', engine: 'clamav' });
          const found = /:\s*(.+)\s+FOUND$/.exec(reply);
          if (found) return resolve({ status: 'infected', signature: found[1], engine: 'clamav' });
          reject(new Error(`ClamAV error: ${reply || 'empty reply'}`));
        });
        socket.on('connect', () => {
          socket.write('zINSTREAM\0');
          const chunkSize = 64 * 1024;
          for (let offset = 0; offset < bytes.length; offset += chunkSize) {
            const chunk = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
            const size = Buffer.alloc(4);
            size.writeUInt32BE(chunk.length, 0);
            socket.write(size);
            socket.write(chunk);
          }
          socket.end(Buffer.alloc(4)); // zero-length chunk ends the stream
        });
      });
    }
  };
}

const EICAR = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

/**
 * Local development and tests only: recognises the EICAR test file. Never used in
 * staging or production (see createAntivirusScannerFromEnv).
 */
export function createDevelopmentScanner(): AntivirusScanner {
  return {
    engine: 'development-eicar-only',
    async scan(bytes) {
      const text = Buffer.from(bytes).toString('latin1');
      return text.includes(EICAR)
        ? { status: 'infected', signature: 'Eicar-Test-Signature', engine: 'development-eicar-only' }
        : { status: 'clean', engine: 'development-eicar-only' };
    }
  };
}

function isDeployedEnv(env: Record<string, string | undefined>): boolean {
  return env.AFROLINK_ENV === 'staging' || env.AFROLINK_ENV === 'production';
}

/** CLAMAV_HOST is required in staging/production: uploads are refused without a scanner. */
export function createAntivirusScannerFromEnv(env: Record<string, string | undefined> = process.env): AntivirusScanner | null {
  if (env.CLAMAV_HOST) {
    return createClamAvScanner({ host: env.CLAMAV_HOST, port: env.CLAMAV_PORT ? Number(env.CLAMAV_PORT) : undefined });
  }
  return isDeployedEnv(env) ? null : createDevelopmentScanner();
}

// ---------------------------------------------------------------------------
// Private storage
// ---------------------------------------------------------------------------

export interface PrivateDocumentStorage {
  readonly kind: 'supabase' | 'local';
  put(objectPath: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(objectPath: string): Promise<void>;
  /** A link valid for ttlSeconds. */
  createSignedUrl(objectPath: string, ttlSeconds: number, options: { downloadName: string; documentId: string }): Promise<string>;
}

/** Supabase Storage through its REST API with the service role (server side only). */
export function createSupabasePrivateStorage(options: {
  url: string;
  serviceRoleKey: string;
  bucket?: string;
}): PrivateDocumentStorage {
  const base = options.url.replace(/\/$/, '');
  const bucket = options.bucket ?? KYB_BUCKET;
  const auth = { Authorization: `Bearer ${options.serviceRoleKey}`, apikey: options.serviceRoleKey };
  const encode = (p: string) => p.split('/').map(encodeURIComponent).join('/');
  return {
    kind: 'supabase',
    async put(objectPath, bytes, contentType) {
      const res = await fetch(`${base}/storage/v1/object/${bucket}/${encode(objectPath)}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': contentType, 'x-upsert': 'false', 'cache-control': 'no-store' },
        body: Buffer.from(bytes)
      });
      if (!res.ok) throw new Error(`Storage upload failed (HTTP ${res.status})`);
    },
    async remove(objectPath) {
      await fetch(`${base}/storage/v1/object/${bucket}`, {
        method: 'DELETE',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefixes: [objectPath] })
      });
    },
    async createSignedUrl(objectPath, ttlSeconds, { downloadName }) {
      const res = await fetch(`${base}/storage/v1/object/sign/${bucket}/${encode(objectPath)}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresIn: ttlSeconds })
      });
      if (!res.ok) throw new Error(`Storage signing failed (HTTP ${res.status})`);
      const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
      const signed = data.signedURL ?? data.signedUrl;
      if (!signed) throw new Error('Storage signing returned no URL');
      const url = new URL(`${base}/storage/v1${signed.startsWith('/') ? '' : '/'}${signed}`);
      url.searchParams.set('download', downloadName);
      return url.toString();
    }
  };
}

function signingSecret(env: Record<string, string | undefined> = process.env): string {
  const secret = env.AFROLINK_SESSION_SECRET ?? env.WEBHOOK_SIGNING_SECRET;
  if (secret) return secret;
  if (isDeployedEnv(env)) throw new Error('[SECURITY] AFROLINK_SESSION_SECRET must be set.');
  return 'afrolink-local-development-only-secret';
}

function signLocalLink(documentId: string, expiresAt: number): string {
  return createHmac('sha256', signingSecret()).update(`kyb:${documentId}:${expiresAt}`).digest('hex');
}

/** Checks a link produced by the local storage (admin download route). */
export function verifyLocalDocumentLink(documentId: string, expires: string | null, signature: string | null): boolean {
  const expiresAt = Number(expires);
  if (!signature || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = Buffer.from(signLocalLink(documentId, expiresAt), 'hex');
  const given = Buffer.from(signature, 'hex');
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/**
 * Local development: files on disk outside the repository, served by the admin app
 * through an HMAC-signed, expiring link.
 */
export function createLocalPrivateStorage(options: { rootDir: string; adminBaseUrl: string }): PrivateDocumentStorage {
  const resolve = (objectPath: string) => {
    const full = path.resolve(options.rootDir, objectPath);
    if (!full.startsWith(path.resolve(options.rootDir) + path.sep)) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid storage path.');
    }
    return full;
  };
  return {
    kind: 'local',
    async put(objectPath, bytes) {
      const full = resolve(objectPath);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, bytes, { flag: 'wx' });
    },
    async remove(objectPath) {
      await fs.rm(resolve(objectPath), { force: true });
    },
    async createSignedUrl(_objectPath, ttlSeconds, { documentId }) {
      const expiresAt = Date.now() + ttlSeconds * 1000;
      const url = new URL(`/api/admin/verifications/documents/${documentId}/download`, options.adminBaseUrl);
      url.searchParams.set('expires', String(expiresAt));
      url.searchParams.set('sig', signLocalLink(documentId, expiresAt));
      return url.toString();
    }
  };
}

export async function readLocalPrivateDocument(objectPath: string, env: Record<string, string | undefined> = process.env): Promise<Uint8Array> {
  const root = localStorageRoot(env);
  const full = path.resolve(root, objectPath);
  if (!full.startsWith(path.resolve(root) + path.sep)) {
    throw new DomainError('VALIDATION_ERROR', 400, 'Invalid storage path.');
  }
  try {
    return new Uint8Array(await fs.readFile(full));
  } catch {
    throw new DomainError('NOT_FOUND', 404, 'Document file not found.');
  }
}

function localStorageRoot(env: Record<string, string | undefined>): string {
  return env.AFROLINK_LOCAL_STORAGE_DIR ?? path.join(os.tmpdir(), 'afrolink-private-documents');
}

/**
 * AFROLINK_STORAGE_MODE=supabase (required in staging/production) or local.
 */
export function createPrivateDocumentStorageFromEnv(env: Record<string, string | undefined> = process.env): PrivateDocumentStorage {
  const mode = env.AFROLINK_STORAGE_MODE ?? (isDeployedEnv(env) ? 'supabase' : 'local');
  if (mode === 'supabase') {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for private storage.');
    }
    return createSupabasePrivateStorage({ url: env.SUPABASE_URL, serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY });
  }
  if (isDeployedEnv(env)) throw new Error('[SECURITY] Local document storage is not allowed in staging/production.');
  return createLocalPrivateStorage({
    rootDir: localStorageRoot(env),
    adminBaseUrl: env.NEXT_PUBLIC_ADMIN_URL ?? env.ADMIN_BASE_URL ?? 'http://localhost:3001'
  });
}
