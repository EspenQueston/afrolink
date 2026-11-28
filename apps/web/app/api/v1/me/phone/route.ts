import { resolveAuthMode, updateProfilePhone } from '@afrolink/auth';
import { DomainError } from '@afrolink/database';
import { updatePhoneSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

/** PATCH /api/v1/me/phone { phone: { country, number } } — China or African numbers only. */
export async function PATCH(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ actor, body, repos }) => {
      if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
      const { phone } = updatePhoneSchema.parse(body);
      if (resolveAuthMode() === 'supabase') {
        await updateProfilePhone(actor.userId, phone);
      }
      try {
        await repos.account.updatePhone(phone);
      } catch (err) {
        // Postgres data mode reads profiles straight from the table (already updated above).
        if (resolveAuthMode() !== 'supabase') throw err;
      }
      return { status: 200, body: { phoneE164: phone } };
    }
  });
}
