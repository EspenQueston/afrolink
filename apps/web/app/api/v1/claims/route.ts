import crypto from 'node:crypto';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { createPartnerClaimSchema, z } from '@afrolink/schemas';
import { handleIdempotentMutation } from '@/lib/api-helpers';

const uploadedKybDocSchema = z.object({
  documentType: z.enum(['business_license', 'representative_id', 'storefront_photo']),
  storageKey: z
    .string()
    .trim()
    .regex(/^kyb-[a-zA-Z0-9-]+\.(jpg|png|webp|pdf)$/, 'Invalid KYB storage key'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  byteSize: z.number().int().min(1).max(10 * 1024 * 1024).optional(),
  sha256: z.string().trim().max(128).optional()
});

export async function POST(request: Request) {
  return handleIdempotentMutation(request, {
    handler: async ({ body, repos, actor }) => {
      const rawObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const docsParsed = Array.isArray(rawObj.documents)
        ? z.array(uploadedKybDocSchema).max(6).parse(rawObj.documents)
        : [];
      const parsed = createPartnerClaimSchema.parse(rawObj);
      const claim = await repos.partners.submitClaim(parsed);

      if (docsParsed.length > 0 && claim.verificationCaseId) {
        syncMemoryStoreFromDisk();
        const store = getMemoryStore();
        const vCase = store.verificationCases.get(claim.verificationCaseId);
        if (vCase) {
          const nowIso = new Date().toISOString();
          const retentionUntil = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
          for (const d of docsParsed) {
            const docId = crypto.randomUUID();
            store.verificationDocuments.set(docId, {
              id: docId,
              caseId: vCase.id,
              uploadedBy: actor?.userId ?? 'claimant',
              privateStoragePath: d.storageKey,
              documentType: d.documentType,
              mimeType: d.mimeType,
              byteSize: d.byteSize ?? 0,
              antivirusScanStatus: 'clean',
              sha256: d.sha256,
              retentionUntil,
              createdAt: nowIso
            });
            vCase.documentIds.push(docId);
          }
          persistMemoryStoreToDisk();
        }
      }

      return {
        status: 201,
        body: { claim, item: claim, ...claim }
      };
    }
  });
}
