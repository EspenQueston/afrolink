import crypto from 'node:crypto';

/** Hard server-enforced recall window: 5 minutes (300,000 ms). */
export const CHAT_RECALL_WINDOW_MS = 5 * 60 * 1000;

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function getMasterKeyBytes(): Buffer {
  const configured =
    process.env.AFROLINK_CHAT_MASTER_KEY?.trim() ||
    process.env.AFROLINK_SESSION_SECRET?.trim() ||
    process.env.WEBHOOK_SIGNING_SECRET?.trim();

  if (configured) {
    return crypto.createHash('sha256').update(configured).digest();
  }

  const env = process.env.AFROLINK_ENV ?? process.env.NEXT_PUBLIC_AFROLINK_ENV ?? 'local';
  if (env === 'staging' || env === 'production') {
    throw new Error('[SECURITY] AFROLINK_CHAT_MASTER_KEY must be configured in staging/production.');
  }
  return crypto.createHash('sha256').update('afrolink-local-chat-master-key-2026').digest();
}

/** Generates a fresh 256-bit conversation DEK and wraps it with the master key (AES-256-GCM). */
export function generateWrappedConversationDek(): string {
  const dek = crypto.randomBytes(32);
  const master = getMasterKeyBytes();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', master, iv);
  const encrypted = Buffer.concat([cipher.update(dek), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unwrapConversationDek(wrappedDek: string): Buffer {
  const parts = wrappedDek.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed conversation DEK.');
  }
  const [ivB64, tagB64, encB64] = parts;
  const master = getMasterKeyBytes();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    master,
    Buffer.from(ivB64!, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagB64!, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(encB64!, 'base64url')),
    decipher.final()
  ]);
}

/** Encrypts a chat message plaintext using the conversation's AES-256-GCM DEK and a unique 96-bit IV. */
export function encryptChatMessage(plaintext: string, wrappedDek: string): EncryptedPayload {
  const dek = unwrapConversationDek(wrappedDek);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64url'),
    iv: iv.toString('base64url'),
    authTag: authTag.toString('base64url')
  };
}

/** Decrypts and authenticates a stored AES-256-GCM chat message. */
export function decryptChatMessage(payload: EncryptedPayload, wrappedDek: string): string {
  const dek = unwrapConversationDek(wrappedDek);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    dek,
    Buffer.from(payload.iv, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64url'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64url')),
    decipher.final()
  ]);
  return plain.toString('utf8');
}

/** Extracts an internal AfroLink listing or guide slug from message text (zero external SSRF). */
export function extractAfroLinkPreviewTarget(
  text: string
): { kind: 'place' | 'guide'; slug: string } | null {
  const placeMatch = /(?:https?:\/\/[^\s/]+)?\/(?:fr|en)\/places\/([a-z0-9][a-z0-9-]{1,120})/i.exec(text);
  if (placeMatch?.[1]) {
    return { kind: 'place', slug: placeMatch[1].toLowerCase() };
  }
  const guideMatch = /(?:https?:\/\/[^\s/]+)?\/(?:fr|en)\/guides\/([a-z0-9][a-z0-9-]{1,120})/i.exec(text);
  if (guideMatch?.[1]) {
    return { kind: 'guide', slug: guideMatch[1].toLowerCase() };
  }
  return null;
}

/** Checks whether a message is still eligible for sender recall (<= 5 minutes). */
export function canRecallMessage(createdAtIso: string, nowMs = Date.now()): boolean {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs <= CHAT_RECALL_WINDOW_MS;
}
