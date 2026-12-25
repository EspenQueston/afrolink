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

const DOC_SLOTS: ReadonlyArray<{
  key: KybDocType;
  labelFr: string;
  labelEn: string;
  required: boolean;
}> = [
  {
    key: 'business_license',
    labelFr: 'Licence commerciale / Registre (营业执照)',
    labelEn: 'Business License / Registry',
    required: true
  },
  {
    key: 'representative_id',
    labelFr: 'Pièce d’identité du représentant',
    labelEn: 'Representative ID / Passport',
    required: true
  },
  {
    key: 'storefront_photo',
    labelFr: 'Photo devanture / entrepôt (optionnel)',
    labelEn: 'Storefront / Warehouse Photo (optional)',
    required: false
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

  const handleUploadDoc = async (docType: KybDocType, file: File | undefined) => {
    if (!file) return;
    setUploadingSlot(docType);
    setError(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docs.business_license || !docs.representative_id) {
      setError(
        isEn
          ? 'Please attach both your Business License and Representative ID.'
          : 'Veuillez joindre votre licence commerciale et votre pièce d’identité.'
      );
      return;
    }

    setBusy(true);
    setError(null);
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
      const data = (await res.json()) as {
        id?: string;
        verificationCaseId?: string;
        message?: string;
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
              ? 'Check all fields (registration min 6 chars, E.164 phone).'
              : 'Vérifiez les champs (n° immatriculation min 6 car., téléphone E.164).')
        );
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
            ? `Case #${result.verificationCaseId?.slice(0, 8)} is now in review with our verification team. You will be notified in-app and by email.`
            : `Dossier #${result.verificationCaseId?.slice(0, 8)} transmis avec vos justificatifs chiffrés. Vous serez notifié dans l’application et par email dès la décision.`}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
      {error ? (
        <div role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#B91C1C]">
          {error}{' '}
          <Link href={`/${locale}/auth/sign-in`} className="underline">
            {isEn ? 'Sign in →' : 'Se connecter →'}
          </Link>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Legal company name *' : 'Raison sociale légale *'}
          </label>
          <input
            type="text"
            required
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>
        <div>
          <label className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Commercial name *' : 'Nom commercial *'}
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>
        <div>
          <label className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Representative role *' : 'Fonction du représentant *'}
          </label>
          <input
            type="text"
            required
            value={representativeRole}
            onChange={(e) => setRepresentativeRole(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>
        <div>
          <label className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'License / USCC Number *' : 'N° licence / USCC *'}
          </label>
          <input
            type="text"
            required
            minLength={6}
            value={businessRegistrationNumber}
            onChange={(e) => setBusinessRegistrationNumber(e.target.value)}
            placeholder="91440101MA..."
            className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 font-mono text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>
      </div>

      <div>
        <label className="font-bold text-[#0B1F17] dark:text-white">
          {isEn ? 'Business phone (with country code) *' : 'Téléphone professionnel (avec indicatif) *'}
        </label>
        <input
          type="text"
          required
          value={corporatePhoneE164}
          onChange={(e) => setCorporatePhoneE164(e.target.value)}
          placeholder="+8613800138999"
          className="mt-1 w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 font-mono text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
      </div>

      {/* Private KYB Supporting Documents Upload */}
      <div className="space-y-2 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
          {isEn ? 'Supporting Documents (PNG, JPG, PDF · Private)' : 'Justificatifs officiels (PNG, JPG, PDF · Privé)'}
        </p>
        <div className="space-y-2">
          {DOC_SLOTS.map((slot) => {
            const uploaded = docs[slot.key];
            const isUploading = uploadingSlot === slot.key;
            return (
              <div
                key={slot.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE5DD] bg-white px-3 py-2.5 dark:border-[#223D32] dark:bg-[#0D1E17]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#0B1F17] dark:text-white">
                    {isEn ? slot.labelEn : slot.labelFr}
                    {slot.required ? <span className="text-[#F59E0B]"> *</span> : null}
                  </p>
                  {uploaded ? (
                    <p className="truncate text-[11px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                      ✓ {uploaded.fileName}
                    </p>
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
