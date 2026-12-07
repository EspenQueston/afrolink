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

export function AdminBillingManager() {
  const [plans, setPlans] = useState<CommercialPlan[]>([]);
  const [subs, setSubs] = useState<SubscriptionItem[]>([]);
  const [partners, setPartners] = useState<PartnerCrmItem[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [tier, setTier] = useState<PlanTier>('verified');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, pRes] = await Promise.all([
        fetch('/api/admin/billing', { cache: 'no-store' }),
        fetch('/api/admin/partners', { cache: 'no-store' })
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
    } catch {
      setError('Impossible de joindre /api/admin/billing.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {subs.length} abonnement(s) B2B actif(s)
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
          <option value="verified">Verified ($79 · +15 cr.)</option>
          <option value="growth">Growth ($199 · +45 cr.)</option>
          <option value="business">Business ($399 · +120 cr.)</option>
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
