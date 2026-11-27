import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { signInAsUser, signInAsVisitor } from '../helpers/auth';
import {
  expectApiError,
  expectJsonStatus,
  expectTrackingRef,
  expectValidIdempotencyKey
} from '../helpers/assertions';
import { extractHtmlLang } from '../helpers/html';
import {
  buildQualifiedRequestPayload,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CreatedRequestResponse {
  id: string;
  referenceCode: string;
  status: string;
  requestType?: string;
  idempotencyKey?: string;
}

function extractRequestList(body: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(body)) {
    return body as Array<Record<string, unknown>>;
  }
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return record.items as Array<Record<string, unknown>>;
    }
    if (Array.isArray(record.requests)) {
      return record.requests as Array<Record<string, unknown>>;
    }
  }
  throw new Error(`Expected array or { items | requests } list, got: ${JSON.stringify(body)}`);
}

describe('F17a: Qualified Requests Across 6 Discriminated Verticals', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('creates a draft sourcing request with AFL-YYYY-XXXXXX tracking reference', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-sourcing-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const payload = buildQualifiedRequestPayload('sourcing');
      const res = await client.webRequest('POST', '/api/v1/requests', {
        body: payload
      });
      const body = expectJsonStatus<CreatedRequestResponse>(res, 201);

      expect(body.id).toMatch(UUID_REGEX);
      expectTrackingRef(body.referenceCode);
      expect(body.status).toBe('draft');
      if (body.requestType !== undefined) {
        expect(body.requestType).toBe('sourcing');
      }
      if (body.idempotencyKey !== undefined) {
        expectValidIdempotencyKey(body.idempotencyKey);
      }
    });

    it('creates a draft freight request with AFL-YYYY-XXXXXX tracking reference', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-freight-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const payload = buildQualifiedRequestPayload('freight');
      const res = await client.webRequest('POST', '/api/v1/requests', {
        body: payload
      });
      const body = expectJsonStatus<CreatedRequestResponse>(res, 201);

      expect(body.id).toMatch(UUID_REGEX);
      expectTrackingRef(body.referenceCode);
      expect(body.status).toBe('draft');
      if (body.requestType !== undefined) {
        expect(body.requestType).toBe('freight');
      }
    });

    it('creates draft interpretation and office requests with distinct tracking references', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-interp-office-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const interpRes = await client.webRequest('POST', '/api/v1/requests', {
        body: buildQualifiedRequestPayload('interpretation')
      });
      const interpBody = expectJsonStatus<CreatedRequestResponse>(interpRes, 201);
      expect(interpBody.id).toMatch(UUID_REGEX);
      expectTrackingRef(interpBody.referenceCode);
      expect(interpBody.status).toBe('draft');

      const officeRes = await client.webRequest('POST', '/api/v1/requests', {
        body: buildQualifiedRequestPayload('office')
      });
      const officeBody = expectJsonStatus<CreatedRequestResponse>(officeRes, 201);
      expect(officeBody.id).toMatch(UUID_REGEX);
      expectTrackingRef(officeBody.referenceCode);
      expect(officeBody.status).toBe('draft');

      expect(officeBody.id).not.toBe(interpBody.id);
      expect(officeBody.referenceCode).not.toBe(interpBody.referenceCode);
    });

    it('creates draft accommodation and business_support requests with distinct tracking references', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-accomm-biz-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const accommRes = await client.webRequest('POST', '/api/v1/requests', {
        body: buildQualifiedRequestPayload('accommodation')
      });
      const accommBody = expectJsonStatus<CreatedRequestResponse>(accommRes, 201);
      expect(accommBody.id).toMatch(UUID_REGEX);
      expectTrackingRef(accommBody.referenceCode);
      expect(accommBody.status).toBe('draft');

      const bizRes = await client.webRequest('POST', '/api/v1/requests', {
        body: buildQualifiedRequestPayload('business_support')
      });
      const bizBody = expectJsonStatus<CreatedRequestResponse>(bizRes, 201);
      expect(bizBody.id).toMatch(UUID_REGEX);
      expectTrackingRef(bizBody.referenceCode);
      expect(bizBody.status).toBe('draft');

      expect(bizBody.id).not.toBe(accommBody.id);
      expect(bizBody.referenceCode).not.toBe(accommBody.referenceCode);
    });

    it('replays identical Idempotency-Key and body without creating duplicate requests', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-idem-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const key = uniqueIdempotencyKey('f17a-replay');
      const payload = buildQualifiedRequestPayload('freight');

      const firstRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: key,
        body: payload
      });
      const firstBody = expectJsonStatus<CreatedRequestResponse>(firstRes, 201);
      expectTrackingRef(firstBody.referenceCode);

      const replayRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: key,
        body: payload
      });
      expect([200, 201]).toContain(replayRes.status);
      const replayBody = expectJsonStatus<CreatedRequestResponse>(
        replayRes,
        replayRes.status
      );

      expect(replayBody.id).toBe(firstBody.id);
      expect(replayBody.referenceCode).toBe(firstBody.referenceCode);
      expect(replayBody.status).toBe('draft');

      const listRes = await client.webRequest('GET', '/api/v1/requests');
      const list = extractRequestList(expectJsonStatus<unknown>(listRes, 200));
      const matching = list.filter((item) => item.id === firstBody.id);
      expect(matching).toHaveLength(1);
    });

    it('lists requester own requests via GET /api/v1/requests and renders SSR /fr/request and /en/request', async () => {
      const buyerA = createE2EClient();
      await signInAsUser(buyerA, {
        userId: crypto.randomUUID(),
        email: `buyer-a-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const buyerB = createE2EClient();
      await signInAsUser(buyerB, {
        userId: crypto.randomUUID(),
        email: `buyer-b-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const reqA1 = expectJsonStatus<CreatedRequestResponse>(
        await buyerA.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('sourcing')
        }),
        201
      );
      const reqA2 = expectJsonStatus<CreatedRequestResponse>(
        await buyerA.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('freight')
        }),
        201
      );
      const reqB1 = expectJsonStatus<CreatedRequestResponse>(
        await buyerB.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('office')
        }),
        201
      );

      const listResA = await buyerA.webRequest('GET', '/api/v1/requests');
      const itemsA = extractRequestList(expectJsonStatus<unknown>(listResA, 200));
      const idsA = itemsA.map((item) => item.id);
      const refsA = itemsA.map((item) => item.referenceCode);

      expect(idsA).toContain(reqA1.id);
      expect(idsA).toContain(reqA2.id);
      expect(refsA).toContain(reqA1.referenceCode);
      expect(refsA).toContain(reqA2.referenceCode);
      expect(idsA).not.toContain(reqB1.id);

      const visitor = signInAsVisitor(createE2EClient()).client;
      const frPage = await visitor.webPage('/fr/request');
      expect(frPage.status).toBe(200);
      expect(extractHtmlLang(frPage.html)).toBe('fr');
      expect(frPage.html.length).toBeGreaterThan(200);

      const enPage = await visitor.webPage('/en/request');
      expect(enPage.status).toBe(200);
      expect(extractHtmlLang(enPage.html)).toBe('en');
      expect(enPage.html.length).toBeGreaterThan(200);
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('rejects POST /api/v1/requests with 400 when Idempotency-Key header is missing', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-missing-idem-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const res = await client.webRequest('POST', '/api/v1/requests', {
        omitIdempotencyKey: true,
        body: buildQualifiedRequestPayload('freight')
      });

      expectApiError(res, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('rejects POST /api/v1/requests with 400 when Idempotency-Key is malformed or too short', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-bad-idem-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const shortRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: 'short-key',
        body: buildQualifiedRequestPayload('freight')
      });
      expectApiError(shortRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const illegalCharRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: 'bad key with spaces!!',
        body: buildQualifiedRequestPayload('freight')
      });
      expectApiError(illegalCharRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const tooLongRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: 'k'.repeat(129),
        body: buildQualifiedRequestPayload('freight')
      });
      expectApiError(tooLongRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('returns 409 IDEMPOTENCY_CONFLICT when reusing Idempotency-Key with a different body', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-conflict-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const key = uniqueIdempotencyKey('f17a-conflict');
      const firstRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: key,
        body: buildQualifiedRequestPayload('freight')
      });
      expect(firstRes.status).toBe(201);

      const conflictRes = await client.webRequest('POST', '/api/v1/requests', {
        idempotencyKey: key,
        body: buildQualifiedRequestPayload('sourcing')
      });
      expectApiError(conflictRes, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);
    });

    it('rejects unknown requestType discriminators including non-schema prose names', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-bad-type-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const invalidTypes = ['business_housing', 'company_accompaniment', 'unknown'] as const;
      for (const badType of invalidTypes) {
        const res = await client.webRequest('POST', '/api/v1/requests', {
          body: {
            ...buildQualifiedRequestPayload('accommodation'),
            requestType: badType
          }
        });
        expect([400, 422]).toContain(res.status);
        expectApiError(res, res.status, ['VALIDATION_FAILED', 'VALIDATION_ERROR']);
      }
    });

    it('rejects cross-vertical detail mismatches and boundary field violations', async () => {
      const client = createE2EClient();
      await signInAsUser(client, {
        userId: crypto.randomUUID(),
        email: `buyer-bounds-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const invalidPayloads: unknown[] = [
        // Cross-vertical mismatch: sourcing discriminator with freight details
        {
          ...buildQualifiedRequestPayload('freight'),
          requestType: 'sourcing'
        },
        // summaryNeed shorter than 15 characters
        buildQualifiedRequestPayload('sourcing', { summaryNeed: 'Trop court' }),
        // urgencyDays below min (1) and above max (180)
        buildQualifiedRequestPayload('freight', { urgencyDays: 0 }),
        buildQualifiedRequestPayload('freight', { urgencyDays: 181 }),
        // freight weightKg <= 0
        buildQualifiedRequestPayload('freight', { details: { weightKg: 0 } }),
        buildQualifiedRequestPayload('freight', { details: { weightKg: -5 } }),
        // invalid pilot city
        buildQualifiedRequestPayload('office', { city: 'beijing' })
      ];

      for (const payload of invalidPayloads) {
        const res = await client.webRequest('POST', '/api/v1/requests', {
          body: payload
        });
        expect([400, 422]).toContain(res.status);
        expectApiError(res, res.status, ['VALIDATION_FAILED', 'VALIDATION_ERROR']);
      }
    });

    it('enforces cross-user isolation on GET /api/v1/requests/[id] and denies unauthenticated access', async () => {
      const buyerA = createE2EClient();
      await signInAsUser(buyerA, {
        userId: crypto.randomUUID(),
        email: `buyer-iso-a-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const buyerB = createE2EClient();
      await signInAsUser(buyerB, {
        userId: crypto.randomUUID(),
        email: `buyer-iso-b-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const created = expectJsonStatus<CreatedRequestResponse>(
        await buyerA.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('sourcing')
        }),
        201
      );

      const resB = await buyerB.webRequest('GET', `/api/v1/requests/${created.id}`);
      expect([403, 404]).toContain(resB.status);
      expectApiError(resB, resB.status, ['FORBIDDEN', 'NOT_FOUND']);

      const visitor = signInAsVisitor(createE2EClient()).client;
      const resAnon = await visitor.webRequest('GET', `/api/v1/requests/${created.id}`);
      expectApiError(resAnon, 401, ['UNAUTHORIZED']);
    });
  });
});
