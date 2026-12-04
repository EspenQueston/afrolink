'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { CampaignItem, PartnerCrmItem } from '@/lib/admin-commercial-store';

function idem(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

export function AdminCampaignsManager() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [partners, setPartners] = useState<PartnerCrmItem[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [name, setName] = useState('');
  const [budgetUsd, setBudgetUsd] = useState('300');
  const [slotKey, setSlotKey] = useState<'search_top_card' | 'city_banner' | 'guide_sponsor'>('search_top_card');
  const [targetCityCode, setTargetCityCode] = useState<'guangzhou' | 'foshan'>('guangzhou');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, pRes] = await Promise.all([
      fetch('/api/admin/campaigns', { cache: 'no-store' }),
      fetch('/api/admin/partners', { cache: 'no-store' })
    ]);
    if (cRes.ok) {
      const cData = await cRes.json();
      setCampaigns(cData.items ?? []);
    }
    if (pRes.ok) {
      const pData = await pRes.json();
      const list = (pData.items ?? []) as PartnerCrmItem[];
      setPartners(list);
      if (list[0] && !organizationId) setOrganizationId(list[0].organizationId);
    }
  }, [organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !name.trim()) return;
    setBusy(true);
    setMsg(null);
    const now = new Date();
    const end = new Date(now.getTime() + 30 * 86400 * 1000);
    const res = await fetch('/api/admin/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('cmp-create') },
      body: JSON.stringify({
        organizationId,
        name: name.trim(),
        budgetUsd: Number(budgetUsd) || 0,
        startsAt: now.toISOString(),
        endsAt: end.toISOString(),
        slotKey,
        targetCityCode
      })
    });
    setBusy(false);
    if (res.ok) {
      setName('');
      setMsg('Campagne sponsorisée créée (libellé « Sponsorisé » distinct de la confiance).');
      await load();
    } else {
      const d = await res.json().catch(() => ({}));
      setMsg(d?.message ?? 'Erreur lors de la création.');
    }
  };

  const toggleStatus = async (c: CampaignItem) => {
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    await fetch('/api/admin/campaigns', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('cmp-patch') },
      body: JSON.stringify({ campaignId: c.id, status: nextStatus })
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={organizationId}
          onChange={(e) => setOrganizationId(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        >
          {partners.map((p) => (
            <option key={p.organizationId} value={p.organizationId}>
              {p.displayName}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nom de la campagne..."
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        />
        <select
          value={slotKey}
          onChange={(e) => setSlotKey(e.target.value as typeof slotKey)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs"
        >
          <option value="search_top_card">Top recherche</option>
          <option value="city_banner">Bannière ville</option>
          <option value="guide_sponsor">Article guide sponsorisé</option>
        </select>
        <div className="flex gap-2">
          <select
            value={targetCityCode}
            onChange={(e) => setTargetCityCode(e.target.value as 'guangzhou' | 'foshan')}
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2 py-2 text-xs"
          >
            <option value="guangzhou">Guangzhou</option>
            <option value="foshan">Foshan</option>
          </select>
          <input
            type="number"
            min="0"
            value={budgetUsd}
            onChange={(e) => setBudgetUsd(e.target.value)}
            placeholder="USD"
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2 py-2 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#053F30] disabled:opacity-50"
        >
          {busy ? 'Création…' : 'Lancer campagne'}
        </button>
      </form>

      {msg ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p> : null}

      <div className="overflow-x-auto rounded-2xl border border-[#E2E7DC] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E7DC] text-left text-xs sm:text-sm">
          <thead className="bg-[#F3F5EE] text-xs font-bold uppercase text-[#5F6E66]">
            <tr>
              <th className="px-4 py-3">Campagne</th>
              <th className="px-4 py-3">Partenaire</th>
              <th className="px-4 py-3">Emplacement / Ville</th>
              <th className="px-4 py-3">Budget</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC]">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-bold text-[#0B1F17]">{c.name}</td>
                <td className="px-4 py-3 text-xs">{c.organizationName}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {c.slotKey} · {c.targetCityCode}
                </td>
                <td className="px-4 py-3 font-mono font-bold">${c.budgetUsd}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#92400E]">
                    {c.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => void toggleStatus(c)}
                    className="rounded-lg border border-[#E2E7DC] px-2.5 py-1 text-xs font-bold hover:border-[#064E3B]"
                  >
                    {c.status === 'active' ? 'Mettre en pause' : 'Réactiver'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
