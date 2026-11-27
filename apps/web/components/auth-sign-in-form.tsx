'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';

function idemKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function AuthSignInForm({ locale }: { locale: SupportedLocale }) {
  const router = useRouter();
  const [email, setEmail] = useState('acheteur@afrolink.example');
  const [displayName, setDisplayName] = useState('Moussa Diallo');
  const [asPartner, setAsPartner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitLogin = async (payload: {
    email: string;
    displayName: string;
    partnerOrgId?: string;
    redirectTo: string;
  }) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/v1/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey('web-signin')
        },
        body: JSON.stringify({
          email: payload.email,
          displayName: payload.displayName,
          orgMemberships: payload.partnerOrgId
            ? [{ organizationId: payload.partnerOrgId, role: 'owner' }]
            : []
        })
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setError(data.message ?? 'Connexion impossible.');
        return;
      }
      router.push(payload.redirectTo);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-[#F59E0B] bg-[#FEF3C7] p-3 text-xs font-semibold text-[#92400E]">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitLogin({
            email,
            displayName,
            partnerOrgId: asPartner ? '44444444-4444-4444-8444-444444444401' : undefined,
            redirectTo: asPartner ? `/${locale}/partner` : `/${locale}/account`
          });
        }}
        className="space-y-3 text-xs sm:text-sm"
      >
        <div>
          <label className="font-semibold text-slate-700">E-mail professionnel</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5"
          />
        </div>
        <div>
          <label className="font-semibold text-slate-700">Nom d’affichage</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={asPartner}
            onChange={(e) => setAsPartner(e.target.checked)}
            className="h-4 w-4 accent-emerald-800"
          />
          <span>Accéder en tant que représentant partenaire (Sahel Pearl Cargo)</span>
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-emerald-900 py-3 font-extrabold text-white shadow-sm hover:bg-emerald-800"
        >
          {busy ? 'Connexion…' : locale === 'en' ? 'Sign in securely' : 'Se connecter'}
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void submitLogin({
              email: 'buyer.pilot@afrolink.test',
              displayName: 'Amina Koné (Acheteuse)',
              redirectTo: `/${locale}/saved`
            })
          }
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
        >
          Démo Acheteur →
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void submitLogin({
              email: 'partner.sahel@afrolink.test',
              displayName: 'Sahel Pearl Cargo',
              partnerOrgId: '44444444-4444-4444-8444-444444444401',
              redirectTo: `/${locale}/partner`
            })
          }
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
        >
          Démo Partenaire →
        </button>
      </div>
    </div>
  );
}
