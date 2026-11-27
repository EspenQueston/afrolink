import { buildClearSessionCookieHeader } from '@afrolink/auth';
import { deleteAccountSchema } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      deleteAccountSchema.parse(body);
      const result = repos.account.deleteAccountAndAnonymize();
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
