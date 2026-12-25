'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CreditTopUpPackSpec, PartnerPlanSpec, PartnerPlanTier } from '@afrolink/config/billing';
import type { SupportedLocale } from '@afrolink/i18n';

interface PartnerBillingResponse {
  organizationId: string;
  walletBalance: number;
  creditPerRequest: number;
  subscription: {
    planCode: PartnerPlanTier;
    planName: string;
    monthlyUsd: number;
    includedMonthlyCredits: number;
    featuresFr: string[];
    featuresEn: string[];
    status: string;
    startedAt: string | null;
    expiresAt: string | null;
    daysRemaining: number | null;
    totalPeriodDays: number;
    progressPercent: number;
    referenceCode: string | null;
  };
  pendingPlanChange: {
    id: string;
    referenceCode: string;
    planCode: PartnerPlanTier;
    status: string;
    paymentMethod: string | null;
    createdAt: string;
  } | null;
  plans: PartnerPlanSpec[];
  topUpPacks: CreditTopUpPackSpec[];
  topUpRequests: Array<{
    id: string;
    referenceCode: string;
    credits: number;
    amountUsd: number;
    paymentMethod: 'wechat_pay' | 'alipay';
    status: 'pending' | 'approved' | 'rejected';
    createdAt: string;
  }>;
  ledger: Array<{
    id: string;
    delta: number;
    reason: string;
    externalRef: string | null;
    createdAt: string;
  }>;
  paymentConfig: {
    wechatQrUrl: string | null;
    alipayQrUrl: string | null;
    wechatAccountName: string | null;
    alipayAccountName: string | null;
  };
}

export function PartnerBillingPanel({
  locale,
  initialMode = null,
  focusTrigger = 0,
  onUpdated
}: {
  locale: SupportedLocale;
  initialMode?: 'topup' | 'upgrade' | null;
  focusTrigger?: number;
  onUpdated?: () => void;
}) {
  const isEn = locale === 'en';
  const sectionRef = useRef<HTMLDivElement | null>(null);

  const [data, setData] = useState<PartnerBillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Plan Upgrade / Downgrade modal/drawer inline state
  const [planAction, setPlanAction] = useState<'upgrade' | 'downgrade' | null>(
    initialMode === 'upgrade' ? 'upgrade' : null
  );
  const [targetPlan, setTargetPlan] = useState<PartnerPlanTier>('verified');
  const [planMethod, setPlanMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [planProofUrl, setPlanProofUrl] = useState<string | null>(null);
  const [planBusy, setPlanBusy] = useState(false);

  // Credit Top-Up state (3, 5, 10, 15)
  const [topUpOpen, setTopUpOpen] = useState(initialMode === 'topup');
  const [selectedPack, setSelectedPack] = useState<'topup_3' | 'topup_5' | 'topup_10' | 'topup_15'>('topup_5');
  const [topUpMethod, setTopUpMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [topUpProofUrl, setTopUpProofUrl] = useState<string | null>(null);
  const [topUpBusy, setTopUpBusy] = useState(false);
  const [uploadingProof, setUploadingProof] = useState<'plan' | 'topup' | null>(null);
  const [zoomQr, setZoomQr] = useState<{ url: string; name: string; channel: string } | null>(null);

  const loadBilling = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/partner/billing', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as PartnerBillingResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  useEffect(() => {
    if (initialMode === 'topup') {
      setTopUpOpen(true);
      setPlanAction(null);
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (initialMode === 'upgrade') {
      setPlanAction('upgrade');
      setTopUpOpen(false);
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [initialMode, focusTrigger]);

  const uploadPaymentProof = async (file: File, kind: 'plan' | 'topup') => {
    setUploadingProof(kind);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/v1/partner/payment-proof', { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !json.url) {
        setFeedback({
          ok: false,
          text: json.message ?? (isEn ? 'Could not upload payment proof.' : 'Échec import preuve de paiement.')
        });
        return;
      }
      if (kind === 'plan') setPlanProofUrl(json.url);
      else setTopUpProofUrl(json.url);
      setFeedback({ ok: true, text: isEn ? 'Payment proof uploaded ✓' : 'Preuve de paiement importée ✓' });
    } finally {
      setUploadingProof(null);
    }
  };

  const handlePlanChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/partner/billing/change-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetPlanCode: targetPlan,
          paymentMethod: targetPlan === 'starter' ? 'free' : planMethod,
          ...(targetPlan !== 'starter' && planProofUrl ? { paymentProofUrl: planProofUrl } : {})
        })
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: json.message ?? (isEn ? 'Plan change failed.' : 'Échec du changement de plan.') });
        return;
      }
      setFeedback({ ok: true, text: json.message ?? (isEn ? 'Plan request submitted ✓' : 'Demande enregistrée ✓') });
      setPlanAction(null);
      setPlanProofUrl(null);
      await loadBilling();
      onUpdated?.();
    } finally {
      setPlanBusy(false);
    }
  };

  const handleTopUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topUpProofUrl) {
      setFeedback({
        ok: false,
        text: isEn ? 'Please upload your WeChat Pay or Alipay receipt first.' : 'Veuillez téléverser votre preuve WeChat Pay ou Alipay.'
      });
      return;
    }
    setTopUpBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/partner/credits/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packCode: selectedPack,
          paymentMethod: topUpMethod,
          paymentProofUrl: topUpProofUrl
        })
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: json.message ?? (isEn ? 'Top-up failed.' : 'Échec du rechargement.') });
        return;
      }
      setFeedback({ ok: true, text: json.message ?? (isEn ? 'Top-up request sent ✓' : 'Demande de rechargement envoyée ✓') });
      setTopUpProofUrl(null);
      setTopUpOpen(false);
      await loadBilling();
      onUpdated?.();
    } finally {
      setTopUpBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-[#DCE5DD] bg-white p-5 text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#0D2119]">
        {isEn ? 'Loading billing & credits…' : 'Chargement facturation & crédits…'}
      </div>
    );
  }

  const sub = data.subscription;
  const currentRank = data.plans.find((p) => p.code === sub.planCode)?.rank ?? 0;
  const upgradeOptions = data.plans.filter((p) => p.rank > currentRank);
  const downgradeOptions = data.plans.filter((p) => p.rank < currentRank);
  const features = isEn ? sub.featuresEn : sub.featuresFr;

  const openPlanAction = (mode: 'upgrade' | 'downgrade') => {
    const opts = mode === 'upgrade' ? upgradeOptions : downgradeOptions;
    if (opts[0]) setTargetPlan(opts[0].code);
    setPlanProofUrl(null);
    setPlanAction((cur) => (cur === mode ? null : mode));
    setTopUpOpen(false);
  };

  const activeQr = (method: 'wechat_pay' | 'alipay') =>
    method === 'alipay'
      ? {
          url: data.paymentConfig.alipayQrUrl || '/images/payment-qr-default.jpg',
          name: data.paymentConfig.alipayAccountName || 'Zeke Zikey 孟德',
          channel: 'Alipay'
        }
      : {
          url: data.paymentConfig.wechatQrUrl || '/images/payment-qr-default.jpg',
          name: data.paymentConfig.wechatAccountName || 'Zeke Zikey 孟德',
          channel: 'WeChat Pay'
        };

  return (
    <div ref={sectionRef} className="space-y-4">
      {feedback ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold ${
            feedback.ok ? 'bg-[#064E3B] text-white' : 'bg-red-600 text-white'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-80 hover:opacity-100">
            ✕
          </button>
        </div>
      ) : null}

      {/* ── 1. SUBSCRIPTION & BILLING CARD ── */}
      <div className="rounded-2xl border border-[#DCE5DD] border-t-[3px] border-t-[#064E3B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Billing & Subscription' : 'Facturation & Abonnement'}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-[#0B1F17] dark:text-white">
                {isEn ? `Plan ${sub.planName}` : `Abonnement ${sub.planName}`}
              </h3>
              <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                {sub.status === 'active' ? (isEn ? 'Active' : 'Actif') : sub.status}
              </span>
              <span className="text-xs font-black text-[#F59E0B]">
                {sub.monthlyUsd === 0 ? (isEn ? 'Free' : 'Gratuit') : `$${sub.monthlyUsd}/mois`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {downgradeOptions.length > 0 ? (
              <button
                type="button"
                onClick={() => openPlanAction('downgrade')}
                className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-1.5 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                ↓ Downgrade
              </button>
            ) : null}
            {upgradeOptions.length > 0 ? (
              <button
                type="button"
                onClick={() => openPlanAction('upgrade')}
                className="rounded-xl bg-[#F59E0B] px-3.5 py-1.5 text-xs font-black text-[#0B1F17] transition hover:bg-[#FBBF24]"
              >
                ↑ Upgrade
              </button>
            ) : null}
          </div>
        </div>

        {/* Dates & Remaining Time Progress */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl bg-[#F3F5EE]/70 p-3 text-xs dark:bg-[#091812]">
          <div>
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Started' : 'Pris le'}
            </p>
            <p className="mt-0.5 font-extrabold text-[#0B1F17] dark:text-white">
              {sub.startedAt ? sub.startedAt.slice(0, 10) : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Ends' : 'Prend fin le'}
            </p>
            <p className="mt-0.5 font-extrabold text-[#0B1F17] dark:text-white">
              {sub.expiresAt ? sub.expiresAt.slice(0, 10) : isEn ? 'No expiry' : 'Illimité'}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Remaining' : 'Temps restant'}
            </p>
            <p className="mt-0.5 font-black text-[#064E3B] dark:text-[#34D399]">
              {sub.daysRemaining !== null
                ? isEn
                  ? `${sub.daysRemaining}d left`
                  : `${sub.daysRemaining} jours`
                : isEn
                  ? 'Pay as you go'
                  : 'À la carte'}
            </p>
          </div>
          {sub.daysRemaining !== null ? (
            <div className="col-span-3 pt-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#DCE5DD] dark:bg-[#1D352B]">
                <div
                  className="h-full rounded-full bg-[#064E3B] dark:bg-[#F59E0B]"
                  style={{ width: `${Math.max(6, 100 - sub.progressPercent)}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Included Features */}
        <ul className="mt-3.5 grid gap-1.5 sm:grid-cols-2">
          {features.map((feat) => (
            <li key={feat} className="flex items-center gap-2 text-xs font-semibold text-[#0B1F17] dark:text-[#D5E6DD]">
              <span className="text-[#064E3B] dark:text-[#34D399]">✓</span>
              <span>{feat}</span>
            </li>
          ))}
        </ul>

        {data.pendingPlanChange ? (
          <div className="mt-3 rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7]/40 px-3 py-2 text-xs font-bold text-[#92400E] dark:bg-[#F59E0B]/10 dark:text-[#F59E0B]">
            {isEn
              ? `Pending plan request: ${data.pendingPlanChange.planCode.toUpperCase()} (${data.pendingPlanChange.referenceCode})`
              : `Demande en cours : ${data.pendingPlanChange.planCode.toUpperCase()} (${data.pendingPlanChange.referenceCode})`}
          </div>
        ) : null}

        {/* Inline Upgrade / Downgrade Form */}
        {planAction ? (
          <form
            onSubmit={handlePlanChange}
            className="mt-4 space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 text-xs dark:border-[#223D32] dark:bg-[#091812]"
          >
            <div className="flex items-center justify-between">
              <p className="font-black text-[#0B1F17] dark:text-white">
                {planAction === 'upgrade'
                  ? isEn ? 'Upgrade Subscription' : 'Passer à un abonnement supérieur'
                  : isEn ? 'Downgrade Subscription' : 'Revenir à un abonnement inférieur'}
              </p>
              <button type="button" onClick={() => setPlanAction(null)} className="text-[#5F6E66] hover:text-[#0B1F17]">
                ✕
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {(planAction === 'upgrade' ? upgradeOptions : downgradeOptions).map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => setTargetPlan(p.code)}
                  className={`rounded-xl border p-3 text-left transition ${
                    targetPlan === p.code
                      ? 'border-2 border-[#064E3B] bg-white dark:border-[#F59E0B] dark:bg-[#0D2119]'
                      : 'border-[#DCE5DD] bg-white/60 dark:border-[#223D32] dark:bg-[#0D2119]/50'
                  }`}
                >
                  <p className="font-black text-[#0B1F17] dark:text-white">{p.name}</p>
                  <p className="mt-0.5 font-extrabold text-[#064E3B] dark:text-[#34D399]">
                    {p.monthlyUsd === 0 ? (isEn ? 'Free' : 'Gratuit') : `$${p.monthlyUsd}/mois`}
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {p.includedMonthlyCredits} {isEn ? 'credits / mo' : 'crédits / mois'}
                  </p>
                </button>
              ))}
            </div>

            {targetPlan !== 'starter' ? (
              <div className="space-y-3 rounded-xl border border-[#DCE5DD] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#0D2119]">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPlanMethod('wechat_pay')}
                    className={`rounded-xl px-3 py-1.5 font-extrabold ${
                      planMethod === 'wechat_pay'
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-[#DCE5DD] text-[#0B1F17] dark:border-[#223D32] dark:text-white'
                    }`}
                  >
                    WeChat Pay QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanMethod('alipay')}
                    className={`rounded-xl px-3 py-1.5 font-extrabold ${
                      planMethod === 'alipay'
                        ? 'bg-[#064E3B] text-white'
                        : 'border border-[#DCE5DD] text-[#0B1F17] dark:border-[#223D32] dark:text-white'
                    }`}
                  >
                    Alipay QR
                  </button>
                  <span className="rounded-xl border border-dashed border-[#DCE5DD] px-2.5 py-1.5 text-[10.5px] font-bold text-[#5F6E66] opacity-70 dark:border-[#223D32]">
                    {isEn ? 'Card / PayPal · Soon' : 'Carte / PayPal · Bientôt'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setZoomQr(activeQr(planMethod))}
                    title={isEn ? 'Click to enlarge QR' : 'Cliquer pour agrandir le QR'}
                    className="afl-keep-light group relative h-32 w-32 shrink-0 overflow-hidden rounded-2xl border-2 border-[#064E3B]/20 bg-white p-1.5 shadow-sm transition hover:border-[#064E3B]"
                  >
                    <img
                      src={activeQr(planMethod).url}
                      alt={activeQr(planMethod).name}
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute inset-x-1 bottom-1 rounded-md bg-[#0B1F17]/80 py-0.5 text-[9px] font-extrabold text-white opacity-0 transition group-hover:opacity-100">
                      {isEn ? 'Zoom' : 'Agrandir'}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <span className="inline-block rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                        {activeQr(planMethod).channel}
                      </span>
                      <p className="mt-1 text-xs font-black text-[#0B1F17] dark:text-white">
                        {activeQr(planMethod).name}
                      </p>
                      <p className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                        {isEn ? 'Scan QR to pay, then upload your receipt.' : 'Scannez le QR pour payer, puis importez la preuve.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]">
                        {uploadingProof === 'plan'
                          ? '…'
                          : planProofUrl
                            ? isEn ? '✓ Proof Uploaded (Replace)' : '✓ Preuve importée (Remplacer)'
                            : isEn ? 'Upload Payment Proof *' : 'Importer la preuve *'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadPaymentProof(f, 'plan');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <a
                        href={activeQr(planMethod).url}
                        download="afrolink-payment-qr.jpg"
                        className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      >
                        {isEn ? 'Save QR' : 'Enregistrer QR'}
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanAction(null)}
                className="rounded-xl border border-[#DCE5DD] px-3.5 py-2 font-bold text-[#5F6E66]"
              >
                {isEn ? 'Cancel' : 'Annuler'}
              </button>
              <button
                type="submit"
                disabled={planBusy || (targetPlan !== 'starter' && !planProofUrl)}
                className="rounded-xl bg-[#064E3B] px-4 py-2 font-extrabold text-white disabled:opacity-50"
              >
                {planBusy
                  ? '…'
                  : targetPlan === 'starter'
                    ? isEn ? 'Confirm Downgrade to Starter' : 'Confirmer le passage en Starter'
                    : isEn ? 'Submit Plan Change' : 'Envoyer la demande'}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {/* ── 2. CREDIT WALLET & TOP-UP CARD (3, 5, 10, 15 credits) ── */}
      <div className="rounded-2xl border border-[#DCE5DD] border-t-[3px] border-t-[#F59E0B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Credits Wallet · 1 Credit = $1 = 1 Request' : 'Portefeuille Crédits · 1 Crédit = $1 = 1 Demande'}
            </p>
            <p className="mt-1 text-2xl font-black text-[#064E3B] dark:text-[#34D399]">
              {data.walletBalance}{' '}
              <span className="text-xs font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'available credit(s)' : 'crédit(s) disponible(s)'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTopUpOpen((v) => !v);
              setPlanAction(null);
            }}
            className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E]"
          >
            {topUpOpen
              ? isEn ? 'Close Top-Up' : 'Fermer'
              : isEn ? '+ Top-Up Credits' : '+ Recharger des crédits'}
          </button>
        </div>

        {/* Top-Up Selector (3, 5, 10, 15) + WeChat/Alipay Proof */}
        {topUpOpen ? (
          <form
            onSubmit={handleTopUpSubmit}
            className="mt-4 space-y-3.5 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 text-xs dark:border-[#223D32] dark:bg-[#091812]"
          >
            <p className="font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Select Credit Pack' : 'Choisir un pack de crédits'}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {data.topUpPacks.map((pack) => {
                const active = selectedPack === pack.code;
                return (
                  <button
                    key={pack.code}
                    type="button"
                    onClick={() => setSelectedPack(pack.code)}
                    className={`relative rounded-xl border p-3 text-center transition ${
                      active
                        ? 'border-2 border-[#064E3B] bg-[#064E3B] text-white shadow-sm'
                        : 'border-[#DCE5DD] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white'
                    }`}
                  >
                    {pack.popular ? (
                      <span className="absolute -top-2 right-2 rounded-full bg-[#F59E0B] px-2 py-0.5 text-[9px] font-black uppercase text-[#0B1F17]">
                        Top
                      </span>
                    ) : null}
                    <p className="text-lg font-black">+{pack.credits}</p>
                    <p className={`text-[11px] font-bold ${active ? 'text-[#F59E0B]' : 'text-[#5F6E66] dark:text-[#8FA49A]'}`}>
                      {isEn ? 'credits' : 'crédits'} · ${pack.priceUsd}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Payment Methods (WeChat Pay & Alipay) + Placeholders */}
            <div className="space-y-3 rounded-xl border border-[#DCE5DD] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#0D2119]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTopUpMethod('wechat_pay')}
                  className={`rounded-xl px-3.5 py-1.5 font-extrabold ${
                    topUpMethod === 'wechat_pay'
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#DCE5DD] text-[#0B1F17] dark:border-[#223D32] dark:text-white'
                  }`}
                >
                  WeChat Pay QR
                </button>
                <button
                  type="button"
                  onClick={() => setTopUpMethod('alipay')}
                  className={`rounded-xl px-3.5 py-1.5 font-extrabold ${
                    topUpMethod === 'alipay'
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#DCE5DD] text-[#0B1F17] dark:border-[#223D32] dark:text-white'
                  }`}
                >
                  Alipay QR
                </button>
                <span className="rounded-xl border border-dashed border-[#DCE5DD] px-2.5 py-1.5 text-[10.5px] font-bold text-[#5F6E66] opacity-70 dark:border-[#223D32]">
                  {isEn ? 'Bank Card · Soon' : 'Carte bancaire · Bientôt'}
                </span>
                <span className="rounded-xl border border-dashed border-[#DCE5DD] px-2.5 py-1.5 text-[10.5px] font-bold text-[#5F6E66] opacity-70 dark:border-[#223D32]">
                  PayPal · {isEn ? 'Soon' : 'Bientôt'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setZoomQr(activeQr(topUpMethod))}
                  title={isEn ? 'Click to enlarge QR' : 'Cliquer pour agrandir le QR'}
                  className="afl-keep-light group relative h-32 w-32 shrink-0 overflow-hidden rounded-2xl border-2 border-[#064E3B]/20 bg-white p-1.5 shadow-sm transition hover:border-[#064E3B]"
                >
                  <img
                    src={activeQr(topUpMethod).url}
                    alt={activeQr(topUpMethod).name}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute inset-x-1 bottom-1 rounded-md bg-[#0B1F17]/80 py-0.5 text-[9px] font-extrabold text-white opacity-0 transition group-hover:opacity-100">
                    {isEn ? 'Zoom' : 'Agrandir'}
                  </span>
                </button>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <span className="inline-block rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                      {activeQr(topUpMethod).channel}
                    </span>
                    <p className="mt-1 text-xs font-black text-[#0B1F17] dark:text-white">
                      {activeQr(topUpMethod).name}
                    </p>
                    <p className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Scan QR to pay, then upload your receipt.' : 'Scannez le QR pour payer, puis importez la preuve.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]">
                      {uploadingProof === 'topup'
                        ? '…'
                        : topUpProofUrl
                          ? isEn ? '✓ Proof Uploaded (Replace)' : '✓ Preuve importée (Remplacer)'
                          : isEn ? 'Upload Payment Proof *' : 'Importer la preuve *'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadPaymentProof(f, 'topup');
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <a
                      href={activeQr(topUpMethod).url}
                      download="afrolink-payment-qr.jpg"
                      className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      {isEn ? 'Save QR' : 'Enregistrer QR'}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTopUpOpen(false)}
                className="rounded-xl border border-[#DCE5DD] px-3.5 py-2 font-bold text-[#5F6E66]"
              >
                {isEn ? 'Cancel' : 'Annuler'}
              </button>
              <button
                type="submit"
                disabled={topUpBusy || !topUpProofUrl}
                className="rounded-xl bg-[#064E3B] px-5 py-2 font-extrabold text-white disabled:opacity-50"
              >
                {topUpBusy
                  ? '…'
                  : isEn ? 'Submit Top-Up' : 'Envoyer le rechargement'}
              </button>
            </div>
          </form>
        ) : null}

        {/* Recent Top-Up Requests */}
        {data.topUpRequests.length > 0 ? (
          <div className="mt-4 space-y-1.5 border-t border-[#E2E7DC] pt-3 text-xs dark:border-[#223D32]">
            <p className="text-[10.5px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Recent Top-Ups' : 'Rechargements récents'}
            </p>
            {data.topUpRequests.slice(0, 4).map((tu) => (
              <div
                key={tu.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F5EE]/60 px-3 py-2 dark:bg-[#091812]"
              >
                <span className="font-bold text-[#0B1F17] dark:text-white">
                  +{tu.credits} {isEn ? 'credits' : 'crédits'} · <span className="font-mono text-[10.5px]">{tu.referenceCode}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                    tu.status === 'approved'
                      ? 'bg-[#064E3B] text-white'
                      : tu.status === 'pending'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-red-100 text-red-700'
                  }`}
                >
                  {tu.status}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Full-Size Scannable QR Lightbox */}
      {zoomQr ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomQr(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-3 rounded-3xl border border-[#DCE5DD] bg-white p-5 text-center shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-black uppercase text-[#F59E0B]">
                {zoomQr.channel}
              </span>
              <button
                type="button"
                onClick={() => setZoomQr(null)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3F5EE] text-xs font-black text-[#0B1F17] hover:bg-[#0B1F17] hover:text-white dark:bg-[#132A20] dark:text-white"
              >
                ✕
              </button>
            </div>
            <div className="afl-keep-light mx-auto flex h-64 w-64 items-center justify-center overflow-hidden rounded-2xl border border-[#DCE5DD] bg-white p-2">
              <img src={zoomQr.url} alt={zoomQr.name} className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-black text-[#0B1F17] dark:text-white">{zoomQr.name}</p>
              <p className="mt-0.5 text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Scan with WeChat or Alipay' : 'Scannez avec WeChat ou Alipay'}
              </p>
            </div>
            <a
              href={zoomQr.url}
              download="afrolink-payment-qr.jpg"
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E]"
            >
              {isEn ? 'Save QR Image' : 'Enregistrer l’image QR'}
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
