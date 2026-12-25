'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';

type KybDocType = 'business_license' | 'representative_id' | 'storefront_photo';

interface UploadedDoc {
  documentType: KybDocType;
  storageKey: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  fileName: string;
  byteSize?: number;
  sha256?: string;
}

interface UserKybDossier {
  claimId: string;
  caseId: string | null;
  status: 'open' | 'pending_supplement' | 'approved' | 'rejected' | 'expired';
  legalName: string;
  displayName: string;
  representativeRole: string;
  listing: {
    id: string;
    slug: string;
    name: string;
    cityCode: string;
    categoryKey: string;
  } | null;
  documents: Array<{ id: string; documentType: string; mimeType: string; createdAt: string }>;
  verifierMessage: string | null;
  createdAt: string;
  decidedAt: string | null;
}

const DOC_LABELS: Record<KybDocType, { fr: string; en: string }> = {
  business_license: { fr: 'Licence commerciale (营业执照)', en: 'Business License' },
  representative_id: { fr: 'Pièce d’identité du représentant', en: 'Representative ID' },
  storefront_photo: { fr: 'Photo devanture / entrepôt', en: 'Storefront / Warehouse Photo' }
};

export function AccountKybClaimsPanel({ locale }: { locale: PublicLocale }) {
  const isEn = locale === 'en';
  const [items, setItems] = useState<UserKybDossier[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);

  // Supplement form state for expanded dossier
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [note, setNote] = useState('');
  const [newDocs, setNewDocs] = useState<Partial<Record<KybDocType, UploadedDoc>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<KybDocType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/claims/mine', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: UserKybDossier[] };
      const list = data.items ?? [];
      setItems(list);
      // Auto-expand first dossier awaiting supplement
      const needsAction = list.find((d) => d.status === 'pending_supplement' && d.caseId);
      if (needsAction?.caseId) {
        setExpandedCaseId(needsAction.caseId);
        setLegalName(needsAction.legalName);
        setDisplayName(needsAction.displayName);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openSupplement = (d: UserKybDossier) => {
    if (!d.caseId) return;
    setExpandedCaseId(d.caseId);
    setLegalName(d.legalName);
    setDisplayName(d.displayName);
    setRegNumber('');
    setNote('');
    setNewDocs({});
    setFeedback(null);
  };

  const handleUpload = async (docType: KybDocType, file: File | undefined) => {
    if (!file) return;
    setUploadingSlot(docType);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      const res = await fetch('/api/v1/claims/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as Partial<UploadedDoc> & {
        message?: string;
      };
      if (!res.ok || !data.storageKey || !data.mimeType) {
        setFeedback({
          tone: 'err',
          text: data.message ?? (isEn ? 'Upload failed.' : 'Échec du téléversement.')
        });
        return;
      }
      setNewDocs((prev) => ({
        ...prev,
        [docType]: {
          documentType: docType,
          storageKey: data.storageKey!,
          mimeType: data.mimeType!,
          fileName: data.fileName ?? file.name,
          byteSize: data.byteSize,
          sha256: data.sha256
        }
      }));
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleResubmit = async (caseId: string) => {
    setSubmitting(true);
    setFeedback(null);
    setFieldErrors({});
    try {
      const docsArray = Object.values(newDocs).filter((d): d is UploadedDoc => Boolean(d));
      const res = await fetch('/api/v1/claims/supplement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId,
          legalName: legalName.trim(),
          displayName: displayName.trim(),
          businessRegistrationNumber: regNumber.trim() || undefined,
          note: note.trim() || undefined,
          documents: docsArray.map((d) => ({
            documentType: d.documentType,
            storageKey: d.storageKey,
            mimeType: d.mimeType,
            byteSize: d.byteSize,
            sha256: d.sha256
          }))
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        fieldErrors?: Record<string, string>;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          tone: 'err',
          text:
            data.message ??
            (isEn
              ? 'Please complete all required fields (*) and documents.'
              : 'Veuillez compléter tous les champs et justificatifs obligatoires (*).')
        });
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }
      setFeedback({
        tone: 'ok',
        text: isEn
          ? 'Supplement submitted ✓ Your dossier is back in review.'
          : 'Complément envoyé ✓ Votre dossier est de nouveau en cours de vérification.'
      });
      setExpandedCaseId(null);
      setNewDocs({});
      setNote('');
      setRegNumber('');
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || items.length === 0) return null;

  return (
    <div id="kyb" className="space-y-3 border-t border-[#E2E7DC] pt-5 dark:border-[#223D32]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-white">
          {isEn ? 'My KYB Verifications' : 'Mes dossiers KYB & Revendications'}
        </h2>
        <span className="rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
          {items.length}
        </span>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-bold ${
            feedback.tone === 'ok'
              ? 'bg-[#064E3B] text-white'
              : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="space-y-3">
        {items.map((d) => {
          const isSupplement = d.status === 'pending_supplement';
          const isExpanded = d.caseId !== null && expandedCaseId === d.caseId;

          const statusMeta =
            d.status === 'approved'
              ? {
                  label: isEn ? 'Approved' : 'Approuvé',
                  cls: 'bg-[#064E3B] text-white'
                }
              : isSupplement
                ? {
                    label: isEn ? 'Action Required' : 'Complément requis',
                    cls: 'bg-[#F59E0B] text-[#0B1F17]'
                  }
                : d.status === 'rejected'
                  ? {
                      label: isEn ? 'Rejected' : 'Refusé',
                      cls: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                    }
                  : {
                      label: isEn ? 'In Review' : 'En examen',
                      cls: 'bg-[#F3F5EE] text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]'
                    };

          return (
            <div
              key={d.claimId}
              className={`rounded-2xl border p-4 text-xs ${
                isSupplement
                  ? 'border-[#F59E0B] bg-[#FEF3C7]/45 dark:border-[#F59E0B]/60 dark:bg-[#F59E0B]/10'
                  : 'border-[#E2E7DC] bg-[#F3F5EE]/50 dark:border-[#223D32] dark:bg-[#091812]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                    {d.displayName}
                  </p>
                  {d.listing ? (
                    <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      {d.listing.name} · {d.listing.cityCode.toUpperCase()}
                    </p>
                  ) : null}
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
              </div>

              {/* Verifier message when available */}
              {d.verifierMessage ? (
                <div className="mt-2.5 rounded-xl border border-[#F59E0B]/40 bg-white px-3 py-2 text-[11.5px] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F3F6F1]">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#92400E] dark:text-[#F59E0B]">
                    {isEn ? 'Verifier Note' : 'Message du vérificateur'}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap">{d.verifierMessage}</p>
                </div>
              ) : null}

              {/* Uploaded docs summary */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {d.documents.length} {isEn ? 'document(s) attached' : 'justificatif(s) transmis'}
                </span>

                {d.status === 'approved' ? (
                  <Link
                    href={`/${locale}/partner`}
                    className="rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white hover:bg-[#053F30]"
                  >
                    {isEn ? 'Open Partner Portal →' : 'Portail Partenaire →'}
                  </Link>
                ) : isSupplement && d.caseId && !isExpanded ? (
                  <button
                    type="button"
                    onClick={() => openSupplement(d)}
                    className="rounded-full bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30]"
                  >
                    {isEn ? 'Complete & Resubmit' : 'Compléter mon dossier'}
                  </button>
                ) : null}
              </div>

              {/* Inline Supplement Upload & Correction Form (Server-Validated) */}
              {isSupplement && isExpanded && d.caseId ? (
                <div className="mt-3 space-y-3 border-t border-[#F59E0B]/30 pt-3">
                  {/* Mandatory Fields Block */}
                  <div className="space-y-2.5 rounded-xl border border-[#E2E7DC] bg-white/80 p-3 dark:border-[#223D32] dark:bg-[#0D2119]/70">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
                        {isEn ? 'Required Information & Documents' : 'Informations & justificatifs obligatoires'}
                      </p>
                      <span className="text-[10px] font-bold text-[#B91C1C]">
                        * {isEn ? 'Required' : 'Obligatoire'}
                      </span>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-bold text-[#0B1F17] dark:text-white">
                          {isEn ? 'Legal Name' : 'Raison sociale'}{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </span>
                        <input
                          value={legalName}
                          onChange={(e) => setLegalName(e.target.value)}
                          className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                        />
                        {fieldErrors.legalName ? (
                          <span className="block text-[10.5px] font-bold text-[#B91C1C]">
                            {fieldErrors.legalName}
                          </span>
                        ) : null}
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#0B1F17] dark:text-white">
                          {isEn ? 'Commercial Name' : 'Nom commercial'}{' '}
                          <span className="text-[#B91C1C]">*</span>
                        </span>
                        <input
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                        />
                        {fieldErrors.displayName ? (
                          <span className="block text-[10.5px] font-bold text-[#B91C1C]">
                            {fieldErrors.displayName}
                          </span>
                        ) : null}
                      </label>
                    </div>

                    {/* Mandatory Documents */}
                    <div className="space-y-1.5">
                      {(['business_license', 'representative_id'] as const).map((slot) => {
                        const up = newDocs[slot];
                        const alreadyOnFile = d.documents.some((doc) => doc.documentType === slot);
                        return (
                          <div
                            key={slot}
                            className={`flex items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2 dark:bg-[#0D2119] ${
                              fieldErrors[slot]
                                ? 'border-[#B91C1C]'
                                : 'border-[#E2E7DC] dark:border-[#223D32]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#0B1F17] dark:text-white">
                                {isEn ? DOC_LABELS[slot].en : DOC_LABELS[slot].fr}{' '}
                                <span className="text-[#B91C1C]">*</span>
                              </p>
                              {up ? (
                                <p className="truncate text-[10.5px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                                  ✓ {up.fileName}
                                </p>
                              ) : alreadyOnFile ? (
                                <p className="text-[10.5px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                                  ✓ {isEn ? 'Already on file' : 'Déjà transmis'}
                                </p>
                              ) : fieldErrors[slot] ? (
                                <p className="text-[10.5px] font-bold text-[#B91C1C]">
                                  {fieldErrors[slot]}
                                </p>
                              ) : null}
                            </div>
                            <label className="shrink-0 cursor-pointer rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white">
                              {uploadingSlot === slot
                                ? '…'
                                : up || alreadyOnFile
                                  ? isEn
                                    ? 'Replace'
                                    : 'Remplacer'
                                  : isEn
                                    ? 'Upload'
                                    : 'Téléverser'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,application/pdf"
                                className="hidden"
                                onChange={(e) => {
                                  void handleUpload(slot, e.target.files?.[0]);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Fields Block */}
                  <div className="space-y-2.5 rounded-xl border border-dashed border-[#E2E7DC] bg-white/60 p-3 dark:border-[#223D32] dark:bg-[#0D2119]/40">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Optional Updates' : 'Compléments optionnels'}
                    </p>

                    <label className="block space-y-1">
                      <span className="font-bold text-[#0B1F17] dark:text-white">
                        {isEn
                          ? 'Updated License / USCC (leave blank to keep current)'
                          : 'Nouveau N° licence / USCC (laisser vide pour conserver)'}
                      </span>
                      <input
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="91440101MA..."
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                      />
                      {fieldErrors.businessRegistrationNumber ? (
                        <span className="block text-[10.5px] font-bold text-[#B91C1C]">
                          {fieldErrors.businessRegistrationNumber}
                        </span>
                      ) : null}
                    </label>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 dark:border-[#223D32] dark:bg-[#0D2119]">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#0B1F17] dark:text-white">
                          {isEn ? DOC_LABELS.storefront_photo.en : DOC_LABELS.storefront_photo.fr}
                        </p>
                        {newDocs.storefront_photo ? (
                          <p className="truncate text-[10.5px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                            ✓ {newDocs.storefront_photo.fileName}
                          </p>
                        ) : null}
                      </div>
                      <label className="shrink-0 cursor-pointer rounded-lg border border-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
                        {uploadingSlot === 'storefront_photo'
                          ? '…'
                          : newDocs.storefront_photo
                            ? isEn
                              ? 'Replace'
                              : 'Remplacer'
                            : isEn
                              ? 'Upload'
                              : 'Téléverser'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            void handleUpload('storefront_photo', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-bold text-[#0B1F17] dark:text-white">
                        {isEn ? 'Reply note to verifier' : 'Message pour le vérificateur'}
                      </span>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Added clearer business license scan…'
                            : 'J’ai ajouté le scan lisible de la licence commerciale…'
                        }
                        className="w-full resize-none rounded-xl border border-[#E2E7DC] bg-white p-2.5 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedCaseId(null)}
                      className="rounded-xl border border-[#E2E7DC] bg-white px-3.5 py-2 text-xs font-bold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    >
                      {isEn ? 'Cancel' : 'Annuler'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting || Boolean(uploadingSlot)}
                      onClick={() => void handleResubmit(d.caseId!)}
                      className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
                    >
                      {submitting
                        ? '…'
                        : isEn
                          ? 'Resubmit for Verification'
                          : 'Renvoyer pour vérification'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
