import { adminListingPatchSchema } from '@afrolink/schemas';
import { handleAdminIdempotentMutation } from '@/lib/admin-api';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ body, repos }) => {
      const parsed = adminListingPatchSchema.parse(body);
      const listing = await repos.catalog.adminPatchListing(id, parsed);
      return { status: 200, body: { listing, item: listing, ...listing } };
    },
    { requiredPermission: 'catalog:write' }
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleAdminIdempotentMutation(
    request,
    async ({ repos }) => {
      const listing = await repos.catalog.adminUpdateListingStatus(id, {
        action: 'archive',
        reason: 'Archived via Admin Places CRUD'
      });
      return { status: 200, body: { listing, archived: true } };
    },
    { requiredPermission: 'catalog:publish' }
  );
}
