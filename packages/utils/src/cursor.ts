const FORBIDDEN_CURSOR_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  if (!input || !BASE64URL_PATTERN.test(input)) {
    throw new Error('Invalid cursor encoding.');
  }
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (base64.length % 4)) % 4;
  if (paddingLength === 3) {
    throw new Error('Invalid base64url cursor length.');
  }
  const padded = base64 + '='.repeat(paddingLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item));
  }
  if (isPlainRecord(value)) {
    return sanitizeRecord(value);
  }
  return value;
}

function sanitizeRecord(raw: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_CURSOR_KEYS.has(key)) {
      continue;
    }
    safe[key] = sanitizeJsonValue(raw[key]);
  }
  return safe;
}

/**
 * Encodes a plain JSON object into a URL-safe base64url cursor without Node Buffer dependencies.
 */
export function encodeCursor(payload: Record<string, unknown>, maxLength = 256): string {
  if (!isPlainRecord(payload)) {
    throw new Error('Cursor payload must be a plain object.');
  }
  const sanitized = sanitizeRecord(payload);
  const json = JSON.stringify(sanitized);
  const bytes = new TextEncoder().encode(json);
  const encoded = bytesToBase64Url(bytes);
  if (encoded.length > maxLength) {
    throw new Error(`Encoded cursor exceeds maxLength (${maxLength}).`);
  }
  return encoded;
}

export interface DecodeCursorOptions<T extends Record<string, unknown>> {
  maxLength?: number;
  validate?: (raw: unknown) => T;
}

/**
 * Decodes and validates a base64url JSON cursor, rejecting malformed UTF-8, non-objects,
 * oversized tokens, and prototype-pollution keys.
 */
export function decodeCursor<T extends Record<string, unknown> = Record<string, unknown>>(
  cursor: string,
  options: DecodeCursorOptions<T> = {}
): T {
  const maxLength = options.maxLength ?? 256;
  if (typeof cursor !== 'string' || cursor.length === 0 || cursor.length > maxLength) {
    throw new Error(`Cursor must be a non-empty string up to ${maxLength} characters.`);
  }

  const bytes = base64UrlToBytes(cursor);
  const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const parsed: unknown = JSON.parse(jsonText);

  if (!isPlainRecord(parsed)) {
    throw new Error('Decoded cursor payload must be a plain JSON object.');
  }

  const sanitized = sanitizeRecord(parsed);
  if (options.validate) {
    return options.validate(sanitized);
  }
  return sanitized as T;
}

export function tryDecodeCursor<T extends Record<string, unknown> = Record<string, unknown>>(
  cursor: string | null | undefined,
  options: DecodeCursorOptions<T> = {}
): T | null {
  if (!cursor) {
    return null;
  }
  try {
    return decodeCursor<T>(cursor, options);
  } catch {
    return null;
  }
}
