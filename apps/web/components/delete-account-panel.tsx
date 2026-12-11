'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';

export function DeleteAccountPanel({ locale }: { locale: PublicLocale }) {
  const isEn = locale === 'en';
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { email?: string } } | null) => {
        if (!active) return;
        setSignedInEmail(data?.user?.email ?? null);
        setChecked(true);
      })
      .catch(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/me/delete', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `web-del-${Date.now()}`
        },
        body: JSON.stringify({ confirm: true })
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setError(
          body.message ??
            (isEn
              ? 'Unable to delete account right now. Please sign in again or contact support.'
              : 'Impossible de supprimer le compte pour le moment. Reconnectez-vous ou contactez le support.')
        );
        return;
      }
      setDeleted(true);
      setSignedInEmail(null);
      setConfirmStep(false);
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Erreur réseau. Veuillez réessayer.');
    } finally {
      setBusy(false);
    }
  };

  if (deleted) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
        <p className="font-bold">
          {isEn
            ? 'Your AfroLink account deletion request has been completed.'
            : 'Votre demande de suppression de compte AfroLink a bien été effectuée.'}
        </p>
        <p className="mt-1 text-xs text-emerald-900/80">
          {isEn
            ? 'Your profile, saved places, push tokens, and personal preferences have been permanently removed or anonymized.'
            : 'Votre profil, vos favoris, vos jetons push et vos préférences personnelles ont été définitivement supprimés ou anonymisés.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {error}
        </p>
      ) : null}

      {checked && signedInEmail ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
          <p className="text-sm text-slate-800">
            {isEn ? 'Signed in as ' : 'Connecté en tant que '}
            <strong>{signedInEmail}</strong>
          </p>
          {!confirmStep ? (
            <button
              type="button"
              onClick={() => setConfirmStep(true)}
              className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-800 transition"
            >
              {isEn ? 'Delete my account permanently' : 'Supprimer définitivement mon compte'}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="rounded-xl bg-[#0B1A16] px-4 py-2.5 text-sm font-bold text-[#F59E0B] disabled:opacity-60"
              >
                {busy
                  ? isEn
                    ? 'Deleting…'
                    : 'Suppression…'
                  : isEn
                    ? 'Confirm permanent deletion'
                    : 'Confirmer la suppression définitive'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmStep(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
              >
                {isEn ? 'Cancel' : 'Annuler'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-900/15 bg-[#F3F5EE] p-5 space-y-3">
          <p className="text-sm font-semibold text-[#0B1A16]">
            {isEn
              ? 'Sign in for instant 1-tap account deletion'
              : 'Connectez-vous pour supprimer votre compte en 1 clic'}
          </p>
          <p className="text-xs text-slate-600">
            {isEn
              ? 'You can also delete your account directly inside the AfroLink mobile app under Me → Privacy & PIPL Rights → Delete account.'
              : 'Vous pouvez aussi supprimer votre compte directement dans l’application mobile AfroLink via Profil → Confidentialité & Droits → Supprimer mon compte.'}
          </p>
          <Link
            href={`/${locale}/auth/sign-in?next=/${locale}/legal/delete-account`}
            className="inline-flex rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#053d2e] transition"
          >
            {isEn ? 'Sign in to delete account' : 'Se connecter pour supprimer le compte'}
          </Link>
        </div>
      )}
    </div>
  );
}
