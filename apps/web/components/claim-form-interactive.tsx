'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function ClaimFormInteractive({
  locale,
  listingId
}: {
  locale: SupportedLocale;
  listingId: string;
}) {
  const [legalName, setLegalName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [representativeRole, setRepresentativeRole] = useState('Directeur Général');
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState('');
  const [corporatePhoneE164, setCorporatePhoneE164] = useState('+8613800138999');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id: string; verificationCaseId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/claims', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('claim')
        },
        body: JSON.stringify({
          listingId,
          legalName,
          displayName,
          representativeRole,
          businessRegistrationNumber,
          corporatePhoneE164
        })
      });
      const data = (await res.json()) as { id?: string; verificationCaseId?: string; message?: string };
      if (res.status === 401) {
        setError('Connexion requise pour soumettre une revendication KYB.');
        return;
      }
      if (!res.ok || !data.id) {
        setError(data.message ?? 'Vérifiez les champs (n° immatriculation min 6 car., téléphone E.164).');
        return;
      }
      setResult({ id: data.id, verificationCaseId: data.verificationCaseId });
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs sm:text-sm">
        <p className="font-extrabold text-emerald-950">Revendication KYB soumise ✓</p>
        <p className="mt-1 text-slate-700">
          Dossier de vérification ouvert (`{result.verificationCaseId?.slice(0, 8)}`). Votre numéro
          d’immatriculation est chiffré côté serveur (AES-256-GCM) et jamais exposé publiquement.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs sm:text-sm">
      {error ? (
        <div className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] p-3 text-xs font-semibold text-[#92400E]">
          {error}{' '}
          <Link href={`/${locale}/auth/sign-in`} className="underline">
            Se connecter →
          </Link>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="font-semibold text-slate-700">Raison sociale légale</label>
          <input
            type="text"
            required
            value={legalName}
            onChange={(e) => setLegalName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold text-slate-700">Nom commercial</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold text-slate-700">Fonction du représentant</label>
          <input
            type="text"
            required
            value={representativeRole}
            onChange={(e) => setRepresentativeRole(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="font-semibold text-slate-700">N° licence / USCC (chiffré)</label>
          <input
            type="text"
            required
            minLength={6}
            value={businessRegistrationNumber}
            onChange={(e) => setBusinessRegistrationNumber(e.target.value)}
            placeholder="91440101MA..."
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
          />
        </div>
      </div>

      <div>
        <label className="font-semibold text-slate-700">Téléphone professionnel (E.164)</label>
        <input
          type="text"
          required
          value={corporatePhoneE164}
          onChange={(e) => setCorporatePhoneE164(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
        />
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-emerald-900 py-3 font-extrabold text-white hover:bg-emerald-800"
      >
        {busy ? 'Envoi chiffré…' : 'Soumettre mon dossier KYB'}
      </button>
    </form>
  );
}
