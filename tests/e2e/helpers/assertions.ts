import { expect } from 'vitest';
import type { E2EResponse } from './driver';

const TRACKING_REF_REGEX = /^AFL-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;
const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]+$/;

export function expectJsonStatus<T = unknown>(
  res: E2EResponse,
  expectedStatus: number
): T {
  expect(
    res.status,
    `Expected HTTP ${expectedStatus}, got ${res.status}. Body: ${res.rawBody}`
  ).toBe(expectedStatus);

  try {
    return res.json<T>();
  } catch (err) {
    throw new Error(
      `Expected valid JSON response for status ${expectedStatus}, got parse error: ${(err as Error).message}. Body: ${res.rawBody}`
    );
  }
}

export interface NormalizedApiError {
  code: string | undefined;
  message: string | undefined;
  details: unknown;
  body: unknown;
}

/**
 * Handles both Phase 1 flat errors (`{ error: 'CODE', message? }`)
 * and Phase 2 DomainError objects (`{ error: { code, message, details? } }`).
 */
export function expectApiError(
  res: E2EResponse,
  expectedStatus: number,
  expectedCodes?: string | readonly string[]
): NormalizedApiError {
  expect(
    res.status,
    `Expected error HTTP ${expectedStatus}, got ${res.status}. Body: ${res.rawBody}`
  ).toBe(expectedStatus);

  let body: unknown;
  try {
    body = res.json();
  } catch {
    body = res.rawBody;
  }

  let code: string | undefined;
  let message: string | undefined;
  let details: unknown;

  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    if (typeof obj.error === 'string') {
      code = obj.error;
      message = typeof obj.message === 'string' ? obj.message : undefined;
      details = obj.issues ?? obj.details;
    } else if (obj.error && typeof obj.error === 'object') {
      const errObj = obj.error as Record<string, unknown>;
      code = typeof errObj.code === 'string' ? errObj.code : undefined;
      message = typeof errObj.message === 'string' ? errObj.message : undefined;
      details = errObj.details ?? errObj.issues;
    } else if (typeof obj.code === 'string') {
      code = obj.code;
      message = typeof obj.message === 'string' ? obj.message : undefined;
      details = obj.details;
    }
  }

  if (expectedCodes !== undefined) {
    const acceptable = Array.isArray(expectedCodes)
      ? expectedCodes
      : [expectedCodes];
    expect(
      code,
      `Expected API error code in [${acceptable.join(', ')}], got "${String(code)}". Body: ${res.rawBody}`
    ).toBeDefined();
    expect(acceptable).toContain(code);
  }

  return { code, message, details, body };
}

export function expectTrackingRef(ref: unknown): asserts ref is string {
  expect(typeof ref).toBe('string');
  expect(ref).toMatch(TRACKING_REF_REGEX);
}

export function expectMaskedContact(
  value: unknown,
  rawContact?: string
): asserts value is string {
  expect(typeof value).toBe('string');
  const str = value as string;
  const looksMasked =
    str === '***' ||
    /^[^\s@]{0,2}\*\*\*@[^\s@]+$/.test(str) ||
    /^.{1,4}\*{4}.{1,2}$/.test(str);

  expect(
    looksMasked,
    `Expected masked contact value, got "${str}"`
  ).toBe(true);

  if (rawContact) {
    expect(str).not.toBe(rawContact);
    expect(str).not.toContain(rawContact);
  }
}

export function expectValidIdempotencyKey(key: unknown): asserts key is string {
  expect(typeof key).toBe('string');
  const str = key as string;
  expect(str.length).toBeGreaterThanOrEqual(12);
  expect(str.length).toBeLessThanOrEqual(128);
  expect(str).toMatch(IDEMPOTENCY_KEY_REGEX);
}

export function expectCursorPage<T = unknown>(
  body: unknown
): { items: T[]; nextCursor: string | null } {
  expect(body).toBeTruthy();
  expect(typeof body).toBe('object');
  const record = body as Record<string, unknown>;
  expect(Array.isArray(record.items)).toBe(true);
  expect(
    record.nextCursor === null || typeof record.nextCursor === 'string'
  ).toBe(true);
  return {
    items: record.items as T[],
    nextCursor: record.nextCursor as string | null
  };
}
