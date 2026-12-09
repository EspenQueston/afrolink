import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const typeParam = url.searchParams.get('bookingType');
    const bookingType =
      typeParam === 'hotel' ||
      typeParam === 'restaurant' ||
      typeParam === 'freight' ||
      typeParam === 'sourcing' ||
      typeParam === 'interpreter' ||
      typeParam === 'office'
        ? typeParam
        : undefined;
    const status = url.searchParams.get('status') ?? undefined;
    const items = await repos.bookings.adminListBookings({ bookingType, status });
    return adminJsonResponse({ items, total: items.length }, 200, {
      'X-Request-Id': requestId
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
