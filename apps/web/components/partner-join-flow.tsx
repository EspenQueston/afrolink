'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { formatCityLabel, GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import type { PublicLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { Icon, TrustBadge } from '@afrolink/ui-web';

type PlanId = 'starter' | 'verified' | 'growth' | 'business';

const TIERS = [
  {
    id: 'starter' as PlanId,
    name: 'Starter',
    badge: null,
    ctaFr: 'Activer Starter',
    ctaEn: 'Activate Starter',
    fr: ['Fiche vérifiable', 'Adresse chinoise & GPS', 'Gestion horaires'],
    en: ['Claimed profile', 'Chinese address & GPS', 'Opening hours control']
  },
  {
    id: 'verified' as PlanId,
    name: 'Verified',
    badge: 'KYB',
    ctaFr: 'Choisir Verified',
    ctaEn: 'Choose Verified',
    fr: ['Contrôle identité & site', 'Leads B2B (max 2)', 'Portefeuille crédits'],
    en: ['Identity & site check', 'Qualified leads (max 2)', 'Credit wallet access']
  },
  {
    id: 'growth' as PlanId,
    name: 'Growth',
    badge: 'Populaire',
    ctaFr: 'Choisir Growth',
    ctaEn: 'Choose Growth',
    fr: ['Priorité matching qualifié', 'Statistiques de réponse', 'Emplacements sponsorisés'],
    en: ['Priority qualified matching', 'Response analytics', 'Sponsored placements']
  },
  {
    id: 'business' as PlanId,
    name: 'Business',
    badge: 'Multi-sites',
    ctaFr: 'Demander Business',
    ctaEn: 'Request Business',
    fr: ['Multi-fiches Guangdong', 'Facturation B2B dédiée', 'Account manager'],
    en: ['Multi-branch Guangdong', 'Dedicated B2B invoicing', 'Account manager']
  }
] as const;

export function PartnerJoinFlow({ locale }: { locale: PublicLocale }) {
  const isEn = locale === 'en';
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [results, setResults] = useState<ListingPublicSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // B2B Plan subscription modal state
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phoneOrWechat, setPhoneOrWechat] = useState('');
  const [email, setEmail] = useState('');
  const [planCity, setPlanCity] = useState('guangzhou');
  const [notes, setNotes] = useState('');
  const [submittingPlan, setSubmittingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planReceipt, setPlanReceipt] = useState<{
    referenceCode: string;
    planName: string;
  } | null>(null);

  const openPlanModal = (planId: PlanId) => {
    setSelectedPlan(planId);
    setPlanError(null);
    setPlanReceipt(null);
  };

  const closePlanModal = () => {
    if (submittingPlan) return;
    setSelectedPlan(null);
    setPlanError(null);
    setPlanReceipt(null);
  };

  const handlePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setSubmittingPlan(true);
    setPlanError(null);
    try {
      const res = await fetch('/api/v1/partner/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCode: selectedPlan,
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          phoneOrWechat: phoneOrWechat.trim(),
          email: email.trim(),
          cityCode: planCity,
          notes: notes.trim() || undefined
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceCode?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setPlanError(
          data.message ??
            (isEn ? 'Please check all required fields.' : 'Veuillez vérifier les champs requis.')
        );
        return;
      }
      const tierObj = TIERS.find((t) => t.id === selectedPlan);
      setPlanReceipt({
        referenceCode: data.referenceCode ?? 'AF-PLAN',
        planName: tierObj?.name ?? selectedPlan
      });
      setCompanyName('');
      setContactName('');
      setPhoneOrWechat('');
      setEmail('');
      setNotes('');
    } catch {
      setPlanError(isEn ? 'Network error. Please retry.' : 'Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmittingPlan(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ locale, limit: '8' });
        if (query.trim()) qs.set('q', query.trim());
        if (city) qs.set('city', city);
        const res = await fetch(`/api/v1/catalog/listings?${qs.toString()}`, {
          cache: 'no-store',
          signal: controller.signal
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: ListingPublicSummary[] };
        setResults(data.items ?? []);
      } catch {
        // ignore abort
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, city, locale]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-[#064E3B] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-[#F59E0B]">
              <Icon name="check" className="h-3.5 w-3.5" />
              <span>Guangdong · 6 {isEn ? 'cities' : 'villes'} · KYB B2B</span>
            </span>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isEn ? 'Become an AfroLink Verified Partner' : 'Devenez Partenaire Vérifié AfroLink'}
            </h1>
            <p className="text-xs text-white/80 sm:text-sm">
              {isEn
                ? 'Receive pre-qualified African buyer requests (max 2 partners per lead), build KYB trust, and track every deal.'
                : 'Recevez des demandes acheteurs africains qualifiées (max 2 partenaires par lead), affichez vos badges KYB et suivez votre ROI.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${locale}/partner`}
              className="rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24]"
            >
              {isEn ? 'Open Partner Hub →' : 'Accéder à l’Espace Partenaire →'}
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Official Tiers (§5.10) */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((tier) => (
          <div
            key={tier.id}
            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
              tier.id === 'growth'
                ? 'border-[#F59E0B] border-t-[3px] bg-[#FFFBEB]/60 dark:bg-amber-950/20'
                : 'border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#0B1F17] dark:text-white">{tier.name}</h2>
                {tier.badge ? (
                  <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
                    {tier.badge}
                  </span>
                ) : null}
              </div>
              <ul className="mt-3 space-y-2 text-xs text-[#4B5B53] dark:text-[#C2D1C9]">
                {(isEn ? tier.en : tier.fr).map((line) => (
                  <li key={line} className="flex items-center gap-1.5 font-semibold">
                    <Icon name="check" className="h-3.5 w-3.5 shrink-0 text-[#064E3B] dark:text-[#34D399]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-4 space-y-2.5 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
              <button
                type="button"
                onClick={() => openPlanModal(tier.id)}
                className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition ${
                  tier.id === 'growth'
                    ? 'bg-[#F59E0B] text-[#0B1F17] hover:bg-[#FBBF24]'
                    : 'bg-[#064E3B] text-white hover:bg-[#053F30]'
                }`}
              >
                {isEn ? tier.ctaEn : tier.ctaFr} →
              </button>
              <p className="text-[11px] font-bold text-[#5F6E66] dark:border-[#223D32] dark:text-[#8FA49A]">
                {isEn ? 'B2B invoicing · Zero hidden fees' : 'Facturation B2B · Sans frais cachés'}
              </p>
            </div>
          </div>
        ))}
      </section>

      {selectedPlan && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[9998] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
              onClick={closePlanModal}
            >
              <div
                className="w-full max-w-md rounded-2xl border border-[#223D32] bg-white p-5 shadow-2xl dark:bg-[#0D2119]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E2E7DC] pb-3 dark:border-[#223D32]">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                      AfroLink · Plan B2B
                    </p>
                    <h3 className="text-base font-black text-[#0B1F17] dark:text-white">
                      {TIERS.find((t) => t.id === selectedPlan)?.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closePlanModal}
                    className="rounded-lg px-2.5 py-1 text-xs font-bold text-[#5F6E66] hover:bg-black/5 dark:text-[#9EB3A9]"
                  >
                    ✕
                  </button>
                </div>

                {planReceipt ? (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 p-4 dark:bg-emerald-950/40">
                      <p className="text-sm font-black text-[#064E3B] dark:text-[#34D399]">
                        {isEn ? 'Request received ✓' : 'Demande bien reçue ✓'}
                      </p>
                      <p className="mt-1 text-xs text-[#0B1F17] dark:text-[#E2ECE6]">
                        {isEn
                          ? `Plan ${planReceipt.planName} (${planReceipt.referenceCode}). Our team will contact you to activate your plan and credits.`
                          : `Plan ${planReceipt.planName} (${planReceipt.referenceCode}). Notre équipe vous contactera pour activer votre accès et vos crédits.`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={closePlanModal}
                      className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white"
                    >
                      {isEn ? 'Done' : 'Fermer'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePlanSubmit} className="mt-4 space-y-3">
                    {planError ? (
                      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                        {planError}
                      </p>
                    ) : null}
                    <input
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={isEn ? 'Company name *' : 'Nom de l’entreprise *'}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={isEn ? 'Your name *' : 'Votre nom *'}
                        className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      />
                      <input
                        required
                        value={phoneOrWechat}
                        onChange={(e) => setPhoneOrWechat(e.target.value)}
                        placeholder={isEn ? 'WhatsApp / WeChat *' : 'WhatsApp / WeChat *'}
                        className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={isEn ? 'Business email *' : 'Email pro *'}
                        className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      />
                      <select
                        value={planCity}
                        onChange={(e) => setPlanCity(e.target.value)}
                        className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      >
                        {GUANGDONG_CITIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Activity & number of listings (optional)'
                          : 'Activité & nombre de fiches (optionnel)'
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 text-xs font-medium text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={submittingPlan}
                      className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-xs font-black text-[#0B1F17] transition hover:bg-[#FBBF24] disabled:opacity-60"
                    >
                      {submittingPlan
                        ? isEn
                          ? 'Sending…'
                          : 'Envoi en cours…'
                        : isEn
                          ? 'Send activation request'
                          : 'Envoyer la demande d’activation'}
                    </button>
                  </form>
                )}
              </div>
            </div>,
            document.body
          )
        : null}

      {/* Claim Your Business Directory Finder */}
      <section className="space-y-4 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-[#0B1F17] dark:text-white sm:text-lg">
            {isEn ? 'Claim your business listing' : 'Revendiquer votre fiche entreprise'}
          </h2>
          <span className="text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
            {isEn ? '1-click KYB claim' : 'Dossier KYB en 2 minutes'}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6E66]">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Search your company, market, hotel, freight desk…'
                  : 'Rechercher votre société, marché, hôtel, transitaire…'
              }
              className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 pl-9 pr-3 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white sm:text-sm"
            />
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <option value="">{isEn ? 'All Guangdong (6)' : 'Tout le Guangdong (6)'}</option>
            {GUANGDONG_CITIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
          {results.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 dark:border-[#223D32] dark:bg-[#091812]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <TrustBadge trustLevel={item.trustLevel} locale={locale} compact />
                  <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    {formatCityLabel(item.cityCode)}
                  </span>
                </div>
                <p className="truncate text-xs font-extrabold text-[#0B1F17] dark:text-white">
                  {item.title}
                </p>
              </div>
              <Link
                href={`/${locale}/claim/${item.slug}`}
                className="shrink-0 rounded-lg bg-[#064E3B] px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#053F30]"
              >
                {isEn ? 'Claim →' : 'Revendiquer →'}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
