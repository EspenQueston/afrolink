import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { assertServerRuntime } from '@afrolink/config';
import { canonicalizeConsentText } from './consent';

assertServerRuntime('@afrolink/utils/crypto');

const ENVELOPE_VERSION = 'v1';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

/**
 * Parses an AES-256-GCM encryption key from either 64 hex characters or 32-byte base64/base64url.
 */
export function parseAes256GcmKey(rawKey: string): Buffer {
  assertServerRuntime('@afrolink/utils/crypto:parseAes256GcmKey');

  if (typeof rawKey !== 'string') {
    throw new Error('AES-256-GCM key must be a string.');
  }
  const trimmed = rawKey.trim();
  if (trimmed.length === 0) {
    throw new Error('AES-256-GCM key must not be empty.');
  }

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  if (!/^[A-Za-z0-9+/_-]+=*$/.test(trimmed)) {
    throw new Error('Invalid AES-256-GCM key format: expected 64 hex chars or 32-byte base64.');
  }

  const base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const keyBuffer = Buffer.from(padded, 'base64');

  if (keyBuffer.byteLength !== 32) {
    throw new Error(
      `Invalid AES-256-GCM key byte length: expected 32 bytes, received ${keyBuffer.byteLength}.`
    );
  }

  return keyBuffer;
}

/**
 * Encrypts sensitive plaintext (e.g. KYB registration numbers or verified contact values)
 * using AES-256-GCM with a fresh 12-byte random IV and optional AAD context binding.
 */
export function encryptAes256Gcm(plaintext: string, rawKey: string, aad?: string): string {
  assertServerRuntime('@afrolink/utils/crypto:encryptAes256Gcm');

  if (typeof plaintext !== 'string') {
    throw new Error('Plaintext to encrypt must be a string.');
  }

  const key = parseAes256GcmKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);

  if (aad !== undefined && aad.length > 0) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENVELOPE_VERSION}.${iv.toString('base64url')}.${authTag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

/**
 * Decrypts a versioned AES-256-GCM envelope (`v1.<iv>.<tag>.<ciphertext>`), verifying tag & optional AAD.
 */
export function decryptAes256Gcm(payload: string, rawKey: string, aad?: string): string {
  assertServerRuntime('@afrolink/utils/crypto:decryptAes256Gcm');

  if (typeof payload !== 'string') {
    throw new Error('Encrypted payload must be a string.');
  }

  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== ENVELOPE_VERSION) {
    throw new Error('Invalid AES-256-GCM payload envelope.');
  }

  const [, ivB64, tagB64, ctB64] = parts;
  if (!ivB64 || !tagB64 || ctB64 === undefined) {
    throw new Error('Malformed AES-256-GCM payload segments.');
  }
  if (
    !/^[A-Za-z0-9_-]+$/.test(ivB64) ||
    !/^[A-Za-z0-9_-]+$/.test(tagB64) ||
    !/^[A-Za-z0-9_-]*$/.test(ctB64) ||
    ivB64.length % 4 === 1 ||
    tagB64.length % 4 === 1 ||
    ctB64.length % 4 === 1
  ) {
    throw new Error('Invalid base64url encoding in AES-256-GCM payload.');
  }

  const key = parseAes256GcmKey(rawKey);
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(ctB64, 'base64url');

  if (iv.byteLength !== IV_BYTES) {
    throw new Error('Invalid AES-256-GCM IV length.');
  }
  if (authTag.byteLength !== AUTH_TAG_BYTES) {
    throw new Error('Invalid AES-256-GCM authentication tag length.');
  }

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  if (aad !== undefined && aad.length > 0) {
    decipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  decipher.setAuthTag(authTag);

  try {
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    throw new Error('Failed to decrypt or authenticate AES-256-GCM payload.');
  }
}

/**
 * Synchronous SHA-256 consent text digest for server-side repositories and scripts.
 */
export function computeConsentTextHashSync(consentText: string, policyVersion?: string): string {
  assertServerRuntime('@afrolink/utils/crypto:computeConsentTextHashSync');
  const canonical = canonicalizeConsentText(consentText, policyVersion);
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}
