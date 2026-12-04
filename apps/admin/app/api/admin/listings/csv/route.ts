import { NextResponse } from 'next/server';
import { z } from '@afrolink/schemas';
import {
  ADMIN_RESPONSE_HEADERS,
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  handleAdminIdempotentMutation
} from '@/lib/admin-api';
import { exportListingsToCsv, previewListingsCsv } from '@/lib/csv-listings';

const csvImportSchema = z.object({
  csv: z.string().min(5).max(500_000),
  mode: z.enum(['preview', 'commit']).default('preview')
});

export async function GET(request: Request) {
  const { repos, requestId } = await getAdminRequestContext(request);
  try {
    const result = await repos.catalog.adminListListings({ limit: 500 });
    const csv = exportListingsToCsv(result.items);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...ADMIN_RESPONSE_HEADERS,
        'X-Request-Id': requestId,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="afrolink-catalog-${stamp}.csv"`
      }
    });
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}

export async function POST(request: Request) {
  return handleAdminIdempotentMutation<Record<string, unknown>>(
    request,
    async ({ body, repos }) => {
      const parsed = csvImportSchema.parse(body);
      const preview = previewListingsCsv(parsed.csv);

      if (parsed.mode === 'preview') {
        return {
          status: 200,
          body: {
            mode: 'preview',
            ...preview,
            rows: preview.rows.map(({ payload: _omit, ...rest }) => rest)
          }
        };
      }

      const imported: Array<{ rowNumber: number; slug: string; id: string }> = [];
      const failed: Array<{ rowNumber: number; slug: string; error: string }> = [];

      for (const row of preview.rows) {
        if (!row.valid || !row.payload) {
          failed.push({ rowNumber: row.rowNumber, slug: row.slug, error: row.errors.join(' ; ') });
          continue;
        }
        try {
          const created = await repos.catalog.adminCreateListing(row.payload);
          imported.push({ rowNumber: row.rowNumber, slug: created.slug, id: created.id });
        } catch (err) {
          failed.push({
            rowNumber: row.rowNumber,
            slug: row.slug,
            error: err instanceof Error ? err.message : 'Creation failed'
          });
        }
      }

      return {
        status: 201,
        body: {
          mode: 'commit',
          totalRows: preview.totalRows,
          importedCount: imported.length,
          failedCount: failed.length,
          imported,
          failed
        }
      };
    },
    { requiredPermission: 'catalog:write' }
  );
}
