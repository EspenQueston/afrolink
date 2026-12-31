'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
    monthlyUsd: 0,
    credits: 0,
    ctaFr: 'Activer Starter',
    ctaEn: 'Activate Starter',
    fr: [
      '1 fiche vérifiable (GPS, horaires, QR)',
      'Messagerie chiffrée & leads B2B',
      '0 crédit (Top-Up $1/crédit)',
      'Campagnes payantes disponibles'
    ],
    en: [
      '1 claimed listing (GPS, hours, QR)',
      'Encrypted chat & B2B leads',
      '0 credits (Top-Up $1/credit)',
      'Paid ad campaigns available'
    ]
  },
  {
    id: 'verified' as PlanId,
    name: 'Verified',
    badge: 'KYB',
    monthlyUsd: 9.99,
    credits: 10,
    ctaFr: 'Choisir Verified',
    ctaEn: 'Choose Verified',
    fr: [
      '10 crédits / mois (10 leads)',
      '⚡ File KYB prioritaire (Rang 1)',
      'Priorité Matching B2B (+6 pts)',
      '1 fiche · Campagnes dès $25'
    ],
    en: [
      '10 credits / mo (10 leads)',
      '⚡ Priority KYB queue (Rank 1)',
      'B2B Matching boost (+6 pts)',
      '1 listing · Ads from $25'
    ]
  },
  {
    id: 'growth' as PlanId,
    name: 'Growth',
    badge: 'Populaire',
    monthlyUsd: 19.99,
    credits: 25,
    ctaFr: 'Choisir Growth',
    ctaEn: 'Choose Growth',
    fr: [
      '25 crédits / mois (25 leads)',
      '1 placement sponsorisé inclus ($25 val.)',
      'Jusqu’à 3 fiches · Matching (+12 pts)',
      '⚡ File KYB prioritaire (Rang 2)'
    ],
    en: [
      '25 credits / mo (25 leads)',
      '1 included sponsored slot ($25 val.)',
      'Up to 3 listings · Matching (+12 pts)',
      '⚡ Priority KYB queue (Rank 2)'
    ]
  },
  {
    id: 'business' as PlanId,
    name: 'Business',
    badge: 'Multi-sites',
    monthlyUsd: 199,
    credits: 120,
    ctaFr: 'Demander Business',
    ctaEn: 'Request Business',
    fr: [
      '120 crédits / mois (120 leads)',
      '2 placements sponsorisés inclus ($120 val.)',
      'Fiches illimitées · Matching (+18 pts)',
      '⚡ KYB prioritaire & Account Manager'
    ],
    en: [
      '120 credits / mo (120 leads)',
      '2 included sponsored slots ($120 val.)',
      'Unlimited listings · Matching (+18 pts)',
      '⚡ Priority KYB & Account Manager'
    ]
  }
] as const;

export function PartnerJoinFlow({ locale }: { locale: PublicLocale }) {
  const router = useRouter();
  const isEn = locale === 'en';
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [results, setResults] = useState<ListingPublicSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // Active partner detection (skip redundant Starter form & auto-prefill paid upgrades)
  const [isPartnerActive, setIsPartnerActive] = useState(false);
  const [ownedListings, setOwnedListings] = useState<Array<{ id: string; slug: string; title: string; cityCode: string }>>([]);
  const [partnerPrefill, setPartnerPrefill] = useState<{
    companyName: string;
    contactName: string;
    email: string;
    phoneOrWechat: string;
  } | null>(null);

  // Horizontal carousel scroll state for mobile arrows
  const tiersTrackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const syncTierArrows = () => {
    const el = tiersTrackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    syncTierArrows();
    window.addEventListener('resize', syncTierArrows);
    return () => window.removeEventListener('resize', syncTierArrows);
  }, []);

  const scrollTiersBy = (dir: -1 | 1) => {
    const el = tiersTrackRef.current;
    if (!el) return;
    const step = Math.max(160, Math.round(el.clientWidth * 0.52));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  // B2B Plan subscription modal state
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phoneOrWechat, setPhoneOrWechat] = useState('');
  const [email, setEmail] = useState('');
  const [planCity, setPlanCity] = useState('guangzhou');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [paymentProofUrl, setPaymentProofUrl] = useState<string | null>(null);
  const [proofFileName, setProofFileName] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<{
    wechatQrUrl: string | null;
    alipayQrUrl: string | null;
    wechatAccountName: string | null;
    alipayAccountName: string | null;
  } | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planReceipt, setPlanReceipt] = useState<{
    referenceCode: string;
    planName: string;
  } | null>(null);

  useEffect(() => {
    void fetch('/api/v1/partner/payment-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.config) setPaymentConfig(d.config);
      })
      .catch(() => {});

    // Check if logged-in user is already an approved Partner
    void Promise.all([
      fetch('/api/v1/partner/listings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/v1/me', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]).then(([pData, meData]) => {
      if (pData && Array.isArray(pData.items)) {
        setIsPartnerActive(true);
        const mapped = (pData.items as Array<{ id: string; slug: string; commonName?: string | null; officialName?: string; title?: string; cityCode?: string }>).map(
          (l) => ({
            id: l.id,
            slug: l.slug,
            title: l.commonName || l.title || l.officialName || l.slug,
            cityCode: l.cityCode || 'guangzhou'
          })
        );
        setOwnedListings(mapped);
        const prof = (meData?.profile ?? meData) as { displayName?: string; email?: string; phoneE164?: string | null } | null;
        setPartnerPrefill({
          companyName: mapped[0]?.title ?? prof?.displayName ?? '',
          contactName: prof?.displayName ?? '',
          email: prof?.email ?? '',
          phoneOrWechat: prof?.phoneE164 ?? ''
        });
      }
    });
  }, []);

  const handleUploadProof = async (file: File) => {
    setUploadingProof(true);
    setPlanError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/v1/partner/payment-proof', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setPlanError(data.message ?? (isEn ? 'Proof upload failed.' : 'Échec d’envoi de la preuve.'));
        return;
      }
      setPaymentProofUrl(data.url);
      setProofFileName(file.name);
    } finally {
      setUploadingProof(false);
    }
  };

  const openPlanModal = (planId: PlanId) => {
    // Already-approved partners have Starter active automatically — send straight to Partner Hub
    if (planId === 'starter' && isPartnerActive) {
      router.push(`/${locale}/partner`);
      return;
    }
    if (partnerPrefill) {
      if (!companyName) setCompanyName(partnerPrefill.companyName);
      if (!contactName) setContactName(partnerPrefill.contactName);
      if (!email) setEmail(partnerPrefill.email);
      if (!phoneOrWechat && partnerPrefill.phoneOrWechat) {
        setPhoneOrWechat(partnerPrefill.phoneOrWechat);
      }
    }
    setSelectedPlan(planId);
    setPlanError(null);
    setPlanReceipt(null);
    setPaymentProofUrl(null);
    setProofFileName(null);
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
          notes: notes.trim() || undefined,
          paymentMethod: selectedPlan === 'starter' ? 'free' : paymentMethod,
          paymentProofUrl: selectedPlan === 'starter' ? undefined : (paymentProofUrl ?? undefined)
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
        const qs = new URLSearchParams({ locale, limit: '12', unclaimedOnly: '1' });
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
    <div className="space-y-4 sm:space-y-6">
      {/* Compact Mobile-First Hero Banner */}
      <section className="rounded-2xl bg-[#064E3B] p-4 text-white shadow-lg sm:rounded-3xl sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="max-w-xl space-y-1.5 sm:space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B] sm:px-3 sm:py-1 sm:text-[11px]">
              <Icon name="check" className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>Guangdong · 6 {isEn ? 'cities' : 'villes'} · KYB B2B</span>
            </span>
            <h1 className="text-xl font-black leading-tight tracking-tight sm:text-3xl">
              {isEn ? 'Become an AfroLink Partner' : 'Devenez Partenaire AfroLink'}
            </h1>
            <p className="text-xs leading-snug text-white/80 sm:text-sm">
              {isEn
                ? 'Verified KYB badge, qualified leads (max 2 partners), and self-service rates.'
                : 'Badge KYB vérifié, leads qualifiés (max 2 partenaires) et gestion directe de vos tarifs.'}
            </p>
          </div>
          <Link
            href={`/${locale}/partner`}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24] sm:w-auto sm:shrink-0"
          >
            {isEn ? 'Partner Hub →' : 'Espace Partenaire →'}
          </Link>
        </div>
      </section>

      {/* Active Partner Status Banner when user is already approved */}
      {isPartnerActive ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#064E3B]/25 bg-[#F3F5EE] p-3.5 dark:border-[#223D32] dark:bg-[#0D2119] sm:p-4">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-black text-[#064E3B] dark:text-[#34D399]">
              ✓ {isEn ? 'Active Partner Account (Starter included)' : 'Compte Partenaire actif (Plan Starter inclus)'}
            </p>
            {ownedListings.length > 0 ? (
              <p className="truncate text-[11px] font-semibold text-[#4B5B53] dark:text-[#C2D1C9]">
                {isEn ? 'Your listing(s): ' : 'Fiche(s) liée(s) : '}
                {ownedListings.map((l) => l.title).join(', ')}
              </p>
            ) : null}
          </div>
          <Link
            href={`/${locale}/partner`}
            className="shrink-0 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
          >
            {isEn ? 'Open Partner Hub →' : 'Ouvrir mon Espace →'}
          </Link>
        </section>
      ) : null}

      {/* 4 Official Tiers — Exact 2-Column Snap Carousel on Mobile with Left/Right Arrows */}
      <section className="space-y-2">
        <div className="flex items-center justify-between sm:hidden">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Partner Plans' : 'Plans Partenaires'}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollTiersBy(-1)}
              disabled={!canScrollLeft}
              aria-label={isEn ? 'Previous plans' : 'Plans précédents'}
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-sm font-black transition ${
                canScrollLeft
                  ? 'border-[#064E3B] bg-[#064E3B] text-white active:scale-95 dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#07140F]'
                  : 'border-[#E2E7DC] bg-white/50 text-[#9CA3AF] opacity-45 dark:border-[#223D32] dark:bg-[#0D2119]'
              }`}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollTiersBy(1)}
              disabled={!canScrollRight}
              aria-label={isEn ? 'Next plans' : 'Plans suivants'}
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-sm font-black transition ${
                canScrollRight
                  ? 'border-[#064E3B] bg-[#064E3B] text-white active:scale-95 dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#07140F]'
                  : 'border-[#E2E7DC] bg-white/50 text-[#9CA3AF] opacity-45 dark:border-[#223D32] dark:bg-[#0D2119]'
              }`}
            >
              ›
            </button>
          </div>
        </div>

        <div
          ref={tiersTrackRef}
          onScroll={syncTierArrows}
          className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth pb-1 sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible lg:grid-cols-4"
        >
          {TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`flex w-[calc(50%-4px)] shrink-0 snap-start flex-col justify-between rounded-2xl border p-2.5 shadow-sm sm:w-auto sm:p-4 ${
                tier.id === 'growth'
                  ? 'border-[#F59E0B] border-t-[3px] bg-[#FFFBEB]/60 dark:bg-amber-950/20'
                  : 'border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <h2 className="truncate text-[13px] font-black text-[#0B1F17] dark:text-white sm:text-base">{tier.name}</h2>
                  {tier.badge ? (
                    <span className="shrink-0 rounded-full bg-[#064E3B] px-1.5 py-0.5 text-[9px] font-extrabold text-[#F59E0B] sm:px-2 sm:text-[10px]">
                      {tier.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-base font-black text-[#064E3B] dark:text-[#34D399] sm:text-xl">
                  {tier.monthlyUsd === 0 ? (isEn ? 'Free' : 'Gratuit') : `$${tier.monthlyUsd}`}
                  {tier.monthlyUsd > 0 ? (
                    <span className="text-[10px] font-semibold text-[#5F6E66] dark:text-[#8FA49A] sm:text-xs">
                      /{isEn ? 'mo' : 'mois'}
                    </span>
                  ) : null}
                </p>
                <ul className="mt-2 space-y-1.5 text-[10.5px] leading-tight text-[#4B5B53] dark:text-[#C2D1C9] sm:mt-3 sm:space-y-2 sm:text-xs">
                  {(isEn ? tier.en : tier.fr).map((line) => (
                    <li key={line} className="flex items-start gap-1 font-semibold sm:items-center sm:gap-1.5">
                      <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-[#064E3B] dark:text-[#34D399] sm:mt-0 sm:h-3.5 sm:w-3.5" />
                      <span className="min-w-0">{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-3 border-t border-[#E2E7DC] pt-2 dark:border-[#223D32] sm:mt-4 sm:pt-3">
                <button
                  type="button"
                  onClick={() => openPlanModal(tier.id)}
                  className={`min-h-[36px] w-full rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition sm:min-h-[40px] sm:px-3 sm:py-2 sm:text-xs ${
                    tier.id === 'growth'
                      ? 'bg-[#F59E0B] text-[#0B1F17] hover:bg-[#FBBF24]'
                      : 'bg-[#064E3B] text-white hover:bg-[#053F30]'
                  }`}
                >
                  {tier.id === 'starter' && isPartnerActive
                    ? isEn
                      ? '✓ Active · Open Hub →'
                      : '✓ Actif · Mon Espace →'
                    : `${isEn ? tier.ctaEn : tier.ctaFr} →`}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {selectedPlan && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[9998] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-3"
              onClick={closePlanModal}
            >
              <div
                className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#223D32] bg-white p-4 pb-6 shadow-2xl dark:bg-[#0D2119] sm:rounded-2xl sm:p-5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#CBD5D1] dark:bg-[#223D32] sm:hidden" />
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
                    {selectedPlan !== 'starter' ? (
                      <div className="space-y-2.5 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPaymentMethod('wechat_pay')}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                                paymentMethod === 'wechat_pay'
                                  ? 'bg-[#064E3B] text-white'
                                  : 'bg-white text-[#0B1F17] dark:bg-[#0D2119] dark:text-[#C2D1C9]'
                              }`}
                            >
                              WeChat Pay
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaymentMethod('alipay')}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                                paymentMethod === 'alipay'
                                  ? 'bg-[#064E3B] text-white'
                                  : 'bg-white text-[#0B1F17] dark:bg-[#0D2119] dark:text-[#C2D1C9]'
                              }`}
                            >
                              Alipay
                            </button>
                          </div>
                          <span className="text-xs font-black text-[#064E3B] dark:text-[#34D399]">
                            ${TIERS.find((t) => t.id === selectedPlan)?.monthlyUsd ?? 0}/{isEn ? 'mo' : 'mois'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3.5">
                          <div className="afl-keep-light h-32 w-32 shrink-0 overflow-hidden rounded-2xl border-2 border-[#064E3B]/20 bg-white p-1.5 shadow-sm">
                            <img
                              src={
                                (paymentMethod === 'wechat_pay'
                                  ? paymentConfig?.wechatQrUrl
                                  : paymentConfig?.alipayQrUrl) || '/images/payment-qr-default.jpg'
                              }
                              alt={paymentMethod === 'wechat_pay' ? 'WeChat Pay QR' : 'Alipay QR'}
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-2">
                            <div>
                              <span className="inline-block rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                                {paymentMethod === 'wechat_pay' ? 'WeChat Pay' : 'Alipay'}
                              </span>
                              <p className="mt-1 text-xs font-black text-[#0B1F17] dark:text-white">
                                {(paymentMethod === 'wechat_pay'
                                  ? paymentConfig?.wechatAccountName
                                  : paymentConfig?.alipayAccountName) || 'Zeke Zikey 孟德'}
                              </p>
                              <p className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                                {isEn ? 'Scan QR to pay, then upload your receipt.' : 'Scannez le QR pour payer, puis joignez la preuve.'}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#053F30]">
                                {uploadingProof
                                  ? isEn
                                    ? 'Uploading…'
                                    : 'Envoi…'
                                  : paymentProofUrl
                                    ? isEn
                                      ? 'Change proof ✓'
                                      : 'Preuve jointe ✓'
                                    : isEn
                                      ? 'Upload payment proof *'
                                      : 'Joindre preuve *'}
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp,application/pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) void handleUploadProof(f);
                                  }}
                                />
                              </label>
                              <a
                                href={
                                  (paymentMethod === 'wechat_pay'
                                    ? paymentConfig?.wechatQrUrl
                                    : paymentConfig?.alipayQrUrl) || '/images/payment-qr-default.jpg'
                                }
                                download="afrolink-payment-qr.jpg"
                                className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                              >
                                {isEn ? 'Save QR' : 'Enregistrer QR'}
                              </a>
                            </div>
                            {proofFileName ? (
                              <p className="truncate text-[10px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                                ✓ {proofFileName}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : null}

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

      {/* Claim Your Business Directory Finder — Mobile-First */}
      <section className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:space-y-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-black text-[#0B1F17] dark:text-white sm:text-lg">
            {isEn ? 'Claim your listing' : 'Revendiquer votre fiche'}
          </h2>
          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399] sm:text-xs">
            {isEn ? 'KYB · 2 min' : 'KYB · 2 min'}
          </span>
        </div>

        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6E66]">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search company, hotel, freight…'
                : 'Rechercher société, hôtel, transitaire…'
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 pl-9 pr-3 text-sm font-medium text-[#0B1F17] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </div>

        {/* Single-line horizontal city filter pills (1:1 parity with Mobile App) */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setCity('')}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
              city === ''
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-[#F3F5EE]/60 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            Guangdong (6)
          </button>
          {GUANGDONG_CITIES.map((c) => {
            const active = city === c.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setCity(active ? '' : c.code)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
                  active
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#E2E7DC] bg-[#F3F5EE]/60 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>

        <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5 ${loading ? 'opacity-60' : ''}`}>
          {results.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-2.5 dark:border-[#223D32] dark:bg-[#091812] sm:p-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <TrustBadge trustLevel={item.trustLevel} locale={locale} compact />
                  <span className="truncate text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    {formatCityLabel(item.cityCode)}
                  </span>
                </div>
                <p className="line-clamp-1 text-xs font-extrabold text-[#0B1F17] dark:text-white">
                  {item.title}
                </p>
              </div>
              <Link
                href={`/${locale}/claim/${item.slug}`}
                className="shrink-0 rounded-lg bg-[#064E3B] px-2.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#053F30] sm:px-3"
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
