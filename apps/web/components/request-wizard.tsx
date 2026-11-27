'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import { MAX_ALLOWED_RECIPIENTS, type RequestType } from '@afrolink/schemas';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

const VERTICALS: Array<{ key: RequestType; labelFr: string; labelEn: string }> = [
  { key: 'freight', labelFr: 'Fret & Transit', labelEn: 'Freight & Logistics' },
  { key: 'sourcing', labelFr: 'Sourcing Usine', labelEn: 'Factory Sourcing' },
  { key: 'interpretation', labelFr: 'Interprète', labelEn: 'Interpreter' },
  { key: 'office', labelFr: 'Bureau / Salle', labelEn: 'Office / Meeting' },
  { key: 'accommodation', labelFr: 'Hébergement Pro', labelEn: 'Business Stay' },
  { key: 'business_support', labelFr: 'Conseil Société', labelEn: 'Business Support' }
];

export function RequestWizard({ locale }: { locale: SupportedLocale }) {
  const dict = getDictionary(locale);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [requestType, setRequestType] = useState<RequestType>('freight');
  const [city, setCity] = useState<'guangzhou' | 'foshan'>('guangzhou');
  const [targetDateStart, setTargetDateStart] = useState('2026-12-10');
  const [preferredChannel, setPreferredChannel] = useState<'whatsapp' | 'wechat' | 'phone' | 'email'>('whatsapp');
  const [summaryNeed, setSummaryNeed] = useState('');
  const [destinationCountry, setDestinationCountry] = useState('SN');
  const [freightMode, setFreightMode] = useState<'sea_lcl' | 'sea_fcl' | 'air'>('sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('4.5');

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

  const buildDetails = () => {
    switch (requestType) {
      case 'freight':
        return {
          mode: freightMode,
          destinationCountry: destinationCountry.toUpperCase().slice(0, 2) || 'SN',
          estimatedVolumeCbm: Number(volumeCbm) || 3,
          estimatedWeightKg: 450,
          cargoDescription: summaryNeed || 'Export merchandise'
        };
      case 'sourcing':
        return {
          productCategory: 'Apparel / Furniture / Hardware',
          targetMoq: 200,
          needsFactoryAudit: true,
          needsPreShipmentQc: true
        };
      case 'interpretation':
        return {
          sourceLanguage: locale === 'en' ? 'en' : 'fr',
          targetLanguage: 'zh-CN',
          durationDays: 2,
          missionContext: 'wholesale_market'
        };
      case 'office':
        return {
          workspaceType: 'meeting_room',
          seatsRequired: 4,
          durationUnit: 'days',
          durationCount: 3
        };
      case 'accommodation':
        return {
          guestsCount: 1,
          nightsCount: 5,
          preferredDistrict: city === 'guangzhou' ? 'yuexiu-xiaobei' : 'shunde-lecong'
        };
      case 'business_support':
        return {
          serviceScope: 'company_setup_orientation',
          companyStage: 'existing_importer'
        };
    }
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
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
          preferredLanguage: locale === 'en' ? 'en' : 'fr',
          preferredChannel,
          urgencyDays: 7,
          summaryNeed,
          details: buildDetails()
        })
      });
      const data = (await res.json()) as { id?: string; referenceCode?: string; message?: string };
      if (res.status === 401) {
        setError(
          locale === 'en'
            ? 'Please sign in first to submit a qualified request.'
            : 'Veuillez vous connecter d’abord pour déposer une demande qualifiée.'
        );
        return;
      }
      if (!res.ok || !data.id) {
        setError(data.message ?? 'Validation error — check your summary (min 20 characters).');
        return;
      }
      setRequestId(data.id);
      setReferenceCode(data.referenceCode ?? null);
      setStep(2);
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
        body: JSON.stringify({ action: 'send', channel: preferredChannel, contactValue })
      });
      const data = (await res.json()) as { challengeId?: string; devCode?: string; message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Failed to send verification code.');
        return;
      }
      setChallengeId(data.challengeId ?? null);
      setInfo(
        data.devCode
          ? `Code envoyé (pilote local : ${data.devCode})`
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
      const res = await fetch(`/api/v1/requests/${requestId}/verify-contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('otp-confirm')
        },
        body: JSON.stringify({
          action: 'confirm',
          challengeId: challengeId ?? undefined,
          code: otpCode
        })
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Code OTP invalide.');
        return;
      }
      setStep(3);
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
          maxRecipients,
          policyVersion: '2026.11',
          accepted: true
        })
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? 'Consent recording failed.');
        return;
      }
      setStep(4);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 sm:text-2xl">
            {dict.requests.ctaTitle}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            {dict.requests.maxRecipientsNotice} (max {MAX_ALLOWED_RECIPIENTS})
          </p>
        </div>
        {referenceCode ? (
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-xs font-bold text-emerald-950">
            {referenceCode}
          </span>
        ) : null}
      </div>

      {/* Stepper */}
      <ol className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold sm:text-xs">
        {[
          { n: 1, label: '1. Besoin' },
          { n: 2, label: '2. Contact OTP' },
          { n: 3, label: '3. Consentement' },
          { n: 4, label: '4. Suivi' }
        ].map((s) => (
          <li
            key={s.n}
            className={`rounded-xl py-1.5 ${
              step >= s.n
                ? 'bg-emerald-900 text-white'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            {s.label}
          </li>
        ))}
      </ol>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
          {error}{' '}
          {error.toLowerCase().includes('connect') || error.toLowerCase().includes('sign in') ? (
            <Link href={`/${locale}/auth/sign-in`} className="ml-1 underline">
              {dict.nav.signIn} →
            </Link>
          ) : null}
        </div>
      ) : null}

      {info ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          {info}
        </div>
      ) : null}

      {step === 1 ? (
        <form onSubmit={handleCreateDraft} className="space-y-4 text-xs sm:text-sm">
          <div>
            <label className="font-bold text-slate-800">Type de besoin</label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {VERTICALS.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setRequestType(v.key)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                    requestType === v.key
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {locale === 'en' ? v.labelEn : v.labelFr}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700">Ville</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value as 'guangzhou' | 'foshan')}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="guangzhou">Guangzhou</option>
                <option value="foshan">Foshan</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700">Canal préféré</label>
              <select
                value={preferredChannel}
                onChange={(e) => setPreferredChannel(e.target.value as typeof preferredChannel)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="wechat">WeChat</option>
                <option value="phone">Téléphone</option>
                <option value="email">E-mail</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700">Date souhaitée</label>
              <input
                type="date"
                required
                value={targetDateStart}
                onChange={(e) => setTargetDateStart(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            {requestType === 'freight' ? (
              <div>
                <label className="font-semibold text-slate-700">Destination (ISO-2) / CBM</label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    maxLength={2}
                    value={destinationCountry}
                    onChange={(e) => setDestinationCountry(e.target.value.toUpperCase())}
                    className="w-16 rounded-xl border border-slate-300 px-2.5 py-2 uppercase"
                    placeholder="SN"
                  />
                  <select
                    value={freightMode}
                    onChange={(e) => setFreightMode(e.target.value as typeof freightMode)}
                    className="flex-1 rounded-xl border border-slate-300 px-2 py-2"
                  >
                    <option value="sea_lcl">LCL</option>
                    <option value="sea_fcl">FCL</option>
                    <option value="air">Air</option>
                  </select>
                  <input
                    type="number"
                    step="0.5"
                    value={volumeCbm}
                    onChange={(e) => setVolumeCbm(e.target.value)}
                    className="w-16 rounded-xl border border-slate-300 px-2 py-2"
                  />
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <label className="font-semibold text-slate-700">
              Description précise du besoin (20 caractères min.)
            </label>
            <textarea
              required
              minLength={20}
              rows={3}
              value={summaryNeed}
              onChange={(e) => setSummaryNeed(e.target.value)}
              placeholder="Ex : Groupage maritime LCL 4.5 CBM de prêt-à-porter depuis Baiyun vers Dakar avec bordereau photo…"
              className="mt-1 w-full rounded-xl border border-slate-300 p-3"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-900 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-800 sm:text-sm"
          >
            {busy ? 'Création…' : 'Continuer vers la vérification contact →'}
          </button>
        </form>
      ) : null}

      {step === 2 ? (
        <form onSubmit={handleConfirmOtp} className="space-y-4 text-xs sm:text-sm">
          <div>
            <label className="font-semibold text-slate-700">
              Votre contact ({preferredChannel})
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="text"
                required
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSendOtp()}
                className="rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-2 font-bold text-emerald-900 hover:bg-emerald-100"
              >
                Envoyer code
              </button>
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700">Code OTP reçu</label>
            <input
              type="text"
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="000000"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-900 py-3 font-extrabold text-white hover:bg-emerald-800"
          >
            Confirmer mon contact →
          </button>
        </form>
      ) : null}

      {step === 3 ? (
        <form onSubmit={handleConsent} className="space-y-4 text-xs sm:text-sm">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="font-bold text-emerald-950">Nombre maximum de partenaires vérifiés</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxRecipients(n)}
                  className={`rounded-xl border py-2.5 font-extrabold ${
                    maxRecipients === n
                      ? 'border-emerald-800 bg-emerald-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Max {n} partenaire{n > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-slate-700">
            <input
              type="checkbox"
              required
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1 h-4 w-4 accent-emerald-800"
            />
            <span>{dict.requests.consentCheckbox}</span>
          </label>

          <button
            type="submit"
            disabled={busy || !consentChecked}
            className="w-full rounded-xl bg-amber-400 py-3 font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Enregistrer mon consentement & soumettre ✓
          </button>
        </form>
      ) : null}

      {step === 4 && requestId ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Demande enregistrée & protégée
          </p>
          <p className="font-mono text-2xl font-black text-emerald-950">{referenceCode}</p>
          <p className="text-xs text-slate-700">
            Votre contact est chiffré et masqué jusqu’à l’acceptation formelle par {maxRecipients}{' '}
            partenaire(s) vérifié(s) maximum.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href={`/${locale}/requests/${requestId}`}
              className="rounded-xl bg-emerald-900 px-5 py-2.5 text-xs font-bold text-white"
            >
              Suivre ma demande →
            </Link>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setSummaryNeed('');
                setRequestId(null);
                setReferenceCode(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700"
            >
              Nouvelle demande
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
