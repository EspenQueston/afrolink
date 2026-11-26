import type {
  CatalogSearchQuery,
  CreateQualifiedRequestInput,
  CreateReportSchemaInput,
  ListingPublicSummary,
  SubmitRequestSharingConsentInput
} from './types';
import { normalizeIdempotencyKey } from '@afrolink/utils';

export const afrolinkQueryKeys = {
  all: ['afrolink'] as const,
  listings: (params: Partial<CatalogSearchQuery>) =>
    ['afrolink', 'listings', params] as const,
  listingDetail: (slug: string, locale: string) =>
    ['afrolink', 'listing', slug, locale] as const,
  categories: (locale: string) => ['afrolink', 'categories', locale] as const,
  partnerMetrics: (orgId: string) => ['afrolink', 'partner-metrics', orgId] as const
};

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export function createAfrolinkApiClient(options: ApiClientOptions) {
  const fetchFn = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/$/, '');

  async function request<TResponse>(params: {
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    path: string;
    body?: unknown;
    idempotencyKey?: string;
  }): Promise<TResponse> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Request-Id': globalThis.crypto.randomUUID()
    };

    if (options.getAccessToken) {
      const token = await options.getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    if (params.method !== 'GET') {
      const validatedKey = normalizeIdempotencyKey(params.idempotencyKey);
      headers['Idempotency-Key'] = validatedKey;
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetchFn(`${baseUrl}${params.path}`, {
      method: params.method,
      headers,
      body: params.body !== undefined ? JSON.stringify(params.body) : undefined
    });

    if (!res.ok) {
      const errorPayload = await res.text();
      throw new Error(`AfroLink API error (${res.status}): ${errorPayload}`);
    }

    return (await res.json()) as TResponse;
  }

  return {
    searchListings(query: Partial<CatalogSearchQuery>, locale = 'fr') {
      const search = new URLSearchParams({ locale });
      if (query.q) search.set('q', query.q);
      if (query.city) search.set('city', query.city);
      if (query.category) search.set('category', query.category);
      if (query.district) search.set('district', query.district);
      return request<{ items: ListingPublicSummary[]; nextCursor: string | null }>({
        method: 'GET',
        path: `/catalog/listings?${search.toString()}`
      });
    },

    getListingBySlug(slug: string, locale = 'fr') {
      return request<{ item: ListingPublicSummary }>({
        method: 'GET',
        path: `/catalog/listings/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`
      });
    },

    createQualifiedRequest(input: CreateQualifiedRequestInput, idempotencyKey: string) {
      return request<{ id: string; referenceCode: string; status: string }>({
        method: 'POST',
        path: '/requests',
        body: input,
        idempotencyKey
      });
    },

    recordRequestConsent(input: SubmitRequestSharingConsentInput, idempotencyKey: string) {
      return request<{ requestId: string; status: string }>({
        method: 'POST',
        path: `/requests/${encodeURIComponent(input.requestId)}/consent`,
        body: input,
        idempotencyKey
      });
    },

    submitReport(input: CreateReportSchemaInput, idempotencyKey: string) {
      return request<{ reportId: string; status: string }>({
        method: 'POST',
        path: '/reports',
        body: input,
        idempotencyKey
      });
    }
  };
}

export * from './types';
