'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';
import {
  PartnerServicesEditor,
  type PartnerDirectBooking,
  type PartnerEditableListing
} from './partner-services-editor';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface PartnerAssignment {
  assignmentId: string;
  requestId: string;
  referenceCode: string;
  requestType: string;
  city: string;
  summaryNeed: string;
  status: string;
  creditCost: number;
  contactUnlocked: boolean;
  requesterContactDisplay: string;
  trackedWhatsAppUrl?: string | null;
}

interface PartnerMetrics {
  leadsReceived: number;
  leadsAccepted: number;
  quotesSent: number;
  dealsWon: number;
  creditsSpent: number;
  currentBalance: number;
  profileViews?: number;
  contactClicks?: number;
  directBookingsCount?: number;
  kybStatus?: 'not_submitted' | 'pending' | 'approved' | 'rejected';
  kybSubmittedAt?: string | null;
  kybReviewNote?: string | null;
}

export function PartnerHubInteractive({ locale }: { locale: SupportedLocale }) {
  const [assignments, setAssignments] = useState<PartnerAssignment[]>([]);
  const [partnerListings, setPartnerListings] = useState<PartnerEditableListing[]>([]);
  const [directBookings, setDirectBookings] = useState<PartnerDirectBooking[]>([]);
  const [metrics, setMetrics] = useState<PartnerMetrics | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [qrSlug, setQrSlug] = useState('sahel-pearl-logistics-baiyun');
  const [qrData, setQrData] = useState<{
    title: string;
    checkInUrl: string;
    expiresAt: string;
    qrSvg: string;
  } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [notPartner, setNotPartner] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [kybOpen, setKybOpen] = useState(false);
  const [kybLicenseNo, setKybLicenseNo] = useState('');
  const [kybLicenseUrl, setKybLicenseUrl] = useState('');
  const [kybOfficeUrl, setKybOfficeUrl] = useState('');
  const [kybNotes, setKybNotes] = useState('');
  const [kybBusy, setKybBusy] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [partnerReviews, setPartnerReviews] = useState<
    Array<{
      id: string;
      listingName: string;
      authorLabel: string;
      overallRating: number | null;
      comment: string;
      partnerReply: string | null;
      createdAt: string;
    }>
  >([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  const submitReviewReply = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (reply.length < 3) return;
    setReplyBusyId(reviewId);
    try {
      const res = await fetch(`/api/v1/partner/reviews/${reviewId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply })
      });
      if (res.ok) {
        setToast(locale === 'en' ? 'Reply published ✓' : 'Réponse publiée ✓');
        setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
        await loadData();
      } else {
        setToast(locale === 'en' ? 'Failed to publish reply.' : 'Échec de publication.');
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const uploadPartnerFile = async (
    file: File,
    purpose: 'kyb_license' | 'kyb_office',
    onUrl: (url: string) => void
  ) => {
    setUploadingField(purpose);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('purpose', purpose);
      const res = await fetch('/api/v1/partner/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setToast(data.message ?? (locale === 'en' ? 'Upload failed.' : 'Échec du téléversement.'));
        return;
      }
      onUrl(data.url);
      setToast(locale === 'en' ? 'Document uploaded securely.' : 'Document téléversé en sécurité ✓');
    } finally {
      setUploadingField(null);
    }
  };

  const loadData = useCallback(async () => {
    try {
      const [aRes, mRes, cRes, lRes, rRes] = await Promise.all([
        fetch('/api/v1/partner/assignments', { cache: 'no-store' }),
        fetch('/api/v1/partner/metrics', { cache: 'no-store' }),
        fetch('/api/v1/partner/credits', { cache: 'no-store' }),
        fetch('/api/v1/partner/listings', { cache: 'no-store' }),
        fetch('/api/v1/partner/reviews', { cache: 'no-store' })
      ]);
      if (aRes.status === 401) {
        setUnauth(true);
        setNotPartner(false);
        return;
      }
      if (aRes.status === 403) {
        setUnauth(false);
        setNotPartner(true);
        return;
      }
      setUnauth(false);
      setNotPartner(false);
      if (aRes.ok) {
        const data = (await aRes.json()) as { items?: PartnerAssignment[] };
        setAssignments(data.items ?? []);
      }
      if (mRes.ok) {
        setMetrics((await mRes.json()) as PartnerMetrics);
      }
      if (cRes.ok) {
        const c = (await cRes.json()) as { balance: number };
        setBalance(c.balance);
      }
      if (lRes.ok) {
        const l = (await lRes.json()) as {
          items?: PartnerEditableListing[];
          directBookings?: PartnerDirectBooking[];
        };
        setPartnerListings(l.items ?? []);
        setDirectBookings(l.directBookings ?? []);
      }
      if (rRes.ok) {
        const rv = (await rRes.json()) as { items?: typeof partnerReviews };
        setPartnerReviews(rv.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const generatePartnerQr = async () => {
    setQrBusy(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/v1/partner/qr/${encodeURIComponent(qrSlug.trim())}?locale=${locale === 'en' ? 'en' : 'fr'}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        setToast(err.message ?? 'Impossible de générer le QR Partenaire.');
        return;
      }
      const data = (await res.json()) as {
        title: string;
        checkInUrl: string;
        expiresAt: string;
        qrSvg: string;
      };
      setQrData(data);
    } finally {
      setQrBusy(false);
    }
  };

  const act = async (
    assignmentId: string,
    endpoint: string,
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(assignmentId);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/partner/assignments/${assignmentId}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`partner-${endpoint}`)
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        setToast(err.message ?? 'Action refusée.');
        return;
      }
      setToast(successMsg);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const submitKyb = async (e: React.FormEvent) => {
    e.preventDefault();
    setKybBusy(true);
    setToast(null);
    try {
      const res = await fetch('/api/v1/partner/kyb', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('partner-kyb')
        },
        body: JSON.stringify({
          businessLicenseNo: kybLicenseNo.trim(),
          licenseDocUrl: kybLicenseUrl.trim(),
          officePhotoUrl: kybOfficeUrl.trim(),
          notes: kybNotes.trim() || undefined
        })
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setToast(data.message ?? (locale === 'en' ? 'KYB submission failed.' : 'Échec de soumission KYB.'));
        return;
      }
      setKybOpen(false);
      setToast(
        locale === 'en'
          ? 'KYB dossier submitted for AfroLink verification.'
          : 'Dossier KYB transmis à l’équipe de vérification AfroLink.'
      );
      await loadData();
    } finally {
      setKybBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-6 text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
        {locale === 'en' ? 'Loading partner workspace…' : 'Chargement de votre espace partenaire…'}
      </div>
    );
  }

  if (unauth) {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-5 text-xs dark:border-[#223D32] dark:bg-[#091812]">
        <p className="font-bold text-[#0B1F17] dark:text-white">
          {locale === 'en' ? 'Sign in required' : 'Connexion requise'}
        </p>
        <Link
          href={`/${locale}/auth/sign-in?next=/${locale}/partner`}
          className="mt-3 inline-block rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white"
        >
          {locale === 'en' ? 'Sign in →' : 'Se connecter →'}
        </Link>
      </div>
    );
  }

  if (notPartner) {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-5 text-xs dark:border-[#223D32] dark:bg-[#091812]">
        <p className="text-sm font-black text-[#0B1F17] dark:text-white">
          {locale === 'en'
            ? 'No business listing linked to this account yet'
            : 'Aucune fiche entreprise liée à ce compte'}
        </p>
        <p className="mt-1 text-xs text-[#5F6E66] dark:text-[#9EB3A9]">
          {locale === 'en'
            ? 'You are signed in. Claim your business listing or request a B2B plan to activate your Partner Hub.'
            : 'Vous êtes bien connecté. Revendiquez votre fiche entreprise ou choisissez un plan B2B pour activer votre Espace Partenaire.'}
        </p>
        <Link
          href={`/${locale}/partner/join`}
          className="mt-3 inline-block rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
        >
          {locale === 'en' ? 'Claim my business listing →' : 'Revendiquer ma fiche entreprise →'}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-4 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Solde crédits</p>
          <p className="mt-1 text-xl font-black text-emerald-900 sm:text-2xl">
            {balance ?? metrics?.currentBalance ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Leads reçus</p>
          <p className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">
            {metrics?.leadsReceived ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Acceptés</p>
          <p className="mt-1 text-xl font-black text-emerald-700 sm:text-2xl">
            {metrics?.leadsAccepted ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Gagnés</p>
          <p className="mt-1 text-xl font-black text-amber-600 sm:text-2xl">
            {metrics?.dealsWon ?? 0}
          </p>
        </div>
      </div>

      {/* Platform Visibility Activity Metrics (Spec §4.6 — distinct from qualified leads & sales) */}
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
            {locale === 'en' ? 'Visibility & Activity' : 'Visibilité & Activité'}
          </p>
          <p className="text-[10px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            {locale === 'en'
              ? 'Platform activity — separate from qualified leads & off-platform sales'
              : 'Activité plateforme — distincte des leads qualifiés et ventes hors AfroLink'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {locale === 'en' ? 'Profile views' : 'Vues fiche'}
            </p>
            <p className="mt-0.5 text-lg font-black text-[#0B1F17] dark:text-white">
              {metrics?.profileViews ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {locale === 'en' ? 'Contact clicks' : 'Clics contact'}
            </p>
            <p className="mt-0.5 text-lg font-black text-[#064E3B] dark:text-[#34D399]">
              {metrics?.contactClicks ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {locale === 'en' ? 'Direct inquiries' : 'Demandes directes'}
            </p>
            <p className="mt-0.5 text-lg font-black text-[#F59E0B]">
              {metrics?.directBookingsCount ?? directBookings.length}
            </p>
          </div>
        </div>
      </div>

      {/* Self-Service KYB Verification Card (Spec §4.3 — independent of paid promotion) */}
      <div className="rounded-2xl border border-[#E2E7DC] border-l-4 border-l-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {locale === 'en' ? 'KYB Verification' : 'Vérification KYB'}
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                metrics?.kybStatus === 'approved'
                  ? 'bg-[#ECFDF5] text-[#064E3B]'
                  : metrics?.kybStatus === 'pending'
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : metrics?.kybStatus === 'rejected'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-[#F3F5EE] text-[#5F6E66]'
              }`}
            >
              {metrics?.kybStatus === 'approved'
                ? locale === 'en'
                  ? 'Verified'
                  : 'Vérifié'
                : metrics?.kybStatus === 'pending'
                  ? locale === 'en'
                    ? 'Pending review'
                    : 'En attente'
                  : metrics?.kybStatus === 'rejected'
                    ? locale === 'en'
                      ? 'Rejected'
                      : 'Refusé'
                    : locale === 'en'
                      ? 'Not submitted'
                      : 'Non soumis'}
            </span>
          </div>
          {metrics?.kybStatus !== 'approved' ? (
            <button
              type="button"
              onClick={() => setKybOpen((v) => !v)}
              className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
            >
              {kybOpen
                ? locale === 'en'
                  ? 'Hide form'
                  : 'Fermer'
                : metrics?.kybStatus === 'pending'
                  ? locale === 'en'
                    ? 'Update dossier'
                    : 'Mettre à jour'
                  : locale === 'en'
                    ? 'Submit KYB'
                    : 'Déposer mon dossier KYB'}
            </button>
          ) : null}
        </div>
        <p className="mt-1 text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
          {metrics?.kybReviewNote
            ? metrics.kybReviewNote
            : locale === 'en'
              ? 'Chinese business license + office photo check. Independent from sponsored plans.'
              : 'Contrôle licence commerciale chinoise + photo bureau/entrepôt. Indépendant des abonnements.'}
        </p>

        {kybOpen ? (
          <form onSubmit={submitKyb} className="mt-3 grid gap-2.5 border-t border-[#E2E7DC] pt-3 text-xs sm:grid-cols-2 dark:border-[#223D32]">
            <input
              type="text"
              required
              minLength={5}
              value={kybLicenseNo}
              onChange={(e) => setKybLicenseNo(e.target.value)}
              placeholder={locale === 'en' ? 'Chinese Business License No. (USCC)' : 'N° Licence commerciale (营业执照)'}
              className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
            <div className="flex items-center gap-1.5">
              <input
                type="url"
                required
                value={kybLicenseUrl}
                onChange={(e) => setKybLicenseUrl(e.target.value)}
                placeholder={locale === 'en' ? 'License photo URL or upload →' : 'Photo licence (ou importer →)'}
                className="min-w-0 flex-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-2.5 py-2 text-[11px] font-extrabold text-[#F59E0B]">
                {uploadingField === 'kyb_license' ? '…' : locale === 'en' ? 'Upload' : 'Photo'}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadPartnerFile(f, 'kyb_license', setKybLicenseUrl);
                  }}
                />
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="url"
                required
                value={kybOfficeUrl}
                onChange={(e) => setKybOfficeUrl(e.target.value)}
                placeholder={locale === 'en' ? 'Office photo URL or upload →' : 'Photo bureau (ou importer →)'}
                className="min-w-0 flex-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
              <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-2.5 py-2 text-[11px] font-extrabold text-[#F59E0B]">
                {uploadingField === 'kyb_office' ? '…' : locale === 'en' ? 'Upload' : 'Photo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadPartnerFile(f, 'kyb_office', setKybOfficeUrl);
                  }}
                />
              </label>
            </div>
            <input
              type="text"
              value={kybNotes}
              onChange={(e) => setKybNotes(e.target.value)}
              placeholder={locale === 'en' ? 'Notes (optional)' : 'Précisions (optionnel)'}
              className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={kybBusy}
                className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
              >
                {kybBusy
                  ? '…'
                  : locale === 'en'
                    ? 'Submit for verification'
                    : 'Envoyer pour vérification'}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            Boîte de réception des prospects ({assignments.length})
          </h2>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Actualiser
          </button>
        </div>

        {assignments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500">
            Aucune demande affectée pour le moment. Les leads assignés depuis le Back-Office
            apparaîtront ici en direct.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {assignments.map((a) => (
              <div
                key={a.assignmentId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-emerald-900">{a.referenceCode}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {a.status}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-slate-900">
                    {a.requestType} · {a.city} ({a.creditCost} crédits)
                  </p>
                  <p className="mt-1 text-slate-600">{a.summaryNeed}</p>
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                    Contact : {a.requesterContactDisplay}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  {a.status === 'offered' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(
                            a.assignmentId,
                            'accept',
                            {},
                            `Lead accepté (-${a.creditCost} crédits). Contact déverrouillé !`
                          )
                        }
                        className="rounded-lg bg-emerald-900 px-3 py-1.5 font-bold text-white"
                      >
                        Accepter (-{a.creditCost} cr.)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'decline', {}, 'Lead refusé (0 crédit débité).')
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-700"
                      >
                        Refuser
                      </button>
                    </>
                  ) : null}

                  {a.status === 'accepted' ? (
                    <button
                      type="button"
                      disabled={busyId === a.assignmentId}
                      onClick={() =>
                        void act(a.assignmentId, 'status', { status: 'contacted' }, 'Statut : Contacté ✓')
                      }
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                    >
                      Marquer Contacté
                    </button>
                  ) : null}

                  {a.status === 'contacted' ? (
                    <button
                      type="button"
                      disabled={busyId === a.assignmentId}
                      onClick={() =>
                        void act(a.assignmentId, 'status', { status: 'quoted' }, 'Statut : Devis envoyé ✓')
                      }
                      className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950"
                    >
                      Devis envoyé
                    </button>
                  ) : null}

                  {a.status === 'quoted' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'status', { status: 'won' }, 'Affaire gagnée')
                        }
                        className="rounded-lg bg-emerald-900 px-3 py-1.5 font-bold text-white"
                      >
                        Gagné
                      </button>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'status', { status: 'lost' }, 'Marqué perdu')
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-600"
                      >
                        Perdu
                      </button>
                    </>
                  ) : null}

                  {a.contactUnlocked && a.trackedWhatsAppUrl ? (
                    <a
                      href={a.trackedWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900"
                    >
                      Ouvrir WhatsApp →
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Printable On-Site Partner QR Code (§5.8 Verified Reviews) */}
      <div className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-[#F3F5EE]/50 p-4 dark:border-[#223D32] dark:bg-[#091812]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {locale === 'en' ? 'On-site Partner QR Check-In' : 'QR Code Vérifié sur site'}
            </h3>
            <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
              {locale === 'en'
                ? 'Display at your counter so visiting African buyers unlock Verified Interaction reviews.'
                : 'À afficher au comptoir pour que vos visiteurs africains débloquent le badge Interaction vérifiée.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={qrSlug}
              onChange={(e) => setQrSlug(e.target.value)}
              aria-label="Listing slug"
              className="w-52 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            <button
              type="button"
              disabled={qrBusy || !qrSlug.trim()}
              onClick={() => void generatePartnerQr()}
              className="rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              {qrBusy ? '…' : locale === 'en' ? 'Generate QR' : 'Générer QR'}
            </button>
          </div>
        </div>

        {qrData ? (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#0D2119]">
            <div
              className="afl-keep-light h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E2E7DC] bg-white p-1.5"
              dangerouslySetInnerHTML={{ __html: qrData.qrSvg }}
            />
            <div className="min-w-0 flex-1 space-y-1 text-xs">
              <p className="font-extrabold text-[#0B1F17] dark:text-white">{qrData.title}</p>
              <p className="truncate font-mono text-[11px] text-[#064E3B] dark:text-[#34D399]">
                {qrData.checkInUrl}
              </p>
              <p className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                {locale === 'en' ? 'Valid until:' : 'Valide jusqu’au :'} {qrData.expiresAt.slice(0, 10)}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Partner Public Reply on Client Reviews (§5.8) */}
      <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
          {locale === 'en'
            ? `Client Reviews (${partnerReviews.length})`
            : `Avis clients (${partnerReviews.length})`}
        </h3>
        {partnerReviews.length === 0 ? (
          <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
            {locale === 'en' ? 'No client reviews yet.' : 'Aucun avis client pour le moment.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {partnerReviews.map((rv) => (
              <div
                key={rv.id}
                className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3 text-xs dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0B1F17] dark:text-white">
                    {rv.authorLabel} · {rv.listingName}
                  </span>
                  {typeof rv.overallRating === 'number' ? (
                    <span className="font-extrabold text-[#F59E0B]">★ {rv.overallRating}</span>
                  ) : null}
                </div>
                <p className="mt-1 text-[#0B1F17]/85 dark:text-[#D5E6DD]">{rv.comment}</p>
                {rv.partnerReply ? (
                  <div className="mt-2 rounded-lg border-l-2 border-[#064E3B] bg-[#064E3B]/10 px-2.5 py-1.5 text-[11px] text-[#0B1F17] dark:text-[#D5E6DD]">
                    <span className="font-bold text-[#064E3B] dark:text-[#34D399]">
                      {locale === 'en' ? 'Your reply: ' : 'Votre réponse : '}
                    </span>
                    {rv.partnerReply}
                  </div>
                ) : null}
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={replyDrafts[rv.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [rv.id]: e.target.value }))
                    }
                    placeholder={
                      rv.partnerReply
                        ? locale === 'en'
                          ? 'Update your public reply…'
                          : 'Modifier votre réponse…'
                        : locale === 'en'
                          ? 'Write a public reply…'
                          : 'Répondre publiquement…'
                    }
                    className="min-w-0 flex-1 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={replyBusyId === rv.id || (replyDrafts[rv.id] ?? '').trim().length < 3}
                    onClick={() => void submitReviewReply(rv.id)}
                    className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    {replyBusyId === rv.id ? '…' : locale === 'en' ? 'Reply' : 'Répondre'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Partner Self-Service: Direct Bookings, Services, Tariff Grid & Portfolio */}
      <PartnerServicesEditor
        locale={locale}
        listings={partnerListings}
        directBookings={directBookings}
        onSaved={(msg) => {
          setToast(msg);
          void loadData();
        }}
      />
    </div>
  );
}
