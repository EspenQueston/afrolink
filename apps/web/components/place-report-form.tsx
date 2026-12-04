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

export function PlaceReportForm({
  locale,
  listingId,
  slug
}: {
  locale: SupportedLocale;
  listingId: string;
  slug: string;
}) {
  const isEn = locale === 'en';
  const [category, setCategory] = useState('wrong_contact_or_hours');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('report-page')
        },
        body: JSON.stringify({
          entityType: 'listing',
          entityId: listingId,
          category,
          description: description.trim()
        })
      });
      const data = (await res.json()) as { id?: string; message?: string };
      if (!res.ok) {
        setError(data.message ?? (isEn ? 'Minimum 10 characters required.' : 'Minimum 10 caractères requis.'));
        return;
      }
      setSubmittedId(data.id ?? 'ok');
      setDescription('');
    } finally {
      setBusy(false);
    }
  };

  if (submittedId) {
    return (
      <div className="space-y-3 rounded-2xl border border-[#064E3B]/25 bg-[#ECFDF5] p-5 text-xs dark:border-emerald-800 dark:bg-emerald-950/40 sm:text-sm">
        <p className="font-black text-[#064E3B] dark:text-[#34D399]">
          {isEn ? 'Report received by moderation' : 'Signalement transmis à la modération'}
        </p>
        <p className="text-[#4B5B53] dark:text-[#C2D1C9]">
          {isEn
            ? 'Our field verification team will inspect this listing and update its status.'
            : 'Notre équipe de vérification terrain va contrôler cette fiche et la mettre à jour.'}
        </p>
        <Link
          href={`/${locale}/places/${slug}`}
          className="inline-flex rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white"
        >
          ← {isEn ? 'Back to place' : 'Retour à la fiche'}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
      {error ? (
        <div role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label className="block font-bold text-[#0B1F17] dark:text-white">
          {isEn ? 'Issue type' : 'Motif du signalement'}
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="wrong_contact_or_hours">
            {isEn ? 'Incorrect contact or opening hours' : 'Contact ou horaires inexacts'}
          </option>
          <option value="closed_or_moved">
            {isEn ? 'Permanently closed or moved' : 'Lieu fermé ou déménagé'}
          </option>
          <option value="scam_or_hidden_fees">
            {isEn ? 'Hidden fees or suspicious practice' : 'Frais cachés ou pratique suspecte'}
          </option>
          <option value="impersonation">
            {isEn ? 'Impersonation' : 'Usurpation d’identité'}
          </option>
          <option value="inappropriate_content">
            {isEn ? 'Inappropriate content' : 'Contenu inapproprié'}
          </option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block font-bold text-[#0B1F17] dark:text-white">
          {isEn ? 'Details' : 'Détails observés'}
        </label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            isEn
              ? 'Explain what changed or what needs verification (min 10 chars)…'
              : 'Précisez ce qui a changé ou doit être vérifié (10 caractères min.)…'
          }
          className="w-full rounded-xl border border-[#E2E7DC] bg-white p-3 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
      >
        {busy ? (isEn ? 'Submitting…' : 'Envoi…') : isEn ? 'Submit report' : 'Envoyer le signalement'}
      </button>
    </form>
  );
}
