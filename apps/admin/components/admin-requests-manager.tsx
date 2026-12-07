'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface AdminRequestRow {
  id: string;
  referenceCode: string;
  requestType: string;
  city: string;
  status: string;
  hasConsent: boolean;
}

const PILOT_ORGS = [
  { id: '44444444-4444-4444-8444-444444444401', name: 'Sahel Pearl Cargo (GZ)' },
  { id: '44444444-4444-4444-8444-444444444403', name: 'Kora Sourcing Foshan (FS)' },
  { id: '44444444-4444-4444-8444-444444444405', name: 'Horizon Business Suites (GZ)' },
  { id: '44444444-4444-4444-8444-444444444406', name: 'Pearl Delta Advisory (FS)' }
];

export function AdminRequestsManager() {
  const [items, setItems] = useState<AdminRequestRow[]>([]);
  const [orgs, setOrgs] = useState(PILOT_ORGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrgId, setSelectedOrgId] = useState(PILOT_ORGS[0]!.id);
  const [topupOrgId, setTopupOrgId] = useState(PILOT_ORGS[0]!.id);
  const [topupCredits, setTopupCredits] = useState('25');
  const [invoiceRef, setInvoiceRef] = useState('INV-B2B-2026-001');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, partnerRes] = await Promise.all([
        fetch('/api/admin/requests', { cache: 'no-store' }),
        fetch('/api/admin/partners', { cache: 'no-store' })
      ]);
      const reqData = (await reqRes.json().catch(() => ({}))) as { items?: AdminRequestRow[]; message?: string };
      if (!reqRes.ok) {
        setError(reqData.message ?? `Erreur HTTP ${reqRes.status} (vérifiez vos permissions).`);
        return;
      }
      setItems(reqData.items ?? []);
      if (partnerRes.ok) {
        const pData = (await partnerRes.json().catch(() => ({}))) as {
          items?: Array<{ organizationId: string; displayName: string; creditBalance: number }>;
        };
        if (Array.isArray(pData.items) && pData.items.length > 0) {
          setOrgs(
            pData.items.map((p) => ({
              id: p.organizationId,
              name: `${p.displayName} (${p.creditBalance} cr.)`
            }))
          );
        }
      }
    } catch {
      setError('Impossible de joindre /api/admin/requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAssign = async (reqId: string) => {
    const res = await fetch(`/api/admin/requests/${reqId}/assign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-assign')
      },
      body: JSON.stringify({ organizationIds: [selectedOrgId] })
    });
    const data = (await res.json()) as { message?: string };
    setToast(res.ok ? 'Partenaire affecté (max 2 vérifié) ✓' : data.message ?? 'Échec affectation.');
    if (res.ok) await load();
  };

  const handleRefund = async (reqId: string) => {
    const res = await fetch(`/api/admin/requests/${reqId}/invalidate-refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-refund')
      },
      body: JSON.stringify({ reason: 'unreachable_verified_contact' })
    });
    const data = (await res.json()) as { message?: string };
    setToast(res.ok ? 'Demande invalidée & crédits restitués ✓' : data.message ?? 'Échec remboursement.');
    if (res.ok) await load();
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/credits/topup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-topup')
      },
      body: JSON.stringify({
        organizationId: topupOrgId,
        credits: Number(topupCredits) || 10,
        externalInvoiceRef: invoiceRef
      })
    });
    const data = (await res.json()) as { balance?: number; message?: string };
    setToast(
      res.ok
        ? `Portefeuille crédité ! Nouveau solde : ${data.balance} crédits ✓`
        : data.message ?? 'Échec rechargement.'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {items.length} demande(s) qualifiée(s)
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

      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 text-xs font-semibold text-[#34D399]">
          {toast}
        </div>
      ) : null}

      {/* B2B Credit Topup Card */}
      <form
        onSubmit={handleTopup}
        className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-4"
      >
        <p className="font-extrabold text-slate-900 sm:col-span-4">
          Rechargement portefeuille B2B (facturation hors-app)
        </p>
        <select
          value={topupOrgId}
          onChange={(e) => setTopupOrgId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
        >
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          value={topupCredits}
          onChange={(e) => setTopupCredits(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2"
          placeholder="Crédits"
        />
        <input
          type="text"
          required
          value={invoiceRef}
          onChange={(e) => setInvoiceRef(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 font-mono"
          placeholder="Réf. facture B2B"
        />
        <button
          type="submit"
          className="rounded-lg bg-emerald-900 py-2 font-extrabold text-white hover:bg-emerald-800"
        >
          + Créditer
        </button>
      </form>

      {/* Requests Pipeline */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <h2 className="text-sm font-extrabold text-slate-900">
            Demandes qualifiées ({items.length})
          </h2>
          <select
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold"
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                Cible : {o.name}
              </option>
            ))}
          </select>
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-slate-500">
            Aucune demande enregistrée dans la session actuelle. Déposez-en une sur /fr/request.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-emerald-900">{r.referenceCode}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase">
                    {r.status}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">
                  {r.requestType} · {r.city} · Consentement : {r.hasConsent ? 'Oui ✓' : 'Non'}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAssign(r.id)}
                    className="rounded-lg bg-emerald-800 px-3 py-1 font-bold text-white"
                  >
                    Affecter partenaire
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRefund(r.id)}
                    className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-1 font-semibold text-[#0B1F17]"
                  >
                    Rembourser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
