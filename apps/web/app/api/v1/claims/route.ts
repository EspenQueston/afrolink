import crypto from 'node:crypto';
import {
  getMemoryStore,
  isEmailReservedForStaff,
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
  return handleIdempotentMutation<Record<string, unknown>>(request, {
    handler: async ({ body, repos, actor }) => {
      if (actor && (actor.staffRoles.length > 0 || (actor.email ? isEmailReservedForStaff(actor.email) : false))) {
        return {
          status: 403,
          body: {
            error: 'STAFF_EMAIL_RESERVED',
            message:
              'Un compte membre de l’équipe Admin AfroLink ne peut pas revendiquer une fiche partenaire.'
          }
        };
      }
      const rawObj = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};

      // Server-side validation of core claim fields
      const claimCheck = createPartnerClaimSchema.safeParse(rawObj);
      if (!claimCheck.success) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of claimCheck.error.issues) {
          const key = String(issue.path[0] ?? 'form');
          if (!fieldErrors[key]) fieldErrors[key] = issue.message;
        }
        return {
          status: 400,
          body: {
            error: 'VALIDATION_ERROR',
            message:
              'Veuillez remplir tous les champs obligatoires (*) : raison sociale, nom commercial, fonction, n° licence (min 6 car.) et téléphone E.164 (+...).',
            fieldErrors
          }
        };
      }

      // Server-side validation of mandatory KYB documents (Business License + Representative ID)
      const docsCheck = z.array(uploadedKybDocSchema).max(6).safeParse(rawObj.documents ?? []);
      const docsParsed = docsCheck.success ? docsCheck.data : [];
      const docTypes = new Set(docsParsed.map((d) => d.documentType));
      const missingDocs: string[] = [];
      const docFieldErrors: Record<string, string> = {};
      if (!docTypes.has('business_license')) {
        missingDocs.push('Licence commerciale');
        docFieldErrors.business_license = 'Licence commerciale obligatoire.';
      }
      if (!docTypes.has('representative_id')) {
        missingDocs.push('Pièce d’identité du représentant');
        docFieldErrors.representative_id = 'Pièce d’identité obligatoire.';
      }
      if (missingDocs.length > 0) {
        return {
          status: 400,
          body: {
            error: 'MISSING_REQUIRED_DOCUMENTS',
            message: `Justificatif(s) obligatoire(s) manquant(s) : ${missingDocs.join(' et ')}.`,
            fieldErrors: docFieldErrors
          }
        };
      }

      const claim = await repos.partners.submitClaim(claimCheck.data);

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
