import { NextResponse } from 'next/server';
import { recordUserConsentSchema } from '@afrolink/schemas';
import { getRequestContext, handleIdempotentMutation, jsonErrorResponse } from '@/lib/api-helpers';

export async function GET(request: Request) {
  const { repos, requestId } = await getRequestContext(request);
  try {
    const items = repos.account.listConsents();
    return NextResponse.json(
      { items, consents: items },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: ({ body, repos }) => {
      const parsed = recordUserConsentSchema.parse(body);
      const entry = repos.account.recordConsent(parsed);
      return { status: 201, body: { consent: entry, ...entry } };
    }
  });
}
