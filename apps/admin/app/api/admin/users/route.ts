import { z } from 'zod';
import { appLocaleSchema } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';

const createUserSchema = z.object({
  email: z.string().trim().email().max(180),
  displayName: z.string().trim().min(2).max(120),
  phoneE164: z.string().trim().max(32).nullable().optional(),
  countryCode: z.string().trim().max(4).nullable().optional(),
  preferredLocale: appLocaleSchema.optional().default('fr')
});

export async function GET(request: Request) {
  const { requestId, repos } = await getAdminRequestContext(request);
  try {
    const url = new URL(request.url);
    const statusRaw = url.searchParams.get('status');
    const status =
      statusRaw === 'active' || statusRaw === 'blocked' || statusRaw === 'deleted'
        ? statusRaw
        : undefined;
    const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '100', 10);
    const data = await repos.audit.adminListUsers({
      q: url.searchParams.get('q') ?? undefined,
      status,
      limit: Number.isFinite(limitParam) && limitParam >= 1 ? Math.min(limitParam, 200) : 100
    });
    return adminJsonResponse(data, 200, { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = createUserSchema.parse(body);
      const user = await repos.audit.adminCreateUser(parsed);
      return { status: 201, body: { user, item: user } };
    },
    { requiredPermission: 'admin:manage_roles' }
  );
}
