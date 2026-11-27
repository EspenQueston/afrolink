'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface RequestDetail {
  id: string;
  referenceCode: string;
  requestType: string;
  city: string;
  status: string;
  summaryNeed: string;
  requesterContact?: string | null;
  events?: Array<{ id: string; toStatus: string; note: string | null; createdAt: string }>;
  assignments?: Array<{ id: string; organizationId: string; status: string }>;
}

const STAGES = [
  'draft',
  'contact_verified',
  'consented',
  'qualified',
  'matched',
  'accepted',
  'contacted',
  'quoted',
  'won'
] as const;

export function RequestTimelineInteractive({
  locale,
  requestId
}: {
  locale: SupportedLocale;
  requestId: string;
}) {
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/requests/${requestId}`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      setError('Connectez-vous avec le compte demandeur ou partenaire pour voir ce dossier.');
      return;
    }
    if (!res.ok) {
      setError('Demande introuvable.');
      return;
    }
    const data = (await res.json()) as { request?: RequestDetail } & RequestDetail;
    setDetail(data.request ?? data);
    setError(null);
  }, [requestId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async () => {
    const res = await fetch(`/api/v1/requests/${requestId}/transition`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('req-cancel')
      },
      body: JSON.stringify({ toStatus: 'cancelled', note: 'Annulé par le demandeur' })
    });
    setToast(res.ok ? 'Demande annulée.' : 'Annulation impossible à ce stade.');
    if (res.ok) await load();
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/v1/requests/${requestId}/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('req-fb')
      },
      body: JSON.stringify({ outcomeRating: rating, comment, wouldRecommend: rating >= 4 })
    });
    setToast(res.ok ? 'Merci pour votre retour d’expérience ✓' : 'Impossible d’enregistrer le retour.');
    if (res.ok) {
      setComment('');
      await load();
    }
  };

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
        <p className="font-bold text-amber-950">{error}</p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-2 inline-block rounded-lg bg-emerald-900 px-3.5 py-2 font-bold text-white"
        >
          Se connecter →
        </Link>
      </div>
    );
  }

  if (!detail) {
    return <p className="text-xs text-slate-500">Chargement du suivi en direct…</p>;
  }

  const stageIndex = STAGES.indexOf(detail.status as (typeof STAGES)[number]);
  const isTerminal = ['won', 'lost', 'cancelled', 'invalid'].includes(detail.status);

  return (
    <div className="space-y-4 text-xs sm:text-sm">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-3.5 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 p-3.5">
        <div>
          <p className="font-mono text-sm font-black text-emerald-950">{detail.referenceCode}</p>
          <p className="text-xs text-emerald-900">
            {detail.requestType} · {detail.city}
          </p>
        </div>
        <span className="rounded-full bg-emerald-900 px-3 py-1 text-xs font-extrabold uppercase text-white">
          {detail.status}
        </span>
      </div>

      {/* Visual Progress Pills */}
      <div className="flex flex-wrap gap-1.5">
        {STAGES.map((st, idx) => (
          <span
            key={st}
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              idx <= stageIndex
                ? 'bg-emerald-800 text-white'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            {idx + 1}. {st}
          </span>
        ))}
      </div>

      <p className="rounded-xl border border-slate-200 p-3.5 text-slate-700">{detail.summaryNeed}</p>

      {!isTerminal ? (
        <button
          type="button"
          onClick={() => void handleCancel()}
          className="rounded-xl border border-[#E4E7E4] bg-[#F5F6F4] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#0F172A]"
        >
          Annuler
        </button>
      ) : (
        <form
          onSubmit={handleFeedback}
          className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs"
        >
          <p className="font-extrabold text-slate-900">Étape 10 — Retour d’expérience</p>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  rating >= n ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-400'
                }`}
              >
                {n}★
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            placeholder="Comment s’est passée la mise en relation ?"
            className="w-full rounded-xl border border-slate-300 bg-white p-2.5"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-900 px-4 py-2 font-bold text-white"
          >
            Envoyer le feedback
          </button>
        </form>
      )}
    </div>
  );
}
