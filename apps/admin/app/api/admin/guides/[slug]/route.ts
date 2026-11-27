import { adminGuidePatchSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    ({ body, repos }) => {
      const parsed = adminGuidePatchSchema.parse(body);
      const guide = repos.content.adminPatchGuide(slug, parsed);
      return { status: 200, body: { guide, item: guide, ...guide } };
    },
    { requiredPermission: 'guides:publish' }
  );
}
