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
  const [bidCpcUsd, setBidCpcUsd] = useState('0.40');
  const [dailyFrequencyCap, setDailyFrequencyCap] = useState('3');
  const [slotKey, setSlotKey] = useState<'search_top_card' | 'city_banner' | 'guide_sponsor'>('search_top_card');
  const [targetCityCode, setTargetCityCode] = useState<string>('guangzhou');
  const [targetCategoryKey, setTargetCategoryKey] = useState<string>('');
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
        budgetUsd: Number(budgetUsd) || 50,
        bidCpcUsd: Number(bidCpcUsd) || 0.35,
        dailyFrequencyCap: Number(dailyFrequencyCap) || 3,
        startsAt: now.toISOString(),
        endsAt: end.toISOString(),
        slotKey,
        targetCityCode: targetCityCode || null,
        targetCategoryKey: targetCategoryKey || null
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

  const setCampaignStatus = async (c: CampaignItem, nextStatus: CampaignItem['status']) => {
    await fetch('/api/admin/campaigns', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem('cmp-patch') },
      body: JSON.stringify({ campaignId: c.id, status: nextStatus })
    });
    setMsg(
      nextStatus === 'active'
        ? `Campagne « ${c.name} » approuvée et activée ✓`
        : nextStatus === 'rejected'
          ? `Campagne « ${c.name} » refusée.`
          : `Statut mis à jour (${nextStatus}).`
    );
    await load();
  };

  const toggleStatus = async (c: CampaignItem) => {
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    await setCampaignStatus(c, nextStatus);
  };

  const pendingPartnerCampaigns = campaigns.filter((c) => c.status === 'pending');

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

      {/* Pending Partner Campaign Requests — 1-click Approve & Launch or Reject */}
      {pendingPartnerCampaigns.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-[#F59E0B] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#F59E0B]/60 dark:bg-[#0D2119]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              Partner Campaign Requests ({pendingPartnerCampaigns.length})
            </h2>
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-black uppercase text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
              1-Click Review
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {pendingPartnerCampaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-black text-white">
                      {c.usesPlanSlot ? 'Plan Slot Included' : (c.paymentMethod ?? 'Paid').toUpperCase()}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#0B1F17] dark:text-white">
                      {c.organizationName}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">{c.name}</p>
                  <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                    {c.slotKey} · {c.targetCityCode ?? 'All'} · ${c.budgetUsd} · CPC ${c.bidCpcUsd}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.paymentProofUrl ? (
                    <a
                      href={c.paymentProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#064E3B]/30 bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#064E3B] dark:bg-[#12271F] dark:text-[#34D399]"
                    >
                      Proof ↗
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void setCampaignStatus(c, 'active')}
                    className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-black text-white transition hover:bg-[#053D2E]"
                  >
                    Approve & Launch
                  </button>
                  <button
                    type="button"
                    onClick={() => void setCampaignStatus(c, 'rejected')}
                    className="rounded-lg border border-red-300 px-2.5 py-1.5 text-[11px] font-bold text-red-600 dark:border-red-900 dark:text-red-400"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <form onSubmit={submit} className="grid gap-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:grid-cols-2 lg:grid-cols-4">
        <select
          value={organizationId}
          onChange={(e) => setOrganizationId(e.target.value)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs font-semibold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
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
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
        <select
          value={slotKey}
          onChange={(e) => setSlotKey(e.target.value as typeof slotKey)}
          className="rounded-xl border border-[#E2E7DC] px-3 py-2 text-xs font-semibold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="search_top_card">Top recherche (AdRank)</option>
          <option value="city_banner">Bannière ville</option>
          <option value="guide_sponsor">Article guide sponsorisé</option>
        </select>
        <div className="flex gap-2">
          <select
            value={targetCityCode}
            onChange={(e) => setTargetCityCode(e.target.value)}
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2 py-2 text-xs font-semibold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <option value="">Toutes villes</option>
            <option value="guangzhou">Guangzhou</option>
            <option value="foshan">Foshan</option>
            <option value="shenzhen">Shenzhen</option>
            <option value="dongguan">Dongguan</option>
            <option value="zhongshan">Zhongshan</option>
            <option value="zhaoqing">Zhaoqing</option>
          </select>
          <select
            value={targetCategoryKey}
            onChange={(e) => setTargetCategoryKey(e.target.value)}
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2 py-2 text-xs font-semibold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <option value="">Toutes cat.</option>
            <option value="freight">Fret / Cargo</option>
            <option value="sourcing">Sourcing</option>
            <option value="interpreters">Interprètes</option>
            <option value="markets">Marchés</option>
            <option value="hotels">Hôtels</option>
            <option value="restaurants">Restaurants</option>
            <option value="offices">Bureaux</option>
          </select>
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            min="5"
            value={budgetUsd}
            onChange={(e) => setBudgetUsd(e.target.value)}
            placeholder="Budget $"
            title="Budget total (USD)"
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-xs font-mono dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
          <input
            type="number"
            min="0.05"
            max="20"
            step="0.05"
            value={bidCpcUsd}
            onChange={(e) => setBidCpcUsd(e.target.value)}
            placeholder="CPC $"
            title="Enchère max CPC (USD)"
            className="w-1/2 rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-xs font-mono dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dailyFrequencyCap}
            onChange={(e) => setDailyFrequencyCap(e.target.value)}
            title="Plafond de répétition / 24h"
            className="flex-1 rounded-xl border border-[#E2E7DC] px-2.5 py-2 text-xs font-semibold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <option value="2">Cap 2/24h</option>
            <option value="3">Cap 3/24h</option>
            <option value="5">Cap 5/24h</option>
          </select>
        </div>
        <div className="sm:col-span-2 flex items-center justify-end">
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="w-full rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50 sm:w-auto"
          >
            {busy ? 'Création…' : 'Lancer campagne AdRank'}
          </button>
        </div>
      </form>

      {msg ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p> : null}

      <div className="overflow-x-auto rounded-2xl border border-[#E2E7DC] bg-white shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <table className="min-w-full divide-y divide-[#E2E7DC] text-left text-xs dark:divide-[#223D32]">
          <thead className="bg-[#F3F5EE] text-[11px] font-extrabold uppercase text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]">
            <tr>
              <th className="px-4 py-3">Campagne & Partenaire</th>
              <th className="px-3 py-3">Ciblage</th>
              <th className="px-3 py-3">eCPM · pCTR · CPC</th>
              <th className="px-3 py-3">Impr / Clics</th>
              <th className="px-3 py-3">Budget & Pacing</th>
              <th className="px-3 py-3">Statut</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC] dark:divide-[#223D32]">
            {campaigns.map((c) => {
              const spentPct = c.budgetUsd > 0 ? Math.min(100, Math.round((c.spentUsd / c.budgetUsd) * 100)) : 0;
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-black text-[#0B1F17] dark:text-white">{c.name}</p>
                    <p className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">{c.organizationName}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#0B1F17] dark:text-white">
                    {c.targetCityCode ?? 'all'} · {c.targetCategoryKey ?? 'all'}
                    <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">Cap {c.dailyFrequencyCap}/24h</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px]">
                    <span className="font-black text-[#064E3B] dark:text-[#34D399]">${c.eCpmUsd.toFixed(2)}</span>
                    <span className="ml-1.5 text-[#5F6E66] dark:text-[#8FA49A]">{c.pCtrPercent}%</span>
                    <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">Bid ${c.bidCpcUsd.toFixed(2)}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#0B1F17] dark:text-white">
                    {c.impressionsCount} · <span className="font-bold">{c.clicksCount}</span>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px]">
                    <p className="font-bold text-[#0B1F17] dark:text-white">
                      ${c.spentUsd.toFixed(2)} / ${c.budgetUsd} ({spentPct}%)
                    </p>
                    <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                      Pacing ×{c.pacingFactor.toFixed(2)}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        c.status === 'active'
                          ? 'bg-[#064E3B] text-white'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleStatus(c)}
                      className="rounded-full border border-[#E2E7DC] px-3 py-1 text-[11px] font-extrabold hover:border-[#064E3B] dark:border-[#223D32] dark:text-white"
                    >
                      {c.status === 'active' ? 'Pause' : 'Activer'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
