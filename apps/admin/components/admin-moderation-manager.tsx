'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface ModerationReview {
  id: string;
  authorLabel?: string;
  listingSlug?: string;
  overallRating?: number;
  comment: string;
  partnerReply?: string | null;
  status: string;
  createdAt?: string;
}

interface ModerationReport {
  id: string;
  category: string;
  description: string;
  status: string;
  createdAt?: string;
}

export function AdminModerationManager() {
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  const sendAdminReply = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (reply.length < 3) return;
    setReplyBusyId(reviewId);
    try {
      const res = await fetch('/api/admin/moderation/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId, reply })
      });
      if (res.ok) {
        setToast('Réponse officielle publiée ✓');
        setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
        await load();
      } else {
        setToast('Impossible de publier la réponse.');
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/moderation', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as {
        reports?: ModerationReport[];
        reviews?: ModerationReview[];
        message?: string;
      };
      if (!res.ok) {
        setError(data.message ?? `Erreur HTTP ${res.status} (vérifiez vos permissions modérateur).`);
        return;
      }
      setReports(data.reports ?? []);
      setReviews(data.reviews ?? []);
    } catch {
      setError('Impossible de joindre /api/admin/moderation.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (targetType: 'review' | 'report', targetId: string, decision: string) => {
    const res = await fetch('/api/admin/moderation/decide', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('mod-act')
      },
      body: JSON.stringify({
        targetType,
        targetId,
        decision,
        reason: `Décision modérateur Back-Office (${decision})`
      })
    });
    setToast(res.ok ? `Décision "${decision}" enregistrée ✓` : 'Action refusée.');
    if (res.ok) await load();
  };

  const filteredReviews = reviews.filter((r) => {
    if (statusFilter === 'pending') return r.status === 'pending_moderation';
    if (statusFilter === 'resolved') return r.status !== 'pending_moderation';
    return true;
  });

  const filteredReports = reports.filter((rep) => {
    if (statusFilter === 'pending') return rep.status === 'open' || rep.status === 'in_review';
    if (statusFilter === 'resolved') return rep.status !== 'open' && rep.status !== 'in_review';
    return true;
  });

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { k: 'all', label: `Tous (${reviews.length + reports.length})` },
              { k: 'pending', label: 'En attente' },
              { k: 'resolved', label: 'Traités' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setStatusFilter(tab.k)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                statusFilter === tab.k
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]"
        >
          {loading ? 'Chargement…' : 'Actualiser'}
        </button>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      ) : null}

      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-[#34D399]">
          {toast}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F]">
          <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            Avis acheteurs ({filteredReviews.length})
          </h2>
          {filteredReviews.length === 0 ? (
            <p className="text-[#5F6E66] dark:text-[#8FA49A]">Aucun avis dans ce filtre.</p>
          ) : (
            filteredReviews.map((r) => (
              <div key={r.id} className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3 dark:border-[#223D32] dark:bg-[#091812]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0B1F17] dark:text-white">
                    {r.authorLabel ?? r.id.slice(0, 8)} {typeof r.overallRating === 'number' ? `· ★ ${r.overallRating}` : ''}
                  </span>
                  <span className="rounded-full bg-[#064E3B]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {r.status}
                  </span>
                </div>
                {r.listingSlug ? (
                  <p className="mt-0.5 font-mono text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">{r.listingSlug}</p>
                ) : null}
                <p className="mt-1.5 text-[#0B1F17] dark:text-[#E6EEE9]">{r.comment}</p>
                {r.partnerReply ? (
                  <div className="mt-2 rounded-lg border-l-2 border-[#064E3B] bg-[#064E3B]/10 px-2.5 py-1.5 text-[11px] text-[#0B1F17] dark:text-[#D5E6DD]">
                    <span className="font-bold text-[#064E3B] dark:text-[#34D399]">Réponse : </span>
                    {r.partnerReply}
                  </div>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={replyDrafts[r.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder={
                      r.partnerReply ? 'Modifier la réponse officielle…' : 'Réponse officielle…'
                    }
                    className="min-w-0 flex-1 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={replyBusyId === r.id || (replyDrafts[r.id] ?? '').trim().length < 3}
                    onClick={() => void sendAdminReply(r.id)}
                    className="rounded-lg bg-[#0B1F17] px-2.5 py-1 font-bold text-[#F59E0B] disabled:opacity-40"
                  >
                    {replyBusyId === r.id ? '…' : 'Répondre'}
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'approve_review')}
                    className="rounded-lg bg-[#064E3B] px-2.5 py-1 font-bold text-white"
                  >
                    Approuver
                  </button>
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'reject_review')}
                    className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    Rejeter
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F]">
          <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            Signalements ({filteredReports.length})
          </h2>
          {filteredReports.length === 0 ? (
            <p className="text-[#5F6E66] dark:text-[#8FA49A]">Aucun signalement dans ce filtre.</p>
          ) : (
            filteredReports.map((rep) => (
              <div key={rep.id} className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3 dark:border-[#223D32] dark:bg-[#091812]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0B1F17] dark:text-white">{rep.category}</span>
                  <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#92400E] dark:text-[#F59E0B]">
                    {rep.status}
                  </span>
                </div>
                <p className="mt-1 text-[#4B5B53] dark:text-[#C2D1C9]">{rep.description}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void act('report', rep.id, 'suspend_listing')}
                    className="rounded-lg bg-[#0B1F17] px-2.5 py-1 font-semibold text-[#F59E0B]"
                  >
                    Suspendre
                  </button>
                  <button
                    type="button"
                    onClick={() => void act('report', rep.id, 'dismiss_report')}
                    className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    Classer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
