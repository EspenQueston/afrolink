import { describe, expect, it, vi } from 'vitest';
import { createAfrolinkApiClient } from './index';

describe('@afrolink/api-client', () => {
  it('requires a valid Idempotency-Key header on every write call in api-client', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ reportId: 'rep-1', status: 'open' })
    });

    const client = createAfrolinkApiClient({
      baseUrl: 'http://localhost:3000/api/v1',
      fetchImpl: mockFetch as unknown as typeof fetch
    });

    await expect(
      client.submitReport(
        {
          entityType: 'listing',
          entityId: '33333333-3333-4333-8333-333333333301',
          category: 'wrong_contact_or_hours',
          description: 'Numéro WhatsApp obsolète depuis octobre.'
        },
        'bad'
      )
    ).rejects.toThrow(/Idempotency-Key/);

    await client.submitReport(
      {
        entityType: 'listing',
        entityId: '33333333-3333-4333-8333-333333333301',
        category: 'wrong_contact_or_hours',
        description: 'Numéro WhatsApp obsolète depuis octobre.'
      },
      'idem_report_20261126_001'
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, reqInit] = mockFetch.mock.calls[0]!;
    expect(reqInit.headers['Idempotency-Key']).toBe('idem_report_20261126_001');
    expect(reqInit.headers['X-Request-Id']).toBeDefined();
  });
});
