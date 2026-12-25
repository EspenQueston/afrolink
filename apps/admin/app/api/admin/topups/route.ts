import {
  DomainError,
  getMemoryStore,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { adminErrorResponse, adminJsonResponse, getAdminRequestContext } from '@/lib/admin-api';

export async function GET(request: Request) {
  const { requestId, actor } = await getAdminRequestContext(request);
  try {
    if (
      !actor ||
      (!actor.staffRoles.includes('admin') && !actor.staffRoles.includes('sales'))
    ) {
      throw new DomainError('FORBIDDEN', 403, 'Billing permission required.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const items = Array.from((store.creditTopUpRequests ?? new Map()).values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return adminJsonResponse({ items }, 200, {
      'X-Request-Id': requestId,
      'Cache-Control': 'no-store'
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
