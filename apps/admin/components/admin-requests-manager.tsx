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
  routingAmbiguityReason?: string | null;
  routingSuggestedOrgIds?: string[];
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
  const [routingMode, setRoutingMode] = useState<'auto_hybrid' | 'manual_only'>('auto_hybrid');
  const [modeBusy, setModeBusy] = useState(false);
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
      const [reqRes, partnerRes, modeRes] = await Promise.all([
        fetch('/api/admin/requests', { cache: 'no-store' }),
        fetch('/api/admin/partners', { cache: 'no-store' }),
        fetch('/api/admin/requests/routing-mode', { cache: 'no-store' })
      ]);
      const reqData = (await reqRes.json().catch(() => ({}))) as {
        items?: AdminRequestRow[];
        message?: string;
      };
      if (!reqRes.ok) {
        setError(reqData.message ?? `HTTP ${reqRes.status} (check sales/admin permissions).`);
        return;
      }
      setItems(reqData.items ?? []);
      if (modeRes.ok) {
        const mData = (await modeRes.json().catch(() => ({}))) as {
          mode?: 'auto_hybrid' | 'manual_only';
        };
        if (mData.mode) setRoutingMode(mData.mode);
      }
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
      setError('Unable to reach /api/admin/requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleRoutingMode = async (next: 'auto_hybrid' | 'manual_only') => {
    if (next === routingMode) return;
    setModeBusy(true);
    try {
      const res = await fetch('/api/admin/requests/routing-mode', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: next })
      });
      if (res.ok) {
        setRoutingMode(next);
        setToast(
          next === 'auto_hybrid'
            ? 'Routing mode set to Auto (Hybrid with ambiguity fallback) ✓'
            : 'Routing mode set to Manual Only ✓'
        );
      }
    } finally {
      setModeBusy(false);
    }
  };

  const handleAssign = async (reqId: string, orgIds?: string[]) => {
    const targetIds = orgIds && orgIds.length > 0 ? orgIds.slice(0, 2) : [selectedOrgId];
    const res = await fetch(`/api/admin/requests/${reqId}/assign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('adm-assign')
      },
      body: JSON.stringify({ organizationIds: targetIds })
    });
    const data = (await res.json()) as { message?: string };
    setToast(res.ok ? 'Partner assigned ✓' : data.message ?? 'Assignment failed.');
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
    setToast(res.ok ? 'Request invalidated & credits refunded ✓' : data.message ?? 'Refund failed.');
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
        ? `Wallet topped up · Balance: ${data.balance} credits ✓`
        : data.message ?? 'Topup failed.'
    );
  };

  const ambiguousCount = items.filter((i) => Boolean(i.routingAmbiguityReason)).length;

  return (
    <div className="space-y-4">
      {/* Hybrid Routing Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 text-xs dark:border-[#223D32] dark:bg-[#12271F]">
        <div>
          <p className="text-sm font-black text-[#0B1F17] dark:text-white">
            Lead Assignment Engine
          </p>
          <p className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            {items.length} request(s) · {ambiguousCount} awaiting manual review
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F3F5EE] p-1 dark:bg-[#091812]">
            <button
              type="button"
              disabled={modeBusy}
              onClick={() => void toggleRoutingMode('auto_hybrid')}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                routingMode === 'auto_hybrid'
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]'
              }`}
            >
              Auto (Hybrid)
            </button>
            <button
              type="button"
              disabled={modeBusy}
              onClick={() => void toggleRoutingMode('manual_only')}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                routingMode === 'manual_only'
                  ? 'bg-[#0B1F17] text-[#F59E0B]'
                  : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A]'
              }`}
            >
              Manual Only
            </button>
          </div>

          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1.5 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 text-xs font-semibold text-[#F59E0B]">
          {toast}
        </div>
      ) : null}

      {/* B2B Credit Topup Card */}
      <form
        onSubmit={handleTopup}
        className="grid gap-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 text-xs dark:border-[#223D32] dark:bg-[#12271F] sm:grid-cols-4"
      >
        <p className="font-extrabold text-[#0B1F17] dark:text-white sm:col-span-4">
          Partner Lead Credit Top-up
        </p>
        <select
          value={topupOrgId}
          onChange={(e) => setTopupOrgId(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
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
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          placeholder="Credits"
        />
        <input
          type="text"
          required
          value={invoiceRef}
          onChange={(e) => setInvoiceRef(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          placeholder="Invoice ref"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#064E3B] py-2 font-extrabold text-white transition hover:bg-[#053F30]"
        >
          + Add Credits
        </button>
      </form>

      {/* Requests Pipeline */}
      <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4 text-xs dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            Qualified Requests ({items.length})
          </h2>
          <select
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1.5 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                Target: {o.name}
              </option>
            ))}
          </select>
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E2E7DC] p-6 text-center text-[#5F6E66] dark:border-[#223D32] dark:text-[#8FA49A]">
            No quote requests recorded yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((r) => (
              <div
                key={r.id}
                className={`rounded-2xl border p-3.5 ${
                  r.routingAmbiguityReason
                    ? 'border-[#F59E0B] bg-[#FEF3C7]/25 dark:border-[#F59E0B]/60 dark:bg-[#F59E0B]/10'
                    : 'border-[#E2E7DC] bg-[#F3F5EE]/40 dark:border-[#223D32] dark:bg-[#091812]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-[#064E3B] dark:text-[#34D399]">
                    {r.referenceCode}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {r.routingAmbiguityReason ? (
                      <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-black text-[#0B1F17]">
                        MANUAL REVIEW
                      </span>
                    ) : null}
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B1F17] dark:bg-[#12271F] dark:text-white">
                      {r.status}
                    </span>
                  </div>
                </div>
                <p className="mt-1 font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {r.requestType} · {r.city} · Consent: {r.hasConsent ? 'Yes ✓' : 'No'}
                </p>
                {r.routingAmbiguityReason ? (
                  <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] font-bold text-[#92400E] dark:bg-[#0B1F17]/70 dark:text-[#F59E0B]">
                    ⚠ {r.routingAmbiguityReason}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.routingSuggestedOrgIds && r.routingSuggestedOrgIds.length > 0 && r.status !== 'matched' ? (
                    <button
                      type="button"
                      onClick={() => void handleAssign(r.id, r.routingSuggestedOrgIds)}
                      className="rounded-lg bg-[#064E3B] px-3 py-1 font-bold text-white transition hover:bg-[#053F30]"
                    >
                      Assign Suggested ({Math.min(2, r.routingSuggestedOrgIds.length)})
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleAssign(r.id)}
                    className="rounded-lg border border-[#064E3B] px-3 py-1 font-bold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:text-[#34D399]"
                  >
                    Assign Target
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRefund(r.id)}
                    className="rounded-lg border border-[#E2E7DC] bg-white px-3 py-1 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    Refund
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
