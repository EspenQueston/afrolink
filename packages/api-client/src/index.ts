import type {
  AddTripItemInput,
  CatalogSearchQuery,
  CreateQualifiedRequestInput,
  CreateReportSchemaInput,
  CreateSourcingTripInput,
  ListingPublicSummary,
  PartnerAssignmentStatusUpdateInput,
  RequestFeedbackInput,
  SubmitRequestSharingConsentInput,
  TransitionRequestInput,
  UpdateProfileInput,
  UpdateTripInput,
  UpsertFavoriteInput,
  VerifyContactRequestInput
} from './types';
import { normalizeIdempotencyKey } from '@afrolink/utils';

export const afrolinkQueryKeys = {
  all: ['afrolink'] as const,
  listings: (params: Partial<CatalogSearchQuery>) =>
    ['afrolink', 'listings', params] as const,
  autocomplete: (q: string, locale: string) =>
    ['afrolink', 'autocomplete', q, locale] as const,
  listingDetail: (slug: string, locale: string) =>
    ['afrolink', 'listing', slug, locale] as const,
  categories: (locale: string) => ['afrolink', 'categories', locale] as const,
  guides: (locale: string) => ['afrolink', 'guides', locale] as const,
  favorites: (collectionName?: string) =>
    ['afrolink', 'favorites', collectionName ?? 'all'] as const,
  trips: () => ['afrolink', 'trips'] as const,
  requests: () => ['afrolink', 'requests'] as const,
  notifications: () => ['afrolink', 'notifications'] as const,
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
      if (query.languages?.length) search.set('languages', query.languages.join(','));
      if (query.trustLevels?.length) search.set('trustLevels', query.trustLevels.join(','));
      if (query.openNow !== undefined) search.set('openNow', String(query.openNow));
      if (query.maxPriceBand !== undefined) search.set('maxPriceBand', String(query.maxPriceBand));
      if (query.lat !== undefined) search.set('lat', String(query.lat));
      if (query.lng !== undefined) search.set('lng', String(query.lng));
      if (query.radiusMeters !== undefined) search.set('radiusMeters', String(query.radiusMeters));
      if (query.sortBy) search.set('sortBy', query.sortBy);
      if (query.cursor) search.set('cursor', query.cursor);
      if (query.limit !== undefined) search.set('limit', String(query.limit));
      return request<{ items: ListingPublicSummary[]; nextCursor: string | null }>({
        method: 'GET',
        path: `/catalog/listings?${search.toString()}`
      });
    },

    autocomplete(q: string, locale = 'fr') {
      return request<{ suggestions: Array<{ label: string; query: string; kind: string }> }>({
        method: 'GET',
        path: `/catalog/autocomplete?q=${encodeURIComponent(q)}&locale=${encodeURIComponent(locale)}`
      });
    },

    getListingBySlug(slug: string, locale = 'fr') {
      return request<{ item: ListingPublicSummary }>({
        method: 'GET',
        path: `/catalog/listings/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`
      });
    },

    getProfile() {
      return request<{ profile: Record<string, unknown> }>({ method: 'GET', path: '/me' });
    },

    updateProfile(input: UpdateProfileInput, idempotencyKey: string) {
      return request<{ profile: Record<string, unknown> }>({
        method: 'PATCH',
        path: '/me',
        body: input,
        idempotencyKey
      });
    },

    deleteAccount(idempotencyKey: string) {
      return request<{ deleted: boolean }>({
        method: 'POST',
        path: '/me/delete',
        body: { confirm: true },
        idempotencyKey
      });
    },

    listFavorites(collectionName?: string) {
      const qs = collectionName ? `?collectionName=${encodeURIComponent(collectionName)}` : '';
      return request<{ items: Array<{ listingId: string; collectionName: string }> }>({
        method: 'GET',
        path: `/favorites${qs}`
      });
    },

    upsertFavorite(input: UpsertFavoriteInput, idempotencyKey: string) {
      return request<{ favorite: Record<string, unknown> }>({
        method: 'POST',
        path: '/favorites',
        body: input,
        idempotencyKey
      });
    },

    removeFavorite(listingId: string, idempotencyKey: string) {
      return request<{ removed: boolean }>({
        method: 'DELETE',
        path: `/favorites?listingId=${encodeURIComponent(listingId)}`,
        body: { listingId },
        idempotencyKey
      });
    },

    createTrip(input: CreateSourcingTripInput, idempotencyKey: string) {
      return request<{ trip: Record<string, unknown> }>({
        method: 'POST',
        path: '/trips',
        body: input,
        idempotencyKey
      });
    },

    updateTrip(tripId: string, input: UpdateTripInput, idempotencyKey: string) {
      return request<{ trip: Record<string, unknown> }>({
        method: 'PATCH',
        path: `/trips/${encodeURIComponent(tripId)}`,
        body: input,
        idempotencyKey
      });
    },

    addTripItem(tripId: string, input: AddTripItemInput, idempotencyKey: string) {
      return request<{ trip: Record<string, unknown> }>({
        method: 'POST',
        path: `/trips/${encodeURIComponent(tripId)}/items`,
        body: input,
        idempotencyKey
      });
    },

    reorderTripItems(tripId: string, itemIds: string[], idempotencyKey: string) {
      return request<{ trip: Record<string, unknown> }>({
        method: 'PATCH',
        path: `/trips/${encodeURIComponent(tripId)}/reorder`,
        body: { itemIds },
        idempotencyKey
      });
    },

    getOfflineTripBundle(tripId: string) {
      return request<Record<string, unknown>>({
        method: 'GET',
        path: `/trips/${encodeURIComponent(tripId)}/offline`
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

    verifyRequestContact(
      requestId: string,
      input: VerifyContactRequestInput,
      idempotencyKey: string
    ) {
      return request<Record<string, unknown>>({
        method: 'POST',
        path: `/requests/${encodeURIComponent(requestId)}/verify-contact`,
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

    transitionRequest(
      requestId: string,
      input: TransitionRequestInput,
      idempotencyKey: string
    ) {
      return request<Record<string, unknown>>({
        method: 'POST',
        path: `/requests/${encodeURIComponent(requestId)}/transition`,
        body: input,
        idempotencyKey
      });
    },

    submitRequestFeedback(
      requestId: string,
      input: RequestFeedbackInput,
      idempotencyKey: string
    ) {
      return request<Record<string, unknown>>({
        method: 'POST',
        path: `/requests/${encodeURIComponent(requestId)}/feedback`,
        body: input,
        idempotencyKey
      });
    },

    updatePartnerAssignmentStatus(
      assignmentId: string,
      input: PartnerAssignmentStatusUpdateInput,
      idempotencyKey: string
    ) {
      return request<Record<string, unknown>>({
        method: 'POST',
        path: `/partner/assignments/${encodeURIComponent(assignmentId)}/status`,
        body: input,
        idempotencyKey
      });
    },

    listGuides(locale = 'fr') {
      return request<{ items: Array<Record<string, unknown>> }>({
        method: 'GET',
        path: `/guides?locale=${encodeURIComponent(locale)}`
      });
    },

    listNotifications() {
      return request<{ items: Array<Record<string, unknown>>; unreadCount: number }>({
        method: 'GET',
        path: '/notifications'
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
