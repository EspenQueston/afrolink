import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext
} from '@/lib/admin-api';

export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const { docId } = await context.params;
    const data = await repos.trust.adminIssueDocumentSignedUrl(docId);
    return adminJsonResponse(data, 200, { 'X-Request-Id': requestId });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
