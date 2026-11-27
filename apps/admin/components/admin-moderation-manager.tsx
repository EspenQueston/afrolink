'use client';

import React, { useCallback, useEffect, useState } from 'react';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function AdminModerationManager() {
  const [reports, setReports] = useState<Array<{ id: string; category: string; description: string; status: string }>>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; comment: string; status: string }>>([]);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/moderation', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { reports?: typeof reports; reviews?: typeof reviews };
      setReports(data.reports ?? []);
      setReviews(data.reviews ?? []);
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

  return (
    <div className="space-y-5 text-xs">
      {toast ? (
        <div className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-emerald-300">
          {toast}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-extrabold text-slate-900">Avis vérifiés ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-slate-500">Aucun avis en attente.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="font-bold uppercase text-slate-500">{r.status}</p>
                <p className="mt-1 text-slate-800">{r.comment}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'approve_review')}
                    className="rounded-lg bg-emerald-800 px-2.5 py-1 font-bold text-white"
                  >
                    Approuver
                  </button>
                  <button
                    type="button"
                    onClick={() => void act('review', r.id, 'reject_review')}
                    className="rounded-lg border border-[#E4E7E4] bg-white px-2.5 py-1 font-semibold text-[#0F172A]"
                  >
                    Rejeter
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-extrabold text-slate-900">Signalements ({reports.length})</h2>
          {reports.length === 0 ? (
            <p className="text-slate-500">Aucun signalement ouvert.</p>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="font-bold text-slate-800">
                  {rep.category} ({rep.status})
                </p>
                <p className="mt-1 text-slate-600">{rep.description}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void act('report', rep.id, 'suspend_listing')}
                    className="rounded-lg bg-[#0F172A] px-2.5 py-1 font-semibold text-[#F59E0B]"
                  >
                    Suspendre
                  </button>
                  <button
                    type="button"
                    onClick={() => void act('report', rep.id, 'dismiss_report')}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-bold text-slate-700"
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
