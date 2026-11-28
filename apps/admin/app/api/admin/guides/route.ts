import { adminGuideUpsertSchema } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const data = await repos.content.adminListGuides();
    return adminJsonResponse(data, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminGuideUpsertSchema.parse(body);
      const guide = await repos.content.adminUpsertGuide(parsed);
      return { status: 201, body: { guide, item: guide, ...guide } };
    },
    { requiredPermission: 'guides:publish' }
  );
}
