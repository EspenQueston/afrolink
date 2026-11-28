import { buildClearSessionCookieHeader } from '@afrolink/auth';
import { deleteAccountSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      deleteAccountSchema.parse(body);
      const result = await repos.account.deleteAccountAndAnonymize();
      return {
        status: 200,
        body: result,
        headers: {
          'Set-Cookie': buildClearSessionCookieHeader()
        }
      };
    }
  });
}
