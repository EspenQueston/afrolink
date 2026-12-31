'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type {
  CommercialPlan,
  PartnerCrmItem,
  PlanTier,
  SubscriptionItem
} from '@/lib/admin-commercial-store';

function idem(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

interface IncomingPlanRequest {
  id: string;
  referenceCode: string;
  planCode: 'starter' | 'verified' | 'growth' | 'business';
  status: 'pending' | 'active' | 'rejected' | 'expired';
  companyName: string;
  contactName: string;
  phoneOrWechat: string;
  email: string;
  cityCode: string;
  creditsGranted: number;
  notes: string | null;
  paymentMethod?: 'wechat_pay' | 'alipay' | 'bank_transfer' | 'free' | null;
  paymentProofUrl?: string | null;
  adminEmailTo: string;
  adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

interface IncomingTopUpRequest {
  id: string;
  referenceCode: string;
  organizationId: string;
  companyName: string;
  email: string;
  packCode: string;
  credits: number;
  amountUsd: number;
  paymentMethod: 'wechat_pay' | 'alipay';
  paymentProofUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string | null;
  createdAt: string;
}

interface PlatformPaymentConfig {
  wechatQrUrl: string | null;
  alipayQrUrl: string | null;
  wechatAccountName: string | null;
  alipayAccountName: string | null;
}

function resolveProofHref(url: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const webOrigin =
    process.env.NEXT_PUBLIC_WEB_URL?.trim() || 'http://localhost:3100';
  return `${webOrigin.replace(/\/$/, '')}${url.startsWith('/') ? url : `/${url}`}`;
}

export function AdminBillingManager() {
  const [plans, setPlans] = useState<CommercialPlan[]>([]);
  const [subs, setSubs] = useState<SubscriptionItem[]>([]);
  const [planRequests, setPlanRequests] = useState<IncomingPlanRequest[]>([]);
  const [topUpRequests, setTopUpRequests] = useState<IncomingTopUpRequest[]>([]);
  const [partners, setPartners] = useState<PartnerCrmItem[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [tier, setTier] = useState<PlanTier>('verified');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [planQueueTab, setPlanQueueTab] = useState<'pending' | 'history'>('pending');
  const [topUpQueueTab, setTopUpQueueTab] = useState<'pending' | 'history'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [wechatQrUrl, setWechatQrUrl] = useState('');
  const [alipayQrUrl, setAlipayQrUrl] = useState('');
  const [wechatAccountName, setWechatAccountName] = useState('');
  const [alipayAccountName, setAlipayAccountName] = useState('');
  const [savingQr, setSavingQr] = useState(false);
  const [uploadingQr, setUploadingQr] = useState<'wechat' | 'alipay' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, pRes, sRes, qRes, tRes] = await Promise.all([
        fetch('/api/admin/billing', { cache: 'no-store' }),
        fetch('/api/admin/partners', { cache: 'no-store' }),
        fetch('/api/admin/subscriptions', { cache: 'no-store' }),
        fetch('/api/admin/payment-config', { cache: 'no-store' }),
        fetch('/api/admin/topups', { cache: 'no-store' })
      ]);
      const bData = await bRes.json().catch(() => ({}));
      if (!bRes.ok) {
        setError(bData.message ?? `Erreur HTTP ${bRes.status} (vérifiez vos permissions facturation).`);
      } else {
        setPlans(bData.plans ?? []);
        setSubs(bData.items ?? []);
      }
      if (pRes.ok) {
        const pData = await pRes.json().catch(() => ({}));
        const list = (pData.items ?? []) as PartnerCrmItem[];
        setPartners(list);
        if (list[0] && !organizationId) setOrganizationId(list[0].organizationId);
      }
      if (sRes.ok) {
        const sData = await sRes.json().catch(() => ({}));
        setPlanRequests((sData.items ?? []) as IncomingPlanRequest[]);
      }
      if (tRes.ok) {
        const tData = (await tRes.json().catch(() => ({}))) as {
          items?: IncomingTopUpRequest[];
        };
        setTopUpRequests(tData.items ?? []);
      }
      if (qRes.ok) {
        const qData = (await qRes.json().catch(() => ({}))) as {
          config?: PlatformPaymentConfig;
        };
        if (qData.config) {
          setWechatQrUrl(qData.config.wechatQrUrl ?? '');
          setAlipayQrUrl(qData.config.alipayQrUrl ?? '');
          setWechatAccountName(qData.config.wechatAccountName ?? '');
          setAlipayAccountName(qData.config.alipayAccountName ?? '');
        }
      }
    } catch {
      setError('Impossible de joindre /api/admin/billing.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  const handleQrUpload = async (channel: 'wechat' | 'alipay', file: File) => {
    setUploadingQr(channel);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('channel', channel);
      const res = await fetch('/api/admin/payment-config/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setMsg(data.message ?? 'Échec de téléversement du QR.');
        return;
      }
      if (channel === 'wechat') setWechatQrUrl(data.url);
      else setAlipayQrUrl(data.url);
      setMsg(`QR ${channel === 'wechat' ? 'WeChat Pay' : 'Alipay'} téléversé ✓ (cliquez Enregistrer)`);
    } finally {
      setUploadingQr(null);
    }
  };

  const saveQrConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQr(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/payment-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wechatQrUrl: wechatQrUrl.trim() || null,
          alipayQrUrl: alipayQrUrl.trim() || null,
          wechatAccountName: wechatAccountName.trim() || null,
          alipayAccountName: alipayAccountName.trim() || null
        })
      });
      setMsg(res.ok ? 'QR Codes WeChat Pay & Alipay enregistrés ✓' : 'Erreur de sauvegarde QR.');
    } finally {
      setSavingQr(false);
    }
  };

  const handlePlanRequestAction = async (
    id: string,
    status: 'active' | 'rejected'
  ) => {
    setUpdatingId(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, durationDays: 30 })
      });
      if (res.ok) {
        setMsg(
          status === 'active'
            ? 'Plan B2B activé (30 jours) et crédits attribués ✓'
            : 'Demande de plan refusée.'
        );
        await load();
      } else {
        const d = await res.json().catch(() => ({}));
        setMsg(d?.message ?? 'Erreur lors de la mise à jour du plan.');
      }
    } finally {
      setUpdatingId(null);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) return;
    setBusy(true);
    setMsg(null);
    const now = new Date();
    const start = now.toISOString().slice(0, 10);
    const end = new Date(now.getTime() + 30 * 86400 * 1000).toISOString().slice(0, 10);
    const res = await fetch('/api/admin/billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('sub-create') },
      body: JSON.stringify({
        organizationId,
        tier,
        periodStart: start,
        periodEnd: end,
        externalInvoiceRef: invoiceRef.trim() || null,
        grantIncludedCredits: true
      })
    });
    setBusy(false);
    if (res.ok) {
      setInvoiceRef('');
      setMsg('Abonnement B2B enregistré et crédits mensuels inclus crédités.');
      await load();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg(d?.message ?? 'Erreur lors de la création.');
    }
  };

  const reviewTopUp = async (id: string, action: 'approve' | 'reject') => {
    setUpdatingId(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/topups/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; newBalance?: number };
      if (!res.ok) {
        setMsg(data.message ?? 'Action refused.');
        return;
      }
      setMsg(
        action === 'approve'
          ? `Top-Up approved ✓ New balance: ${data.newBalance ?? '—'} credits.`
          : 'Top-Up rejected.'
      );
      await load();
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {subs.length} active plan(s) · {planRequests.filter((r) => r.status === 'pending').length} plan request(s) · {topUpRequests.filter((t) => t.status === 'pending').length} top-up(s) pending
        </p>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Chargement…' : 'Actualiser'}
        </button>
      </div>
      {error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {/* Credit Top-Up Requests Queue (3 / 5 / 10 / 15 credits) */}
      <div className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        {(() => {
          const pendingTopUps = topUpRequests.filter((t) => t.status === 'pending');
          const historyTopUps = topUpRequests.filter((t) => t.status !== 'pending');
          const visibleTopUps = topUpQueueTab === 'pending' ? pendingTopUps : historyTopUps;
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                  Credit Top-Up Requests ({pendingTopUps.length})
                </h2>
                <div className="flex items-center gap-1 rounded-xl bg-[#F3F5EE] p-1 text-[11px] font-extrabold dark:bg-[#091812]">
                  <button
                    type="button"
                    onClick={() => setTopUpQueueTab('pending')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      topUpQueueTab === 'pending'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
                    }`}
                  >
                    Pending ({pendingTopUps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopUpQueueTab('history')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      topUpQueueTab === 'history'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
                    }`}
                  >
                    History ({historyTopUps.length})
                  </button>
                </div>
              </div>

              {visibleTopUps.length === 0 ? (
                <p className="py-1.5 text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                  {topUpQueueTab === 'pending'
                    ? 'No pending credit top-up requests.'
                    : 'No processed credit top-ups yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {visibleTopUps.map((tu) => (
                    <div
                      key={tu.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 text-xs dark:border-[#223D32] dark:bg-[#091812]"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#064E3B] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#F59E0B]">
                            {tu.referenceCode}
                          </span>
                          <span className="font-black text-[#0B1F17] dark:text-white">
                            +{tu.credits} credits
                          </span>
                          <span className="font-bold text-[#064E3B] dark:text-[#34D399]">
                            ({tu.companyName})
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              tu.status === 'pending'
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : tu.status === 'approved'
                                  ? 'bg-[#064E3B] text-white'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {tu.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                          {tu.email} · {tu.paymentMethod === 'alipay' ? 'Alipay' : 'WeChat Pay'} · ${tu.amountUsd} · {tu.createdAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {tu.paymentProofUrl ? (
                          <a
                            href={resolveProofHref(tu.paymentProofUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#34D399]"
                          >
                            Proof ↗
                          </a>
                        ) : null}
                        {tu.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              disabled={updatingId === tu.id}
                              onClick={() => void reviewTopUp(tu.id, 'approve')}
                              className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
                            >
                              Approve (+{tu.credits} cr.)
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === tu.id}
                              onClick={() => void reviewTopUp(tu.id, 'reject')}
                              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:bg-[#0D2119]"
                            >
                              Reject
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Platform WeChat Pay & Alipay QR Config */}
      <form
        onSubmit={saveQrConfig}
        className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
            QR Codes Paiement (WeChat Pay &amp; Alipay)
          </h2>
          <button
            type="submit"
            disabled={savingQr}
            className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
          >
            {savingQr ? 'Enregistrement…' : 'Enregistrer les QR'}
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]">
                WeChat Pay QR
              </span>
              <label className="cursor-pointer rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-bold text-white">
                {uploadingQr === 'wechat' ? '…' : 'Importer image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleQrUpload('wechat', f);
                  }}
                />
              </label>
            </div>
            <input
              type="text"
              value={wechatAccountName}
              onChange={(e) => setWechatAccountName(e.target.value)}
              placeholder="Nom du compte WeChat Pay (ex: AfroLink Co.)"
              className="w-full rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-xs dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            <input
              type="text"
              value={wechatQrUrl}
              onChange={(e) => setWechatQrUrl(e.target.value)}
              placeholder="URL image QR WeChat Pay"
              className="w-full rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            {wechatQrUrl ? (
              <img
                src={resolveProofHref(wechatQrUrl)}
                alt="WeChat Pay QR"
                className="h-24 w-24 rounded-lg border border-[#E2E7DC] bg-white object-contain p-1"
              />
            ) : null}
          </div>

          <div className="space-y-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]">
                Alipay QR
              </span>
              <label className="cursor-pointer rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-bold text-white">
                {uploadingQr === 'alipay' ? '…' : 'Importer image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleQrUpload('alipay', f);
                  }}
                />
              </label>
            </div>
            <input
              type="text"
              value={alipayAccountName}
              onChange={(e) => setAlipayAccountName(e.target.value)}
              placeholder="Nom du compte Alipay (ex: AfroLink Co.)"
              className="w-full rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-xs dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            <input
              type="text"
              value={alipayQrUrl}
              onChange={(e) => setAlipayQrUrl(e.target.value)}
              placeholder="URL image QR Alipay"
              className="w-full rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            {alipayQrUrl ? (
              <img
                src={resolveProofHref(alipayQrUrl)}
                alt="Alipay QR"
                className="h-24 w-24 rounded-lg border border-[#E2E7DC] bg-white object-contain p-1"
              />
            ) : null}
          </div>
        </div>
      </form>

      {/* Incoming Partner Plan Requests (from /partner/join & Mobile) */}
      <section className="rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        {(() => {
          const pendingPlans = planRequests.filter((r) => r.status === 'pending');
          const historyPlans = planRequests.filter((r) => r.status !== 'pending');
          const visiblePlans = planQueueTab === 'pending' ? pendingPlans : historyPlans;
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                  Demandes d’activation Plans B2B ({pendingPlans.length})
                </h2>
                <div className="flex items-center gap-1 rounded-xl bg-[#F3F5EE] p-1 text-[11px] font-extrabold dark:bg-[#091812]">
                  <button
                    type="button"
                    onClick={() => setPlanQueueTab('pending')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      planQueueTab === 'pending'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
                    }`}
                  >
                    Pending ({pendingPlans.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanQueueTab('history')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      planQueueTab === 'history'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
                    }`}
                  >
                    History ({historyPlans.length})
                  </button>
                </div>
              </div>
              {visiblePlans.length === 0 ? (
                <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                  {planQueueTab === 'pending'
                    ? 'Aucune demande en attente — les plans activés apparaissent automatiquement dans le tableau ci-dessous.'
                    : 'Aucun historique de demande traitée.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {visiblePlans.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#091812]"
                    >
                      <div className="min-w-0 space-y-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#F59E0B]">
                            {req.planCode}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-[#5F6E66]">
                            {req.referenceCode}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              req.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : req.status === 'rejected'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {req.status}
                          </span>
                          <span className="text-[10px] text-[#5F6E66]">
                            Email ({req.adminEmailTo}): {req.adminEmailStatus === 'sent' ? '✓ Sent' : 'Logged'}
                          </span>
                          {req.paymentMethod && req.paymentMethod !== 'free' ? (
                            <span className="rounded-full bg-[#F59E0B]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#92400E] dark:text-[#F59E0B]">
                              {req.paymentMethod === 'wechat_pay'
                                ? 'WeChat Pay'
                                : req.paymentMethod === 'alipay'
                                  ? 'Alipay'
                                  : req.paymentMethod}
                            </span>
                          ) : null}
                          {req.paymentProofUrl ? (
                            <a
                              href={resolveProofHref(req.paymentProofUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-[#053F30]"
                            >
                              Voir la preuve ↗
                            </a>
                          ) : null}
                        </div>
                        <p className="font-black text-[#0B1F17] dark:text-white">
                          {req.companyName} · <span className="font-semibold">{req.contactName}</span>
                        </p>
                        <p className="text-[11px] text-[#5F6E66] dark:text-[#9EB3A9]">
                          {req.phoneOrWechat} · {req.email} · {req.cityCode}
                          {req.creditsGranted > 0 ? ` · +${req.creditsGranted} cr.` : ''}
                        </p>
                        {req.notes ? (
                          <p className="text-[11px] italic text-[#5F6E66]">{req.notes}</p>
                        ) : null}
                      </div>
                      {req.status === 'pending' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={updatingId === req.id}
                            onClick={() => void handlePlanRequestAction(req.id, 'active')}
                            className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30] disabled:opacity-60"
                          >
                            Activer (30j) ✓
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === req.id}
                            onClick={() => void handlePlanRequestAction(req.id, 'rejected')}
                            className="rounded-lg border border-red-300 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-60"
                          >
                            Refuser
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </>
          );
        })()}
      </section>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.tier} className="rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">{p.name}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0B1F17]">
              ${p.monthlyUsd}
              <span className="text-xs font-normal text-[#5F6E66]">/mois</span>
            </p>
            <p className="mt-1 text-xs font-bold text-[#064E3B]">
              {p.includedMonthlyCredits} crédits inclus
            </p>
            <ul className="mt-3 space-y-1 text-xs text-[#5F6E66]">
              {p.highlights.map((h) => (
                <li key={h}>· {h}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm sm:grid-cols-4">
        <select
          value={organizationId}
          onChange={(e) => setOrganizationId(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        >
          {partners.map((p) => (
            <option key={p.organizationId} value={p.organizationId}>
              {p.displayName} ({p.creditBalance} cr.)
            </option>
          ))}
        </select>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value as PlanTier)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        >
          <option value="starter">Starter ($0)</option>
          <option value="verified">Verified ($9.99 · +10 cr.)</option>
          <option value="growth">Growth ($19.99 · +25 cr.)</option>
          <option value="business">Business ($199 · +120 cr.)</option>
        </select>
        <input
          value={invoiceRef}
          onChange={(e) => setInvoiceRef(e.target.value)}
          placeholder="Réf. facture externe (ex. INV-2026-014)"
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={busy || !organizationId}
          className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#053F30] disabled:opacity-50"
        >
          {busy ? 'Enregistrement…' : 'Activer abonnement B2B'}
        </button>
      </form>

      {msg ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p> : null}

      <div className="overflow-x-auto rounded-2xl border border-[#E2E7DC] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E7DC] text-left text-xs sm:text-sm">
          <thead className="bg-[#F3F5EE] text-xs font-bold uppercase text-[#5F6E66]">
            <tr>
              <th className="px-4 py-3">Organisation</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Période</th>
              <th className="px-4 py-3">Réf. facture externe</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC]">
            {subs.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-bold text-[#0B1F17]">{s.organizationName}</td>
                <td className="px-4 py-3 font-bold uppercase text-[#064E3B]">{s.tier}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {s.periodStart} → {s.periodEnd}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{s.externalInvoiceRef ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
                    {s.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
