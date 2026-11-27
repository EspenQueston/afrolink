'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function AccountInteractivePanel({
  locale,
  initialProfile
}: {
  locale: SupportedLocale;
  initialProfile: {
    displayName: string;
    email: string;
    preferredLocale: string;
    preferredChannel: string;
    countryCode: string | null;
  };
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [preferredChannel, setPreferredChannel] = useState(initialProfile.preferredChannel);
  const [preferredLocale, setPreferredLocale] = useState(initialProfile.preferredLocale);
  const [countryCode, setCountryCode] = useState(initialProfile.countryCode ?? 'SN');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('me-patch')
        },
        body: JSON.stringify({
          displayName,
          preferredChannel,
          preferredLocale,
          countryCode: countryCode.trim().toUpperCase().slice(0, 2) || null
        })
      });
      if (res.ok) {
        setStatusMsg(locale === 'en' ? 'Profile updated ✓' : 'Profil mis à jour ✓');
        router.refresh();
      } else {
        setStatusMsg('Erreur de mise à jour.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await fetch('/api/v1/auth/session', {
        method: 'DELETE',
        headers: { 'Idempotency-Key': idem('signout') }
      });
      router.push(`/${locale}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/me/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('me-del')
        },
        body: JSON.stringify({ confirm: true })
      });
      if (res.ok) {
        router.push(`/${locale}`);
        router.refresh();
      } else {
        const err = (await res.json()) as { message?: string };
        setStatusMsg(err.message ?? 'Suppression refusée.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {statusMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-3 text-xs sm:text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="font-semibold text-slate-700">Nom d’affichage</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Pays (ISO-2)</label>
            <input
              type="text"
              maxLength={2}
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 uppercase"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Canal préféré</label>
            <select
              value={preferredChannel}
              onChange={(e) => setPreferredChannel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="wechat">WeChat</option>
              <option value="phone">Téléphone</option>
              <option value="email">E-mail</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700">Langue</label>
            <select
              value={preferredLocale}
              onChange={(e) => setPreferredLocale(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-emerald-900 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-800"
          >
            {busy ? 'Enregistrement…' : 'Enregistrer mes préférences'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSignOut()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Se déconnecter
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-xs">
        <p className="font-bold text-rose-950">Suppression & anonymisation PIPL / RGPD</p>
        <p className="mt-1 text-rose-800">
          Supprime vos favoris, révoque vos liens de partage et anonymise vos données personnelles.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
          >
            Demander la suppression du compte
          </button>
        ) : (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDeleteAccount()}
              className="rounded-lg bg-rose-700 px-3.5 py-1.5 font-bold text-white"
            >
              Confirmer la suppression définitive
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700"
            >
              Annuler
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
