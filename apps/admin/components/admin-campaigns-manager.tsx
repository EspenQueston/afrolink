'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { CampaignItem, PartnerCrmItem } from '@/lib/admin-commercial-store';

function idem(prefix: string): string {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}`;
}

interface PlatformAnnouncementItem {
  id: string;
  titleFr: string;
  bodyFr: string;
  audience: 'all' | 'buyers' | 'partners';
  ctaHref: string | null;
  expiresAfterDays?: number;
  sendEmail: boolean;
  emailsSentCount: number;
  createdAt: string;
}

export function AdminCampaignsManager() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [partners, setPartners] = useState<PartnerCrmItem[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncementItem[]>([]);
  const [annTitleFr, setAnnTitleFr] = useState('');
  const [annBodyFr, setAnnBodyFr] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'buyers' | 'partners'>('all');
  const [annCtaHref, setAnnCtaHref] = useState('/partner/join');
  const [annExpiresDays, setAnnExpiresDays] = useState<number>(7);
  const [annSendEmail, setAnnSendEmail] = useState(true);
  const [annBusy, setAnnBusy] = useState(false);
  const [organizationId, setOrganizationId] = useState('');
  const [name, setName] = useState('');
  const [budgetUsd, setBudgetUsd] = useState('300');
  const [slotKey, setSlotKey] = useState<'search_top_card' | 'city_banner' | 'guide_sponsor'>('search_top_card');
  const [targetCityCode, setTargetCityCode] = useState<'guangzhou' | 'foshan'>('guangzhou');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [cRes, pRes, aRes] = await Promise.all([
      fetch('/api/admin/campaigns', { cache: 'no-store' }),
      fetch('/api/admin/partners', { cache: 'no-store' }),
      fetch('/api/admin/announcements', { cache: 'no-store' })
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
    if (aRes.ok) {
      const aData = await aRes.json();
      setAnnouncements((aData.items ?? []) as PlatformAnnouncementItem[]);
    }
  }, [organizationId]);

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitleFr.trim() || !annBodyFr.trim()) return;
    setAnnBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleFr: annTitleFr.trim(),
          bodyFr: annBodyFr.trim(),
          audience: annAudience,
          ctaHref: annCtaHref.trim() || null,
          expiresAfterDays: annExpiresDays,
          sendEmail: annSendEmail
        })
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setAnnTitleFr('');
        setAnnBodyFr('');
        setMsg(
          `Nouveauté publiée ✓ (${d.notifiedUsersCount ?? 0} alertes in-app, ${d.emailsSentCount ?? 0} emails Resend envoyés).`
        );
        await load();
      } else {
        setMsg(d?.message ?? 'Erreur lors de la publication.');
      }
    } finally {
      setAnnBusy(false);
    }
  };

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
      {/* Platform Updates Broadcaster (In-App Entry Toast + Bell + Resend Email) */}
      <section className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
            Diffuser une Nouveauté Plateforme (In-App + Email)
          </h2>
          <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
            {announcements.length} publiée(s)
          </span>
        </div>
        <form onSubmit={publishAnnouncement} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input
            required
            value={annTitleFr}
            onChange={(e) => setAnnTitleFr(e.target.value)}
            placeholder="Titre nouveauté (ex: Paiement QR actif)…"
            className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
          <input
            required
            value={annBodyFr}
            onChange={(e) => setAnnBodyFr(e.target.value)}
            placeholder="Message court affiché dès l’entrée…"
            className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
          <div className="flex gap-2">
            <select
              value={annAudience}
              onChange={(e) => setAnnAudience(e.target.value as typeof annAudience)}
              className="w-1/2 rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              <option value="all">Tous</option>
              <option value="buyers">Acheteurs</option>
              <option value="partners">Partenaires</option>
            </select>
            <select
              value={annExpiresDays}
              onChange={(e) => setAnnExpiresDays(Number(e.target.value))}
              className="w-1/2 rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              <option value={3}>Actif 3j</option>
              <option value={7}>Actif 7j</option>
              <option value={14}>Actif 14j</option>
              <option value={30}>Actif 30j (max)</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <input
              value={annCtaHref}
              onChange={(e) => setAnnCtaHref(e.target.value)}
              placeholder="/partner/join"
              className="min-w-0 flex-1 rounded-xl border border-[#E2E7DC] px-2.5 py-2 font-mono text-xs dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
            <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[11px] font-bold text-[#0B1F17] dark:text-white">
              <input
                type="checkbox"
                checked={annSendEmail}
                onChange={(e) => setAnnSendEmail(e.target.checked)}
                className="accent-[#064E3B]"
              />
              Email
            </label>
            <button
              type="submit"
              disabled={annBusy || !annTitleFr.trim() || !annBodyFr.trim()}
              className="shrink-0 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
            >
              {annBusy ? 'Envoi…' : 'Publier'}
            </button>
          </div>
        </form>
        {announcements.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            {announcements.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 text-xs dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="min-w-0">
                  <span className="font-extrabold text-[#0B1F17] dark:text-white">{a.titleFr}</span>
                  <span className="ml-2 text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">{a.bodyFr}</span>
                </div>
                <span className="shrink-0 rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-bold text-[#064E3B] dark:text-[#34D399]">
                  {a.audience} · {a.expiresAfterDays ?? 7}j · {a.emailsSentCount} email(s)
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </section>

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
