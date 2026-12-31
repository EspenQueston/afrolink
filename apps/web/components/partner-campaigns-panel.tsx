'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import type { PartnerEditableListing } from './partner-services-editor';

interface CampaignDto {
  id: string;
  listingId: string;
  listingSlug: string;
  name: string;
  status: 'pending' | 'draft' | 'active' | 'paused' | 'ended' | 'rejected';
  slotKey: 'search_top_card' | 'city_banner' | 'guide_sponsor';
  targetCityCode: string | null;
  budgetUsd: number;
  spentUsd: number;
  bidCpcUsd: number;
  impressionsCount: number;
  clicksCount: number;
  startsAt: string;
  endsAt: string;
  usesPlanSlot?: boolean;
  paymentMethod?: string;
  paymentProofUrl?: string | null;
}

interface PartnerCampaignsPayload {
  activePlan: 'starter' | 'verified' | 'growth' | 'business';
  entitlements: {
    maxListings: number;
    includedMonthlySponsoredSlots: number;
    matchingPriorityBoost: number;
    priorityKybQueue: boolean;
  };
  usedMonthlySlots: number;
  remainingMonthlySlots: number;
  items: CampaignDto[];
}

function idem(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

const SLOTS: ReadonlyArray<{
  key: 'search_top_card' | 'city_banner' | 'guide_sponsor';
  labelFr: string;
  labelEn: string;
}> = [
  { key: 'search_top_card', labelFr: 'Top Recherche', labelEn: 'Top Search' },
  { key: 'city_banner', labelFr: 'Bannière Ville', labelEn: 'City Banner' },
  { key: 'guide_sponsor', labelFr: 'Guide Acheteur', labelEn: 'Buyer Guide' }
];

const DURATIONS = [7, 14, 30] as const;
const BUDGET_PRESETS = [50, 150, 300] as const;

export function PartnerCampaignsPanel({
  locale,
  listings
}: {
  locale: PublicLocale;
  listings: PartnerEditableListing[];
}) {
  const isEn = locale === 'en';
  const [data, setData] = useState<PartnerCampaignsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [listingId, setListingId] = useState(listings[0]?.id ?? '');
  const [name, setName] = useState('');
  const [slotKey, setSlotKey] = useState<'search_top_card' | 'city_banner' | 'guide_sponsor'>('search_top_card');
  const [durationDays, setDurationDays] = useState<number>(14);
  const [budgetUsd, setBudgetUsd] = useState<number>(150);
  const [usesPlanSlot, setUsesPlanSlot] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/partner/campaigns', { cache: 'no-store' });
      if (res.ok) {
        const payload = (await res.json()) as PartnerCampaignsPayload;
        setData(payload);
        setUsesPlanSlot(payload.remainingMonthlySlots > 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!listingId && listings[0]?.id) {
      setListingId(listings[0].id);
    }
  }, [listings, listingId]);

  const handleUploadProof = async (file: File) => {
    setUploading(true);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/v1/partner/payment-proof', { method: 'POST', body: fd });
      const d = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !d.url) {
        setToast({ tone: 'err', text: d.message ?? (isEn ? 'Upload failed.' : 'Échec de l’envoi.') });
        return;
      }
      setProofUrl(d.url);
      setToast({ tone: 'ok', text: isEn ? 'Payment proof uploaded ✓' : 'Preuve de paiement ajoutée ✓' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingId || name.trim().length < 3) {
      setToast({
        tone: 'err',
        text: isEn ? 'Select a listing and enter a campaign name.' : 'Choisissez une fiche et un titre de campagne.'
      });
      return;
    }
    if (!usesPlanSlot && !proofUrl) {
      setToast({
        tone: 'err',
        text: isEn ? 'Upload WeChat/Alipay payment proof first.' : 'Ajoutez d’abord la preuve de paiement WeChat/Alipay.'
      });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch('/api/v1/partner/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('prt-cmp') },
        body: JSON.stringify({
          listingId,
          name: name.trim(),
          slotKey,
          durationDays,
          budgetUsd: usesPlanSlot ? 150 : budgetUsd,
          bidCpcUsd: 0.45,
          usesPlanSlot,
          paymentMethod: usesPlanSlot ? 'plan_included' : paymentMethod,
          paymentProofUrl: usesPlanSlot ? null : proofUrl
        })
      });
      const d = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setToast({ tone: 'err', text: d.message ?? (isEn ? 'Submission failed.' : 'Échec de la soumission.') });
        return;
      }
      setName('');
      setProofUrl(null);
      setToast({
        tone: 'ok',
        text: isEn
          ? 'Campaign submitted for 1-click Admin review ✓'
          : 'Campagne envoyée pour validation Admin ✓'
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const remaining = data?.remainingMonthlySlots ?? 0;
  const maxSlots = data?.entitlements.includedMonthlySponsoredSlots ?? 0;
  const maxListings = data?.entitlements.maxListings ?? 1;
  const matchBoost = data?.entitlements.matchingPriorityBoost ?? 0;

  return (
    <div className="space-y-4">
      {/* Plan Entitlements Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Active Plan' : 'Plan Actif'}
          </p>
          <p className="mt-1 text-base font-black uppercase text-[#064E3B] dark:text-[#34D399]">
            {data?.activePlan ?? 'starter'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Included Slots' : 'Placements Inclus'}
          </p>
          <p className="mt-1 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            {remaining} / {maxSlots}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Listing Quota' : 'Quota Fiches'}
          </p>
          <p className="mt-1 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            {listings.length} / {maxListings >= 999 ? '∞' : maxListings}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Matching Boost' : 'Priorité Leads'}
          </p>
          <p className="mt-1 text-base font-black text-[#F59E0B]">+{matchBoost} pts</p>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-xs font-bold text-white ${
            toast.tone === 'ok' ? 'bg-[#064E3B]' : 'bg-red-600'
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Submit New Campaign Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-[0.1em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Submit Sponsored Campaign' : 'Soumettre une Campagne Sponsorisée'}
          </h2>
          {remaining > 0 ? (
            <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
              ✓ {remaining} {isEn ? 'free slot ready' : 'placement inclus disponible'}
            </span>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Listing' : 'Fiche à sponsoriser'}
            </span>
            <select
              value={listingId}
              onChange={(e) => setListingId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
            >
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.commonName ?? l.officialName}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Campaign Title' : 'Nom de la campagne'}
            </span>
            <input
              type="text"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'e.g. Canton Fair Cargo Boost' : 'ex. Boost Fret Foire de Canton'}
              className="h-10 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Placement Slot' : 'Emplacement'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SLOTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSlotKey(s.key)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    slotKey === s.key
                      ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                  }`}
                >
                  {isEn ? s.labelEn : s.labelFr}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Duration' : 'Durée'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationDays(d)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    durationDays === d
                      ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                  }`}
                >
                  {d} {isEn ? 'days' : 'jours'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Funding Mode: Plan Slot Included vs WeChat / Alipay Paid */}
        <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
          <div className="flex flex-wrap items-center gap-2">
            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => setUsesPlanSlot(true)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                  usesPlanSlot
                    ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                    : 'border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]'
                }`}
              >
                ✓ {isEn ? 'Use Plan Slot ($0)' : 'Utiliser Placement Inclus ($0)'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setUsesPlanSlot(false)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                !usesPlanSlot
                  ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                  : 'border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]'
              }`}
            >
              {isEn ? 'Paid Budget (WeChat / Alipay)' : 'Budget Payant (WeChat / Alipay)'}
            </button>
          </div>

          {!usesPlanSlot ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                {BUDGET_PRESETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBudgetUsd(b)}
                    className={`rounded-full border px-3 py-1 text-xs font-black transition ${
                      budgetUsd === b
                        ? 'border-[#F59E0B] bg-[#F59E0B] text-[#0B1F17]'
                        : 'border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]'
                    }`}
                  >
                    ${b}
                  </button>
                ))}
                <div className="ml-auto flex gap-1.5">
                  {(['wechat_pay', 'alipay'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        paymentMethod === m
                          ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-[#10B981] dark:bg-emerald-950/60 dark:text-[#34D399]'
                          : 'border-[#E2E7DC] bg-white text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]'
                      }`}
                    >
                      {m === 'wechat_pay' ? 'WeChat Pay' : 'Alipay'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQrOpen((v) => !v)}
                  className="rounded-xl border border-[#064E3B]/30 bg-white px-3 py-2 text-xs font-extrabold text-[#064E3B] dark:border-[#10B981]/40 dark:bg-[#12271F] dark:text-[#34D399]"
                >
                  {qrOpen ? (isEn ? 'Hide QR' : 'Masquer QR') : isEn ? 'Show Payment QR' : 'Afficher QR Paiement'}
                </button>
                <label className="cursor-pointer rounded-xl bg-[#064E3B] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E]">
                  {uploading
                    ? '…'
                    : proofUrl
                      ? isEn
                        ? 'Proof Uploaded ✓'
                        : 'Preuve ajoutée ✓'
                      : isEn
                        ? 'Upload Payment Proof'
                        : 'Téléverser Preuve'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadProof(f);
                    }}
                  />
                </label>
              </div>

              {qrOpen ? (
                <div className="flex justify-center rounded-2xl border border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#12271F]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/payment-qr-default.jpg"
                    alt="AfroLink Payment QR"
                    className="h-44 w-44 rounded-xl object-contain"
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting || listings.length === 0}
          className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-black text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white disabled:opacity-50"
        >
          {submitting
            ? '…'
            : isEn
              ? 'Submit Campaign for Review'
              : 'Soumettre ma Campagne'}
        </button>
      </form>

      {/* Live Campaigns List */}
      <section className="space-y-2.5 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
        <h3 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
          {isEn ? `My Campaigns (${data?.items.length ?? 0})` : `Mes Campagnes (${data?.items.length ?? 0})`}
        </h3>
        {loading ? (
          <p className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">…</p>
        ) : (data?.items.length ?? 0) === 0 ? (
          <p className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'No campaigns yet.' : 'Aucune campagne soumise.'}
          </p>
        ) : (
          <div className="space-y-2">
            {data!.items.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">{c.name}</p>
                  <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {c.slotKey} · ${c.budgetUsd} · {c.impressionsCount} imp · {c.clicksCount} clics
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                    c.status === 'active'
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : c.status === 'pending'
                        ? 'bg-[#FEF3C7] text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]'
                        : c.status === 'rejected'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-[#E2E7DC] text-[#4B5B53] dark:bg-[#223D32] dark:text-[#8FA49A]'
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
