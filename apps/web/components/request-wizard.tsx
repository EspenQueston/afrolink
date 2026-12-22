'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getSortedCountries } from '@afrolink/config/countries';
import { formatCityLabel, GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import { MAX_ALLOWED_RECIPIENTS, type RequestType } from '@afrolink/schemas';
import { Icon } from '@afrolink/ui-web';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface QuoteListItem {
  id: string;
  referenceCode: string;
  requestType: RequestType;
  city: GuangdongCityKey;
  targetDateStart?: string;
  summaryNeed?: string;
  status: string;
  createdAt: string;
}

const VERTICALS: Array<{
  key: RequestType;
  labelFr: string;
  labelEn: string;
  icon: 'freight' | 'sourcing' | 'interpreters' | 'offices' | 'hotels' | 'business_services';
}> = [
  { key: 'freight', labelFr: 'Fret & Cargo', labelEn: 'Freight & Cargo', icon: 'freight' },
  { key: 'sourcing', labelFr: 'Sourcing Usine', labelEn: 'Factory Sourcing', icon: 'sourcing' },
  { key: 'interpretation', labelFr: 'Interprète', labelEn: 'Interpreter', icon: 'interpreters' },
  { key: 'office', labelFr: 'Bureau / Entrepôt', labelEn: 'Office / Hub', icon: 'offices' },
  { key: 'accommodation', labelFr: 'Hôtels & Apparts', labelEn: 'Hotels & Apts', icon: 'hotels' },
  { key: 'business_support', labelFr: 'Conseil Société', labelEn: 'Business Support', icon: 'business_services' }
];

const VALID_CITIES = new Set<string>(GUANGDONG_CITIES.map((c) => c.code));
const VALID_TYPES = new Set<string>(VERTICALS.map((v) => v.key));

export function RequestWizard({
  locale,
  initialCity,
  initialType,
  initialPlace,
  initialUnit,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialMode,
  initialSubject
}: {
  locale: SupportedLocale;
  initialCity?: string;
  initialType?: string;
  initialPlace?: string;
  initialUnit?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: string;
  initialMode?: 'nightly' | 'monthly';
  initialSubject?: string;
}) {
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const countries = useMemo(() => getSortedCountries(locale), [locale]);

  const [tab, setTab] = useState<'new' | 'list'>('new');
  const [myQuotes, setMyQuotes] = useState<QuoteListItem[]>([]);
  const [quotesLoaded, setQuotesLoaded] = useState(false);
  const [requiresAuthForList, setRequiresAuthForList] = useState(false);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [requestType, setRequestType] = useState<RequestType>(
    initialType && VALID_TYPES.has(initialType) ? (initialType as RequestType) : 'freight'
  );
  const [city, setCity] = useState<GuangdongCityKey>(
    initialCity && VALID_CITIES.has(initialCity) ? (initialCity as GuangdongCityKey) : 'guangzhou'
  );
  const [targetDateStart, setTargetDateStart] = useState(() => {
    if (initialCheckIn) return initialCheckIn;
    const d = new Date(Date.now() + 7 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [preferredChannel, setPreferredChannel] = useState<'whatsapp' | 'wechat' | 'phone' | 'email'>('whatsapp');
  const [urgencyDays, setUrgencyDays] = useState('7');
  const [budgetMaxUsd, setBudgetMaxUsd] = useState('');
  const [summaryNeed, setSummaryNeed] = useState(() => {
    if (initialPlace && initialUnit) {
      const dates =
        initialCheckIn && initialCheckOut ? ` (${initialCheckIn} → ${initialCheckOut})` : '';
      const pax = initialGuests ? ` · ${initialGuests} pers.` : '';
      const modeLabel =
        initialMode === 'monthly'
          ? isEn
            ? ' · Monthly stay'
            : ' · Séjour mensuel'
          : '';
      return isEn
        ? `Booking request at ${initialPlace} — ${initialUnit}${dates}${pax}${modeLabel}. Please confirm availability and foreign passport registration.`
        : `Demande de réservation chez ${initialPlace} — ${initialUnit}${dates}${pax}${modeLabel}. Merci de confirmer la disponibilité et l’accueil passeport étranger.`;
    }
    if (initialPlace && initialSubject) {
      return isEn
        ? `${initialSubject} at ${initialPlace} — please confirm availability and group menu options.`
        : `${initialSubject} chez ${initialPlace} — merci de confirmer la disponibilité et les options de table/groupe.`;
    }
    return initialPlace
      ? isEn
        ? `Quote request regarding ${initialPlace} — please provide availability, timeline, and pricing.`
        : `Demande de devis concernant ${initialPlace} — merci de préciser disponibilité, délai et tarif.`
      : '';
  });

  // Vertical-specific structured fields (100% aligned with createQualifiedRequestSchema)
  // Freight
  const [destinationCountryCode, setDestinationCountryCode] = useState('SN');
  const [destinationCity, setDestinationCity] = useState('Dakar');
  const [transportMode, setTransportMode] = useState<'sea_lcl' | 'air' | 'express'>('sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('4.5');
  const [weightKg, setWeightKg] = useState('450');
  const [hasBatteriesOrLiquids, setHasBatteriesOrLiquids] = useState(false);

  // Sourcing
  const [productSector, setProductSector] = useState('Prêt-à-porter & Chaussures');
  const [estimatedPurchaseUsd, setEstimatedPurchaseUsd] = useState('15000');
  const [needsFactoryInspection, setNeedsFactoryInspection] = useState(true);
  const [needsConsolidation, setNeedsConsolidation] = useState(true);

  // Interpretation
  const [targetLanguage, setTargetLanguage] = useState<'zh-CN' | 'en' | 'fr' | 'pt'>('zh-CN');
  const [durationDays, setDurationDays] = useState('2');
  const [missionContext, setMissionContext] = useState<
    'wholesale_market' | 'factory_visit' | 'trade_fair' | 'business_negotiation'
  >('wholesale_market');

  // Office
  const [surfaceSqmMin, setSurfaceSqmMin] = useState('45');
  const [workstationsCount, setWorkstationsCount] = useState('4');
  const [durationMonths, setDurationMonths] = useState('6');
  const [needsWarehouseAttachment, setNeedsWarehouseAttachment] = useState(false);

  // Accommodation
  const [guestsCount, setGuestsCount] = useState('1');
  const [nightsCount, setNightsCount] = useState('5');
  const [preferredDistrict, setPreferredDistrict] = useState('Yuexiu / Xiaobei');

  // Business support
  const [entityStage, setEntityStage] = useState<
    'exploratory' | 'existing_foreign_company' | 'existing_hk_or_cn_entity'
  >('existing_foreign_company');
  const [declaredAdministrativeNeed, setDeclaredAdministrativeNeed] = useState<
    | 'company_registration_orientation'
    | 'accounting_tax_partner'
    | 'trade_compliance_check'
    | 'chamber_or_b2b_intro'
  >('company_registration_orientation');

  // OTP & Consent state
  const [requestId, setRequestId] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [contactValue, setContactValue] = useState('+221771234567');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('000000');
  const [maxRecipients, setMaxRecipients] = useState<1 | 2>(2);
  const [consentChecked, setConsentChecked] = useState(true);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const loadMyQuotes = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/requests', { cache: 'no-store' });
      if (res.status === 401) {
        setRequiresAuthForList(true);
        setMyQuotes([]);
        setQuotesLoaded(true);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { items?: QuoteListItem[] };
      setRequiresAuthForList(false);
      setMyQuotes(data.items ?? []);
      setQuotesLoaded(true);
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void loadMyQuotes();
  }, [loadMyQuotes]);

  const buildDetails = () => {
    switch (requestType) {
      case 'freight':
        return {
          weightKg: Math.max(1, Number(weightKg) || 100),
          volumeCbm: Math.max(0.1, Number(volumeCbm) || 1),
          destinationCountryCode: destinationCountryCode.toUpperCase().slice(0, 2) || 'SN',
          destinationCity: destinationCity.trim().length >= 2 ? destinationCity.trim() : 'Dakar',
          transportMode,
          hasBatteriesOrLiquids
        };
      case 'sourcing':
        return {
          productSector: productSector.trim().length >= 3 ? productSector.trim() : 'Wholesale Goods',
          estimatedPurchaseUsd: Math.max(500, Number(estimatedPurchaseUsd) || 5000),
          needsFactoryInspection,
          needsConsolidation
        };
      case 'interpretation':
        return {
          sourceLanguage: isEn ? 'en' : 'fr',
          targetLanguage,
          durationDays: Math.min(60, Math.max(1, Number(durationDays) || 2)),
          missionContext
        };
      case 'office':
        return {
          surfaceSqmMin: Math.max(10, Number(surfaceSqmMin) || 30),
          workstationsCount: Math.max(1, Number(workstationsCount) || 2),
          durationMonths: Math.min(60, Math.max(1, Number(durationMonths) || 6)),
          needsWarehouseAttachment
        };
      case 'accommodation':
        return {
          guestsCount: Math.min(20, Math.max(1, Number(guestsCount) || 1)),
          nightsCount: Math.min(365, Math.max(1, Number(nightsCount) || 4)),
          preferredDistrict: preferredDistrict.trim() || undefined
        };
      case 'business_support':
        return {
          entityStage,
          declaredAdministrativeNeed
        };
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const trimmedContact = contactValue.trim();
    if (!trimmedContact || trimmedContact.length < 4) {
      setError(
        preferredChannel === 'whatsapp' || preferredChannel === 'phone'
          ? isEn
            ? 'Enter your number with country code (e.g. +225…).'
            : 'Renseignez votre numéro avec l’indicatif pays (ex. +225…).'
          : preferredChannel === 'email'
            ? isEn
              ? 'Enter a valid email address.'
              : 'Renseignez votre adresse e-mail.'
            : isEn
              ? 'Enter your WeChat ID or number without country code.'
              : 'Renseignez votre WeChat ID ou numéro WeChat sans indicatif.'
      );
      return;
    }
    if (
      (preferredChannel === 'whatsapp' || preferredChannel === 'phone') &&
      !/^(?:\+|00)\d{6,}/.test(trimmedContact.replace(/[\s()-]/g, ''))
    ) {
      setError(
        isEn
          ? 'Please include your country code (e.g. +225, +221, +86).'
          : 'Ajoutez l’indicatif de votre pays devant le numéro (ex. +225, +221, +86).'
      );
      return;
    }
    if (summaryNeed.trim().length < 15) {
      setError(
        isEn
          ? 'Please describe your need in at least 15 characters.'
          : 'Décrivez votre besoin en au moins 15 caractères.'
      );
      return;
    }
    setBusy(true);
    try {
      const parsedBudgetMax = Number(budgetMaxUsd);
      const res = await fetch('/api/v1/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('req-draft')
        },
        body: JSON.stringify({
          requestType,
          city,
          targetDateStart,
          ...(Number.isFinite(parsedBudgetMax) && parsedBudgetMax > 0
            ? { budgetMaxUsd: parsedBudgetMax }
            : {}),
          preferredLanguage: isEn ? 'en' : 'fr',
          preferredChannel,
          urgencyDays: Math.min(180, Math.max(1, Number(urgencyDays) || 7)),
          summaryNeed: summaryNeed.trim(),
          details: buildDetails()
        })
      });
      const data = (await res.json()) as { id?: string; referenceCode?: string; message?: string };
      if (res.status === 401) {
        setError(
          isEn
            ? 'Sign in first to create a qualified quote request.'
            : 'Connectez-vous pour soumettre une demande de devis.'
        );
        return;
      }
      if (!res.ok || !data.id) {
        setError(
          data.message ??
            (isEn ? 'Check required fields and try again.' : 'Vérifiez les champs requis puis réessayez.')
        );
        return;
      }
      setRequestId(data.id);
      setReferenceCode(data.referenceCode ?? null);
      setStep(2);
      void loadMyQuotes();
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async () => {
    if (!requestId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/requests/${requestId}/verify-contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('otp-send')
        },
        body: JSON.stringify({ action: 'send', channel: preferredChannel, contactValue: contactValue.trim() })
      });
      const data = (await res.json()) as { challengeId?: string; devCode?: string; message?: string };
      if (!res.ok) {
        setError(data.message ?? (isEn ? 'Could not send OTP.' : 'Échec d’envoi du code.'));
        return;
      }
      setChallengeId(data.challengeId ?? null);
      if (data.devCode) setOtpCode(data.devCode);
      setInfo(
        data.devCode
          ? isEn
            ? `Verification code sent (pilot code: ${data.devCode})`
            : `Code envoyé (code pilote : ${data.devCode})`
          : isEn
            ? 'Verification code sent.'
            : 'Code de vérification envoyé.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestId) return;
    setError(null);
    setBusy(true);
    try {
      const payload = challengeId
        ? { action: 'confirm', challengeId, code: otpCode.trim() }
        : { channel: preferredChannel, contactValue: contactValue.trim(), otpCode: otpCode.trim() };

      const res = await fetch(`/api/v1/requests/${requestId}/verify-contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('otp-confirm')
        },
        body: JSON.stringify(payload)
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? (isEn ? 'Invalid OTP code.' : 'Code OTP invalide.'));
        return;
      }
      setInfo(null);
      setStep(3);
      void loadMyQuotes();
    } finally {
      setBusy(false);
    }
  };

  const handleConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestId || !consentChecked) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/requests/${requestId}/consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('req-consent')
        },
        body: JSON.stringify({
          requestId,
          maxRecipients,
          policyVersion: '2026.11',
          explicitConsentAccepted: true
        })
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? (isEn ? 'Could not save consent.' : 'Échec d’enregistrement du consentement.'));
        return;
      }
      setStep(4);
      void loadMyQuotes();
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (st: string) => {
    const key = `status_${st}` as keyof typeof dict.requests;
    return dict.requests[key] ?? st;
  };

  const inputCls =
    'mt-1 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1] sm:text-sm';

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:p-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
              {isEn ? 'B2B Quotes · Guangdong' : 'Devis B2B · Guangdong'}
            </h1>
            {referenceCode ? (
              <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
                {referenceCode}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn
              ? `6 cities · Max ${MAX_ALLOWED_RECIPIENTS} KYB partners · Masked contact`
              : `6 villes · Max ${MAX_ALLOWED_RECIPIENTS} partenaires KYB · Contact masqué`}
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#F3F5EE] p-1 dark:bg-[#091812]">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
              tab === 'new'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9]'
            }`}
          >
            {isEn ? 'New quote' : 'Nouveau devis'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('list');
              void loadMyQuotes();
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
              tab === 'list'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9]'
            }`}
          >
            <span>{isEn ? 'My quotes' : 'Mes devis'}</span>
            {myQuotes.length > 0 ? (
              <span className="rounded-full bg-[#F59E0B] px-1.5 py-0.2 text-[10px] font-black text-[#0B1F17]">
                {myQuotes.length}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {tab === 'list' ? (
        <div className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-6">
          {requiresAuthForList ? (
            <div className="space-y-3 py-4 text-center">
              <p className="text-sm font-bold text-[#0B1F17] dark:text-white">
                {isEn ? 'Sign in to track your quotes' : 'Connectez-vous pour suivre vos devis'}
              </p>
              <Link
                href={`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/request`)}`}
                className="inline-flex rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white"
              >
                {dict.nav.signIn} →
              </Link>
            </div>
          ) : !quotesLoaded ? (
            <p className="py-6 text-center text-xs text-[#5F6E66]">…</p>
          ) : myQuotes.length === 0 ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-sm font-bold text-[#0B1F17] dark:text-white">
                {isEn ? 'No quote submitted yet' : 'Aucun devis enregistré'}
              </p>
              <button
                type="button"
                onClick={() => setTab('new')}
                className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white"
              >
                {isEn ? 'Create my first quote →' : 'Créer mon premier devis →'}
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {myQuotes.map((q) => (
                <Link
                  key={q.id}
                  href={`/${locale}/requests/${q.id}`}
                  className="afl-card-interactive flex flex-col justify-between rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-[#F3F5EE]/50 p-4 dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#091812]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black text-[#064E3B] dark:text-[#34D399]">
                        {q.referenceCode}
                      </span>
                      <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400E] dark:bg-amber-950/60 dark:text-[#F59E0B]">
                        {statusLabel(q.status)}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                      {VERTICALS.find((v) => v.key === q.requestType)?.[isEn ? 'labelEn' : 'labelFr'] ?? q.requestType}{' '}
                      · {formatCityLabel(q.city)}
                    </p>
                    {q.summaryNeed ? (
                      <p className="line-clamp-2 text-xs text-[#0B1F17] dark:text-[#F3F6F1]">
                        {q.summaryNeed}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E2E7DC] pt-2 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]">
                    <span>{q.targetDateStart ?? q.createdAt.slice(0, 10)}</span>
                    <span>{isEn ? 'Open timeline →' : 'Suivi →'}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-6">
          {/* 4-step progress */}
          <ol className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold sm:text-xs">
            {[
              { n: 1, label: isEn ? '1. Scope' : '1. Besoin' },
              { n: 2, label: isEn ? '2. OTP' : '2. OTP' },
              { n: 3, label: isEn ? '3. Consent' : '3. Accord' },
              { n: 4, label: isEn ? '4. Track' : '4. Suivi' }
            ].map((s) => (
              <li
                key={s.n}
                className={`rounded-xl py-1.5 transition ${
                  step >= s.n
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F3F5EE] text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]'
                }`}
              >
                {s.label}
              </li>
            ))}
          </ol>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#B91C1C] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}{' '}
              {error.toLowerCase().includes('connect') || error.toLowerCase().includes('sign in') ? (
                <Link
                  href={`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/request`)}`}
                  className="ml-1 underline"
                >
                  {dict.nav.signIn} →
                </Link>
              ) : null}
            </div>
          ) : null}

          {info ? (
            <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-bold text-[#064E3B] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-[#34D399]">
              {info}
            </div>
          ) : null}

          {/* STEP 1 */}
          {step === 1 ? (
            <form onSubmit={handleCreateDraft} className="space-y-4 text-xs sm:text-sm">
              {/* Service Type Dropdown */}
              <div>
                <label className="text-xs font-extrabold text-[#0B1F17] dark:text-white">
                  {isEn ? 'Service type' : 'Type de service'}
                </label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as RequestType)}
                  className={inputCls}
                >
                  {VERTICALS.map((v) => (
                    <option key={v.key} value={v.key}>
                      {isEn ? v.labelEn : v.labelFr}
                    </option>
                  ))}
                </select>
              </div>

              {/* 6 Guangdong Cities + Channel */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Guangdong City' : 'Ville (Guangdong)'}
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value as GuangdongCityKey)}
                    className={inputCls}
                  >
                    {GUANGDONG_CITIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.zhName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Preferred channel' : 'Canal préféré'}
                  </label>
                  <select
                    value={preferredChannel}
                    onChange={(e) => setPreferredChannel(e.target.value as typeof preferredChannel)}
                    className={inputCls}
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="wechat">WeChat</option>
                    <option value="phone">{isEn ? 'Phone' : 'Téléphone'}</option>
                    <option value="email">E-mail</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Target start date' : 'Date souhaitée'}
                  </label>
                  <input
                    type="date"
                    required
                    value={targetDateStart}
                    onChange={(e) => setTargetDateStart(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Dynamic Channel Contact Input */}
              <div>
                <label className="text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
                  {preferredChannel === 'whatsapp'
                    ? isEn
                      ? 'WhatsApp number (include country code)'
                      : 'Numéro WhatsApp (avec indicatif pays)'
                    : preferredChannel === 'phone'
                      ? isEn
                        ? 'Phone number (include country code)'
                        : 'Numéro de téléphone (avec indicatif pays)'
                      : preferredChannel === 'email'
                        ? isEn
                          ? 'Email address'
                          : 'Adresse e-mail'
                        : isEn
                          ? 'WeChat ID or number (without country code)'
                          : 'WeChat ID ou numéro WeChat (sans indicatif)'}
                </label>
                <input
                  type={
                    preferredChannel === 'email'
                      ? 'email'
                      : preferredChannel === 'whatsapp' || preferredChannel === 'phone'
                        ? 'tel'
                        : 'text'
                  }
                  required
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  placeholder={
                    preferredChannel === 'whatsapp'
                      ? '+225 07 00 00 00 00'
                      : preferredChannel === 'phone'
                        ? '+221 77 000 00 00'
                        : preferredChannel === 'email'
                          ? 'vous@entreprise.com'
                          : isEn
                            ? 'e.g. wxid_... or 13800138000'
                            : 'ex. wxid_... ou 13800138000'
                  }
                  className={inputCls}
                />
              </div>

              {/* Dynamic Vertical-Specific Parameters */}
              <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
                {requestType === 'freight' ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="col-span-2">
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Destination country' : 'Pays de destination'}
                      </label>
                      <select
                        value={destinationCountryCode}
                        onChange={(e) => setDestinationCountryCode(e.target.value)}
                        className={inputCls}
                      >
                        {countries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {isEn ? c.nameEn : c.nameFr} ({c.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Dest. city' : 'Ville dest.'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={destinationCity}
                        onChange={(e) => setDestinationCity(e.target.value)}
                        placeholder="Dakar / Abidjan"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Mode</label>
                      <select
                        value={transportMode}
                        onChange={(e) => setTransportMode(e.target.value as typeof transportMode)}
                        className={inputCls}
                      >
                        <option value="sea_lcl">{isEn ? 'Sea LCL' : 'Maritime LCL'}</option>
                        <option value="air">{isEn ? 'Air Freight' : 'Fret Aérien'}</option>
                        <option value="express">Express</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Volume (CBM)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={volumeCbm}
                        onChange={(e) => setVolumeCbm(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Weight (kg)' : 'Poids (kg)'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <label className="col-span-2 flex items-center gap-2 pt-5 text-xs font-semibold text-[#0B1F17] dark:text-[#F3F6F1]">
                      <input
                        type="checkbox"
                        checked={hasBatteriesOrLiquids}
                        onChange={(e) => setHasBatteriesOrLiquids(e.target.checked)}
                        className="h-4 w-4 accent-[#064E3B]"
                      />
                      <span>{isEn ? 'Contains batteries / liquids' : 'Contient batteries ou liquides'}</span>
                    </label>
                  </div>
                ) : null}

                {requestType === 'sourcing' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Product sector' : 'Filière produit'}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={productSector}
                        onChange={(e) => setProductSector(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Estimated order (USD)' : 'Volume achat estimé (USD)'}
                      </label>
                      <input
                        type="number"
                        min="500"
                        value={estimatedPurchaseUsd}
                        onChange={(e) => setEstimatedPurchaseUsd(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1F17] dark:text-[#F3F6F1]">
                      <input
                        type="checkbox"
                        checked={needsFactoryInspection}
                        onChange={(e) => setNeedsFactoryInspection(e.target.checked)}
                        className="h-4 w-4 accent-[#064E3B]"
                      />
                      <span>{isEn ? 'Factory audit / QC' : 'Audit usine / Contrôle qualité'}</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1F17] dark:text-[#F3F6F1]">
                      <input
                        type="checkbox"
                        checked={needsConsolidation}
                        onChange={(e) => setNeedsConsolidation(e.target.checked)}
                        className="h-4 w-4 accent-[#064E3B]"
                      />
                      <span>{isEn ? 'Supplier consolidation' : 'Regroupement fournisseurs'}</span>
                    </label>
                  </div>
                ) : null}

                {requestType === 'interpretation' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Target language' : 'Langue cible'}
                      </label>
                      <select
                        value={targetLanguage}
                        onChange={(e) => setTargetLanguage(e.target.value as typeof targetLanguage)}
                        className={inputCls}
                      >
                        <option value="zh-CN">Chinois (中文)</option>
                        <option value="en">English</option>
                        <option value="fr">Français</option>
                        <option value="pt">Português</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Days' : 'Jours'}
                      </label>
                      <div className="mt-1 flex h-[38px] items-center justify-between rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 pl-3 pr-1.5 dark:border-[#223D32] dark:bg-[#091812]">
                        <span className="text-sm font-black text-[#0B1F17] dark:text-white">
                          {Math.max(1, parseInt(durationDays, 10) || 1)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDurationDays(String(Math.max(1, (parseInt(durationDays, 10) || 1) - 1)))
                            }
                            aria-label={isEn ? 'Decrease days' : 'Diminuer'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white text-sm font-black text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDurationDays(String(Math.min(60, (parseInt(durationDays, 10) || 1) + 1)))
                            }
                            aria-label={isEn ? 'Increase days' : 'Augmenter'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#064E3B] text-sm font-black text-white transition hover:bg-[#053F30]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Context' : 'Contexte'}
                      </label>
                      <select
                        value={missionContext}
                        onChange={(e) => setMissionContext(e.target.value as typeof missionContext)}
                        className={inputCls}
                      >
                        <option value="wholesale_market">{isEn ? 'Wholesale market' : 'Marché de gros'}</option>
                        <option value="factory_visit">{isEn ? 'Factory visit' : 'Visite usine'}</option>
                        <option value="trade_fair">{isEn ? 'Canton / Trade fair' : 'Foire / Salon'}</option>
                        <option value="business_negotiation">{isEn ? 'Negotiation' : 'Négociation B2B'}</option>
                      </select>
                    </div>
                  </div>
                ) : null}

                {requestType === 'office' ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Surface (m²)</label>
                      <input
                        type="number"
                        min="10"
                        value={surfaceSqmMin}
                        onChange={(e) => setSurfaceSqmMin(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Desks' : 'Postes'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={workstationsCount}
                        onChange={(e) => setWorkstationsCount(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Months' : 'Mois'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={durationMonths}
                        onChange={(e) => setDurationMonths(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-[#0B1F17] dark:text-[#F3F6F1]">
                      <input
                        type="checkbox"
                        checked={needsWarehouseAttachment}
                        onChange={(e) => setNeedsWarehouseAttachment(e.target.checked)}
                        className="h-4 w-4 accent-[#064E3B]"
                      />
                      <span>{isEn ? 'Storage' : 'Stockage'}</span>
                    </label>
                  </div>
                ) : null}

                {requestType === 'accommodation' ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Guests' : 'Voyageurs'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={guestsCount}
                        onChange={(e) => setGuestsCount(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Nights' : 'Nuits'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={nightsCount}
                        onChange={(e) => setNightsCount(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'District' : 'Quartier'}
                      </label>
                      <input
                        type="text"
                        value={preferredDistrict}
                        onChange={(e) => setPreferredDistrict(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                ) : null}

                {requestType === 'business_support' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Company stage' : 'Statut actuel'}
                      </label>
                      <select
                        value={entityStage}
                        onChange={(e) => setEntityStage(e.target.value as typeof entityStage)}
                        className={inputCls}
                      >
                        <option value="exploratory">{isEn ? 'Exploratory' : 'Projet en étude'}</option>
                        <option value="existing_foreign_company">
                          {isEn ? 'Existing African / foreign company' : 'Société africaine / étrangère'}
                        </option>
                        <option value="existing_hk_or_cn_entity">
                          {isEn ? 'Existing HK / China entity' : 'Entité HK / Chine existante'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                        {isEn ? 'Scope' : 'Besoin administratif'}
                      </label>
                      <select
                        value={declaredAdministrativeNeed}
                        onChange={(e) =>
                          setDeclaredAdministrativeNeed(e.target.value as typeof declaredAdministrativeNeed)
                        }
                        className={inputCls}
                      >
                        <option value="company_registration_orientation">
                          {isEn ? 'Company setup orientation' : 'Création de société (WFOE / HK)'}
                        </option>
                        <option value="accounting_tax_partner">
                          {isEn ? 'Accounting & Tax' : 'Comptabilité & Fiscalité'}
                        </option>
                        <option value="trade_compliance_check">
                          {isEn ? 'Export compliance' : 'Conformité douane / export'}
                        </option>
                        <option value="chamber_or_b2b_intro">
                          {isEn ? 'B2B Introduction' : 'Introduction institutionnelle B2B'}
                        </option>
                      </select>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Optional Budget + Urgency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Max budget (USD, optional)' : 'Budget max (USD, optionnel)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="5000"
                    value={budgetMaxUsd}
                    onChange={(e) => setBudgetMaxUsd(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Urgency (days)' : 'Délai souhaité (jours)'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={urgencyDays}
                    onChange={(e) => setUrgencyDays(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn ? 'Summary of your need (15+ chars)' : 'Résumé précis du besoin (15 car. min.)'}
                </label>
                <textarea
                  required
                  minLength={15}
                  rows={3}
                  value={summaryNeed}
                  onChange={(e) => setSummaryNeed(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Ex: Sea LCL 4.5 CBM apparel from Baiyun to Dakar with photo weighing slip…'
                      : 'Ex : Groupage maritime LCL 4.5 CBM de prêt-à-porter depuis Baiyun vers Dakar avec pesée photo…'
                  }
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] disabled:opacity-60 sm:text-sm"
              >
                {busy
                  ? isEn
                    ? 'Creating quote…'
                    : 'Création…'
                  : isEn
                    ? 'Continue to contact OTP →'
                    : 'Continuer vers la vérification contact →'}
              </button>
            </form>
          ) : null}

          {/* STEP 2: OTP */}
          {step === 2 ? (
            <form onSubmit={handleConfirmOtp} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn ? `Your ${preferredChannel} contact` : `Votre contact (${preferredChannel})`}
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    required
                    value={contactValue}
                    onChange={(e) => setContactValue(e.target.value)}
                    className="flex-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 text-xs font-medium text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white sm:text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendOtp()}
                    className="shrink-0 rounded-xl border border-[#064E3B] bg-[#ECFDF5] px-4 py-2 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#D1FAE5] dark:border-[#10B981] dark:bg-emerald-950/60 dark:text-[#34D399]"
                  >
                    {isEn ? 'Send code' : 'Envoyer code'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn ? 'Verification code (pilot: 000000)' : 'Code OTP reçu (pilote : 000000)'}
                </label>
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="000000"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#064E3B] py-3 font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-60"
              >
                {isEn ? 'Confirm contact →' : 'Confirmer mon contact →'}
              </button>
            </form>
          ) : null}

          {/* STEP 3: Explicit Consent */}
          {step === 3 ? (
            <form onSubmit={handleConsent} className="space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-4 dark:border-[#223D32] dark:bg-[#091812]">
                <p className="font-extrabold text-[#0B1F17] dark:text-white">
                  {isEn ? 'Maximum verified partner recipients' : 'Nombre maximum de partenaires vérifiés'}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxRecipients(n)}
                      className={`rounded-xl border py-2.5 text-xs font-extrabold transition ${
                        maxRecipients === n
                          ? 'border-[#064E3B] bg-[#064E3B] text-white'
                          : 'border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white'
                      }`}
                    >
                      Max {n} {isEn ? (n > 1 ? 'partners' : 'partner') : `partenaire${n > 1 ? 's' : ''}`}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#4B5B53] dark:text-[#C2D1C9]">
                <input
                  type="checkbox"
                  required
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#064E3B]"
                />
                <span>{dict.requests.consentCheckbox}</span>
              </label>

              <button
                type="submit"
                disabled={busy || !consentChecked}
                className="w-full rounded-xl bg-[#F59E0B] py-3 font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24] disabled:opacity-60"
              >
                {isEn ? 'Submit protected quote ✓' : 'Valider & transmettre le devis ✓'}
              </button>
            </form>
          ) : null}

          {/* STEP 4: Confirmation */}
          {step === 4 && requestId ? (
            <div className="space-y-4 rounded-2xl border border-emerald-200 bg-[#ECFDF5] p-5 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Quote recorded & protected' : 'Devis enregistré & protégé'}
              </p>
              <p className="font-mono text-2xl font-black text-[#0B1F17] dark:text-white">{referenceCode}</p>
              <p className="text-xs text-[#4B5B53] dark:text-[#C2D1C9]">
                {isEn
                  ? `Encrypted contact stays masked until accepted by up to ${maxRecipients} verified partner(s).`
                  : `Votre contact reste chiffré et masqué jusqu’à acceptation par ${maxRecipients} partenaire(s) vérifié(s) max.`}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Link
                  href={`/${locale}/requests/${requestId}`}
                  className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white"
                >
                  {isEn ? 'Track my quote →' : 'Suivre mon devis →'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setSummaryNeed('');
                    setRequestId(null);
                    setReferenceCode(null);
                    setChallengeId(null);
                  }}
                  className="rounded-xl border border-[#E2E7DC] bg-white px-4 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                >
                  {isEn ? 'New quote' : 'Nouveau devis'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
