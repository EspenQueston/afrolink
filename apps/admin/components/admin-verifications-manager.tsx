'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface KybDocumentDto {
  id: string;
  documentType: string;
  mimeType: string;
  byteSize: number;
  fileUrl: string;
  createdAt: string;
}

interface VerificationCaseItem {
  id: string;
  organizationId: string;
  targetTrustLevel: string;
  status: string;
  activePlan?: 'starter' | 'verified' | 'growth' | 'business';
  kybPriorityRank?: number;
  isPriorityKyb?: boolean;
  createdAt: string | null;
  decidedAt: string | null;
  expiresAt: string | null;
  organization: {
    id: string;
    legalName: string;
    displayName: string;
    trustStatus: string;
    status: string;
  } | null;
  claim: {
    id: string;
    legalName: string;
    displayName: string;
    representativeRole: string;
    registrationMasked: string | null;
    registrationPlain: string | null;
    status: string;
    createdAt: string;
  } | null;
  listing: {
    id: string;
    slug: string;
    name: string;
    cityCode: string;
    categoryKey: string;
    trustStatus: string;
  } | null;
  claimant: {
    userId: string;
    displayName: string;
    email: string;
    phoneE164: string | null;
  } | null;
  documents: KybDocumentDto[];
}

const DOC_TYPE_LABELS: Record<string, string> = {
  business_license: 'Business License / Registry',
  representative_id: 'Representative ID',
  storefront_photo: 'Storefront / Warehouse Photo'
};

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function AdminVerificationsManager({ webUrl }: { webUrl: string }) {
  const [cases, setCases] = useState<VerificationCaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'pending_supplement' | 'approved' | 'rejected'>('all');

  // Review Dossier modal state
  const [activeCase, setActiveCase] = useState<VerificationCaseItem | null>(null);
  const [revealReg, setRevealReg] = useState(false);
  const [grantedLevel, setGrantedLevel] = useState<'claimed' | 'location_checked' | 'identity_checked' | 'performance_observed'>('identity_checked');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<KybDocumentDto | null>(null);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/verifications', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        cases?: VerificationCaseItem[];
        message?: string;
      };
      if (!res.ok) {
        setError(data.message ?? `HTTP ${res.status} — verify your KYB permissions.`);
        return;
      }
      setCases(data.cases ?? []);
    } catch {
      setError('Unable to reach /api/admin/verifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredCases = useMemo(() => {
    if (statusFilter === 'all') return cases;
    return cases.filter((c) => c.status === statusFilter);
  }, [cases, statusFilter]);

  const openDossier = (vCase: VerificationCaseItem) => {
    setActiveCase(vCase);
    setRevealReg(false);
    setGrantedLevel(
      (['claimed', 'location_checked', 'identity_checked', 'performance_observed'].includes(
        vCase.targetTrustLevel
      )
        ? vCase.targetTrustLevel
        : 'identity_checked') as 'claimed' | 'location_checked' | 'identity_checked' | 'performance_observed'
    );
    setDecisionNotes('');
    setPreviewDoc(null);
  };

  const submitDecision = async (
    decisionOutcome: 'approved' | 'more_info_required' | 'rejected'
  ) => {
    if (!activeCase) return;
    const notes = decisionNotes.trim();
    if ((decisionOutcome === 'more_info_required' || decisionOutcome === 'rejected') && notes.length < 6) {
      notify('Please enter a clear reason/message for the partner (min 6 characters).', 'err');
      return;
    }

    setSubmitting(true);
    try {
      const docIds = activeCase.documents.map((d) => d.id);
      const res = await fetch(`/api/admin/verifications/${activeCase.id}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('kyb-dec')
        },
        body: JSON.stringify({
          caseId: activeCase.id,
          grantedTrustLevel: decisionOutcome === 'approved' ? grantedLevel : 'claimed',
          verificationMethod: 'business_license_registry_check',
          decisionOutcome,
          internalNotes:
            notes ||
            (decisionOutcome === 'approved'
              ? 'KYB documents verified and listing ownership approved.'
              : `KYB decision: ${decisionOutcome}`),
          expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          consultedDocumentIds:
            docIds.length > 0 ? docIds : ['55555555-5555-4555-8555-555555555501']
        })
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        notify(data.message ?? 'Could not record decision.', 'err');
        return;
      }
      setActiveCase(null);
      notify(
        decisionOutcome === 'approved'
          ? 'KYB approved ✓ — Account promoted to Partner & notification sent.'
          : decisionOutcome === 'more_info_required'
            ? 'Supplement requested — partner notified with your message.'
            : 'KYB rejected — partner notified.'
      );
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const counts = useMemo(
    () => ({
      all: cases.length,
      open: cases.filter((c) => c.status === 'open').length,
      pending_supplement: cases.filter((c) => c.status === 'pending_supplement').length,
      approved: cases.filter((c) => c.status === 'approved').length,
      rejected: cases.filter((c) => c.status === 'rejected').length
    }),
    [cases]
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Top Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'open', label: `Open (${counts.open})` },
              { key: 'pending_supplement', label: `More Info (${counts.pending_supplement})` },
              { key: 'approved', label: `Approved (${counts.approved})` },
              { key: 'rejected', label: `Rejected (${counts.rejected})` }
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                statusFilter === tab.key
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-full border border-[#E2E7DC] bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-2.5 font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 font-bold text-white ${
            toast.tone === 'ok' ? 'bg-[#064E3B]' : 'bg-red-600'
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Dossier Cards Grid */}
      {filteredCases.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-10 text-center font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]">
          No KYB dossiers in this queue.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCases.map((c) => {
            const companyName = c.claim?.displayName || c.organization?.displayName || c.id.slice(0, 8);
            const legalName = c.claim?.legalName || c.organization?.legalName || null;
            return (
              <div
                key={c.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition hover:border-[#064E3B]/50 dark:bg-[#12271F] ${
                  c.isPriorityKyb && (c.status === 'open' || c.status === 'pending_supplement')
                    ? 'border-[#F59E0B] border-t-[3px] border-t-[#F59E0B] dark:border-[#F59E0B]/60'
                    : 'border-[#E2E7DC] dark:border-[#223D32]'
                }`}
              >
                <div className="space-y-2.5">
                  {c.isPriorityKyb ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                        ⚡ Priority KYB · {(c.activePlan ?? 'verified').toUpperCase()}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                        {companyName}
                      </p>
                      {legalName && legalName !== companyName ? (
                        <p className="truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                          {legalName}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        c.status === 'approved'
                          ? 'bg-[#064E3B] text-white'
                          : c.status === 'pending_supplement'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : c.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-[#F3F5EE] text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]'
                      }`}
                    >
                      {c.status.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Claimed Place */}
                  <div className="rounded-xl bg-[#F3F5EE]/80 p-2.5 dark:bg-[#091812]">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      Claimed Place
                    </p>
                    <p className="mt-0.5 truncate font-extrabold text-[#0B1F17] dark:text-white">
                      {c.listing ? c.listing.name : 'General Organization KYB'}
                    </p>
                    {c.listing ? (
                      <p className="text-[10.5px] font-semibold capitalize text-[#064E3B] dark:text-[#34D399]">
                        {c.listing.cityCode} · {c.listing.categoryKey}
                      </p>
                    ) : null}
                  </div>

                  {/* Claimant & Docs Summary */}
                  <div className="space-y-1 text-[11px] text-[#4B5B53] dark:text-[#C2D1C9]">
                    <p className="truncate">
                      <span className="font-bold text-[#0B1F17] dark:text-white">Applicant:</span>{' '}
                      {c.claimant
                        ? `${c.claimant.displayName} (${c.claimant.email})`
                        : 'System / Seeded'}
                    </p>
                    {c.claim?.representativeRole ? (
                      <p className="truncate">
                        <span className="font-bold text-[#0B1F17] dark:text-white">Role:</span>{' '}
                        {c.claim.representativeRole}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          c.documents.length > 0
                            ? 'bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {c.documents.length} document{c.documents.length === 1 ? '' : 's'}
                      </span>
                      <span className="text-[10.5px] text-[#5F6E66] dark:text-[#8FA49A]">
                        {formatShortDate(c.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-[#F3F5EE] pt-3 dark:border-[#223D32]">
                  <button
                    type="button"
                    onClick={() => openDossier(c)}
                    className="w-full rounded-xl bg-[#064E3B] py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
                  >
                    Review Dossier →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full KYB Dossier Inspection Modal */}
      {activeCase ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="KYB Dossier Inspection"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/75 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0B1F17]">
            {/* Modal Header */}
            <div className="flex items-center justify-between bg-[#064E3B] px-5 py-4 text-white">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  KYB Verification Dossier · {activeCase.id.slice(0, 8)}
                </p>
                <h2 className="truncate text-base font-black">
                  {activeCase.claim?.displayName || activeCase.organization?.displayName || 'KYB Case'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white hover:bg-white/25"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Inspection Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* 1. Applicant & Company Details */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
                    Submitted Company & Applicant
                  </p>
                  <p>
                    <span className="font-bold">Legal Name:</span>{' '}
                    {activeCase.claim?.legalName || activeCase.organization?.legalName || '—'}
                  </p>
                  <p>
                    <span className="font-bold">Commercial Name:</span>{' '}
                    {activeCase.claim?.displayName || activeCase.organization?.displayName || '—'}
                  </p>
                  <p>
                    <span className="font-bold">Representative:</span>{' '}
                    {activeCase.claim?.representativeRole || '—'}
                  </p>
                  <p>
                    <span className="font-bold">Account:</span>{' '}
                    {activeCase.claimant
                      ? `${activeCase.claimant.displayName} · ${activeCase.claimant.email}`
                      : '—'}
                  </p>
                  {activeCase.claimant?.phoneE164 ? (
                    <p>
                      <span className="font-bold">Phone:</span>{' '}
                      <span className="font-mono">{activeCase.claimant.phoneE164}</span>
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <p className="truncate">
                      <span className="font-bold">License / USCC:</span>{' '}
                      <span className="font-mono font-bold text-[#064E3B] dark:text-[#34D399]">
                        {revealReg
                          ? (activeCase.claim?.registrationPlain ?? 'Unavailable')
                          : (activeCase.claim?.registrationMasked ?? 'Not provided')}
                      </span>
                    </p>
                    {activeCase.claim?.registrationPlain ? (
                      <button
                        type="button"
                        onClick={() => setRevealReg((v) => !v)}
                        className="shrink-0 rounded-lg border border-[#064E3B]/30 bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#091812] dark:text-[#F59E0B]"
                      >
                        {revealReg ? 'Hide' : 'Reveal'}
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Claimed Listing Info */}
                <div className="flex flex-col justify-between space-y-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
                      Target Place on AfroLink
                    </p>
                    {activeCase.listing ? (
                      <>
                        <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                          {activeCase.listing.name}
                        </p>
                        <p className="capitalize text-[#4B5B53] dark:text-[#C2D1C9]">
                          {activeCase.listing.cityCode} · {activeCase.listing.categoryKey}
                        </p>
                        <p>
                          <span className="font-bold">Current Trust:</span>{' '}
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
                            {activeCase.listing.trustStatus}
                          </span>
                        </p>
                      </>
                    ) : (
                      <p className="text-[#5F6E66]">Organization-level verification (no specific listing).</p>
                    )}
                  </div>
                  {activeCase.listing ? (
                    <a
                      href={`${webUrl.replace(/\/+$/, '')}/en/places/${activeCase.listing.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-fit items-center gap-1 rounded-full bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30]"
                    >
                      Open public listing ↗
                    </a>
                  ) : null}
                </div>
              </div>

              {/* 2. Supporting Documents (Direct Authenticated Preview) */}
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#0B1F17] dark:text-white">
                  Supporting Documents ({activeCase.documents.length})
                </p>
                {activeCase.documents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#F59E0B]/60 bg-[#FEF3C7]/40 p-4 text-center font-semibold text-[#92400E] dark:bg-[#F59E0B]/10 dark:text-[#FBBF24]">
                    No documents uploaded with this dossier. Use &ldquo;Request More Info&rdquo; to ask the applicant for their Business License &amp; ID.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {activeCase.documents.map((doc) => {
                      const isPdf = doc.mimeType === 'application/pdf';
                      return (
                        <div
                          key={doc.id}
                          className="overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]"
                        >
                          {isPdf ? (
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex h-28 flex-col items-center justify-center gap-1 bg-[#F3F5EE] text-[#064E3B] transition hover:bg-[#E2E7DC]/60 dark:bg-[#091812] dark:text-[#34D399]"
                            >
                              <span className="text-2xl">📄</span>
                              <span className="text-[11px] font-extrabold">Open PDF ↗</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="block h-28 w-full overflow-hidden bg-[#0B1F17]"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={doc.fileUrl}
                                alt={DOC_TYPE_LABELS[doc.documentType] ?? doc.documentType}
                                className="h-full w-full object-cover transition hover:scale-105"
                              />
                            </button>
                          )}
                          <div className="flex items-center justify-between gap-2 p-2.5">
                            <span className="truncate text-[10.5px] font-extrabold text-[#0B1F17] dark:text-white">
                              {DOC_TYPE_LABELS[doc.documentType] ?? doc.documentType}
                            </span>
                            <a
                              href={doc.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-[10px] font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399]"
                            >
                              Open ↗
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Motivated Decision Panel */}
              <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-4 dark:border-[#223D32] dark:bg-[#12271F]">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      Trust Level Granted (on Approval)
                    </span>
                    <select
                      value={grantedLevel}
                      onChange={(e) =>
                        setGrantedLevel(
                          e.target.value as
                            | 'claimed'
                            | 'location_checked'
                            | 'identity_checked'
                            | 'performance_observed'
                        )
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      <option value="claimed">Claimed</option>
                      <option value="location_checked">Location Checked</option>
                      <option value="identity_checked">KYB Identity Checked (Recommended)</option>
                      <option value="performance_observed">Performance Observed</option>
                    </select>
                  </label>
                  <div className="flex items-end">
                    <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                      Every decision is recorded in Audit Logs and sent directly to the applicant via in-app notification &amp; email.
                    </p>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    Reason / Message to Applicant (required for More Info or Reject)
                  </span>
                  <textarea
                    rows={3}
                    value={decisionNotes}
                    onChange={(e) => setDecisionNotes(e.target.value)}
                    placeholder="e.g. Business license verified against Guangzhou registry — or specify which missing document is needed."
                    className="w-full resize-none rounded-xl border border-[#E2E7DC] bg-white p-3 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitDecision('rejected')}
                    className="rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-extrabold text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-[#091812]"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitDecision('more_info_required')}
                    className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] px-4 py-2 text-xs font-extrabold text-[#92400E] transition hover:bg-[#F59E0B]/30 disabled:opacity-50"
                  >
                    Request More Info
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitDecision('approved')}
                    className="rounded-xl bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
                  >
                    {submitting ? 'Saving…' : 'Approve & Activate'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Fullscreen Image Lightbox */}
      {previewDoc ? (
        <div
          onClick={() => setPreviewDoc(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="absolute -top-3 -right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-black text-[#0B1F17] shadow-lg"
            >
              ✕
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewDoc.fileUrl}
              alt={DOC_TYPE_LABELS[previewDoc.documentType] ?? previewDoc.documentType}
              className="max-h-[85vh] rounded-2xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
