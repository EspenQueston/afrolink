import { NextResponse } from 'next/server';
import { updateProfileSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const profile = await repos.account.getProfile();
    return NextResponse.json(
      { profile, ...profile },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function PATCH(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos }) => {
      const parsed = updateProfileSchema.parse(body);
      const profile = await repos.account.updateProfile(parsed);
      return { status: 200, body: { profile, ...profile } };
    }
  });
}
