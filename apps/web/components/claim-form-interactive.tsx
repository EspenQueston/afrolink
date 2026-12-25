'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

type KybDocType = 'business_license' | 'representative_id' | 'storefront_photo';

interface UploadedDoc {
  documentType: KybDocType;
  storageKey: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  fileName: string;
  byteSize?: number;
  sha256?: string;
}

const REQUIRED_DOC_SLOTS: ReadonlyArray<{ key: KybDocType; labelFr: string; labelEn: string }> = [
  {
    key: 'business_license',
    labelFr: 'Licence commerciale / Registre (营业执照)',
    labelEn: 'Business License / Registry'
  },
  {
    key: 'representative_id',
    labelFr: 'Pièce d’identité du représentant',
    labelEn: 'Representative ID / Passport'
  }
];

export function ClaimFormInteractive({
  locale,
  listingId
}: {
  locale: SupportedLocale;
  listingId: string;
}) {
  const isEn = locale === 'en';
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [representativeRole, setRepresentativeRole] = useState(
    isEn ? 'Managing Director' : 'Directeur Général'
  );
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState('');
  const [corporatePhoneE164, setCorporatePhoneE164] = useState('+86');
  const [docs, setDocs] = useState<Partial<Record<KybDocType, UploadedDoc>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<KybDocType | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: string; verificationCaseId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleUploadDoc = async (docType: KybDocType, file: File | undefined) => {
    if (!file) return;
    setUploadingSlot(docType);
    setError(null);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[docType];
      return next;
    });
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', docType);
      const res = await fetch('/api/v1/claims/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as Partial<UploadedDoc> & {
        message?: string;
      };
      if (res.status === 401) {
        setError(
          isEn
            ? 'Please sign in first to upload KYB documents.'
            : 'Connectez-vous d’abord pour envoyer vos justificatifs KYB.'
        );
        return;
      }
      if (!res.ok || !data.storageKey || !data.mimeType) {
        setError(data.message ?? (isEn ? 'Upload failed.' : 'Échec de l’envoi du fichier.'));
        return;
      }
      setDocs((prev) => ({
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

  // All validation is performed server-side (form uses noValidate)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      const uploadedDocs = Object.values(docs).filter((d): d is UploadedDoc => Boolean(d));
      const res = await fetch('/api/v1/claims', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('claim')
        },
        body: JSON.stringify({
          listingId,
          legalName,
          displayName,
          representativeRole,
          businessRegistrationNumber,
          corporatePhoneE164,
          documents: uploadedDocs.map((d) => ({
            documentType: d.documentType,
            storageKey: d.storageKey,
            mimeType: d.mimeType,
            byteSize: d.byteSize,
            sha256: d.sha256
          }))
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        verificationCaseId?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
      };
      if (res.status === 401) {
        setError(
          isEn
            ? 'Sign in required to submit a KYB claim.'
            : 'Connexion requise pour soumettre une revendication KYB.'
        );
        return;
      }
      if (!res.ok || !data.id) {
        setError(
          data.message ??
            (isEn
              ? 'Please complete all required fields (*).'
              : 'Veuillez remplir tous les champs obligatoires (*).')
        );
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }
      setResult({ id: data.id, verificationCaseId: data.verificationCaseId });
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="rounded-2xl border border-[#064E3B]/25 bg-[#F3F5EE] p-4 text-xs sm:text-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <p className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
          {isEn ? 'KYB dossier submitted ✓' : 'Revendication KYB soumise ✓'}
        </p>
        <p className="mt-1 text-[#4B5B53] dark:text-[#C2D1C9]">
          {isEn
            ? `Case #${result.verificationCaseId?.slice(0, 8)} is now in review. Track it anytime in Account → My KYB.`
            : `Dossier #${result.verificationCaseId?.slice(0, 8)} transmis. Suivez son statut dans Compte → Mes dossiers KYB.`}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs sm:text-sm">
      {error ? (
        <div role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#B91C1C]">
          {error}{' '}
          <Link href={`/${locale}/auth/sign-in`} className="underline">
            {isEn ? 'Sign in →' : 'Se connecter →'}
          </Link>
        </div>
      ) : null}

      {/* Block 1: Mandatory Company Information */}
      <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/50 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
            {isEn ? 'Required Company Details' : 'Informations obligatoires'}
          </p>
          <span className="text-[10.5px] font-bold text-[#B91C1C]">
            * {isEn ? 'Required' : 'Obligatoire'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'Legal company name' : 'Raison sociale légale'}{' '}
              <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
            />
            {fieldErrors.legalName ? (
              <p className="mt-1 text-[11px] font-bold text-[#B91C1C]">{fieldErrors.legalName}</p>
            ) : null}
          </div>

          <div>
            <label className="font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'Commercial name' : 'Nom commercial'}{' '}
              <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
            />
            {fieldErrors.displayName ? (
              <p className="mt-1 text-[11px] font-bold text-[#B91C1C]">{fieldErrors.displayName}</p>
            ) : null}
          </div>

          <div>
            <label className="font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'Representative role' : 'Fonction du représentant'}{' '}
              <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              value={representativeRole}
              onChange={(e) => setRepresentativeRole(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
            />
            {fieldErrors.representativeRole ? (
              <p className="mt-1 text-[11px] font-bold text-[#B91C1C]">{fieldErrors.representativeRole}</p>
            ) : null}
          </div>

          <div>
            <label className="font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'License / USCC Number' : 'N° licence / USCC'}{' '}
              <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              type="text"
              value={businessRegistrationNumber}
              onChange={(e) => setBusinessRegistrationNumber(e.target.value)}
              placeholder="91440101MA..."
              className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 font-mono text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
            />
            {fieldErrors.businessRegistrationNumber ? (
              <p className="mt-1 text-[11px] font-bold text-[#B91C1C]">
                {fieldErrors.businessRegistrationNumber}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Business phone (with country code)' : 'Téléphone professionnel (avec indicatif)'}{' '}
            <span className="text-[#B91C1C]">*</span>
          </label>
          <input
            type="text"
            value={corporatePhoneE164}
            onChange={(e) => setCorporatePhoneE164(e.target.value)}
            placeholder="+8613800138999"
            className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 font-mono text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
          />
          {fieldErrors.corporatePhoneE164 ? (
            <p className="mt-1 text-[11px] font-bold text-[#B91C1C]">{fieldErrors.corporatePhoneE164}</p>
          ) : null}
        </div>
      </div>

      {/* Block 2: Mandatory Supporting Documents */}
      <div className="space-y-2 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
          {isEn ? 'Required Documents (PNG, JPG, PDF)' : 'Justificatifs obligatoires (PNG, JPG, PDF)'}{' '}
          <span className="text-[#B91C1C]">*</span>
        </p>
        <div className="space-y-2">
          {REQUIRED_DOC_SLOTS.map((slot) => {
            const uploaded = docs[slot.key];
            const isUploading = uploadingSlot === slot.key;
            return (
              <div
                key={slot.key}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2.5 dark:bg-[#0D1E17] ${
                  fieldErrors[slot.key]
                    ? 'border-[#B91C1C]'
                    : 'border-[#DCE5DD] dark:border-[#223D32]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#0B1F17] dark:text-white">
                    {isEn ? slot.labelEn : slot.labelFr}{' '}
                    <span className="text-[#B91C1C]">*</span>
                  </p>
                  {uploaded ? (
                    <p className="truncate text-[11px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                      ✓ {uploaded.fileName}
                    </p>
                  ) : fieldErrors[slot.key] ? (
                    <p className="text-[11px] font-bold text-[#B91C1C]">{fieldErrors[slot.key]}</p>
                  ) : null}
                </div>
                <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053F30]">
                  {isUploading
                    ? '…'
                    : uploaded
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
                      void handleUploadDoc(slot.key, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Block 3: Optional Supporting Photo */}
      <div className="space-y-2 rounded-2xl border border-dashed border-[#DCE5DD] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#0D1E17]">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'Optional Proof' : 'Justificatif optionnel'}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'Storefront / Warehouse Photo' : 'Photo devanture / entrepôt'}
            </p>
            {docs.storefront_photo ? (
              <p className="truncate text-[11px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                ✓ {docs.storefront_photo.fileName}
              </p>
            ) : null}
          </div>
          <label className="shrink-0 cursor-pointer rounded-xl border border-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:text-[#34D399]">
            {uploadingSlot === 'storefront_photo'
              ? '…'
              : docs.storefront_photo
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
                void handleUploadDoc('storefront_photo', e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={busy || Boolean(uploadingSlot)}
        className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
      >
        {busy
          ? isEn
            ? 'Submitting…'
            : 'Envoi en cours…'
          : isEn
            ? 'Submit KYB Verification Dossier'
            : 'Soumettre mon dossier KYB'}
      </button>
    </form>
  );
}
