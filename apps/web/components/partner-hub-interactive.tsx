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

interface PartnerAssignment {
  assignmentId: string;
  requestId: string;
  referenceCode: string;
  requestType: string;
  city: string;
  summaryNeed: string;
  status: string;
  creditCost: number;
  contactUnlocked: boolean;
  requesterContactDisplay: string;
  trackedWhatsAppUrl?: string | null;
}

interface PartnerMetrics {
  leadsReceived: number;
  leadsAccepted: number;
  quotesSent: number;
  dealsWon: number;
  creditsSpent: number;
  currentBalance: number;
}

export function PartnerHubInteractive({ locale }: { locale: SupportedLocale }) {
  const [assignments, setAssignments] = useState<PartnerAssignment[]>([]);
  const [metrics, setMetrics] = useState<PartnerMetrics | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [aRes, mRes, cRes] = await Promise.all([
      fetch('/api/v1/partner/assignments', { cache: 'no-store' }),
      fetch('/api/v1/partner/metrics', { cache: 'no-store' }),
      fetch('/api/v1/partner/credits', { cache: 'no-store' })
    ]);
    if (aRes.status === 401 || aRes.status === 403) {
      setUnauth(true);
      return;
    }
    setUnauth(false);
    if (aRes.ok) {
      const data = (await aRes.json()) as { items?: PartnerAssignment[] };
      setAssignments(data.items ?? []);
    }
    if (mRes.ok) {
      setMetrics((await mRes.json()) as PartnerMetrics);
    }
    if (cRes.ok) {
      const c = (await cRes.json()) as { balance: number };
      setBalance(c.balance);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const act = async (
    assignmentId: string,
    endpoint: string,
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(assignmentId);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/partner/assignments/${assignmentId}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`partner-${endpoint}`)
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        setToast(err.message ?? 'Action refusée.');
        return;
      }
      setToast(successMsg);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  if (unauth) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs sm:text-sm">
        <p className="font-bold text-amber-950">Connexion Partenaire requise</p>
        <p className="mt-1 text-amber-900">
          Connectez-vous avec un compte partenaire (ex. « Démo Partenaire ») pour consulter vos
          demandes qualifiées, accepter un lead et suivre votre solde de crédits.
        </p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-3 inline-block rounded-xl bg-emerald-900 px-4 py-2 text-xs font-extrabold text-white"
        >
          Accéder à la connexion partenaire →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-4 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Solde crédits</p>
          <p className="mt-1 text-xl font-black text-emerald-900 sm:text-2xl">
            {balance ?? metrics?.currentBalance ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Leads reçus</p>
          <p className="mt-1 text-xl font-black text-slate-900 sm:text-2xl">
            {metrics?.leadsReceived ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Acceptés</p>
          <p className="mt-1 text-xl font-black text-emerald-700 sm:text-2xl">
            {metrics?.leadsAccepted ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Gagnés</p>
          <p className="mt-1 text-xl font-black text-amber-600 sm:text-2xl">
            {metrics?.dealsWon ?? 0}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            Boîte de réception des prospects ({assignments.length})
          </h2>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Actualiser
          </button>
        </div>

        {assignments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500">
            Aucune demande affectée pour le moment. Les leads assignés depuis le Back-Office
            apparaîtront ici en direct.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {assignments.map((a) => (
              <div
                key={a.assignmentId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-emerald-900">{a.referenceCode}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                      {a.status}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-slate-900">
                    {a.requestType} · {a.city} ({a.creditCost} crédits)
                  </p>
                  <p className="mt-1 text-slate-600">{a.summaryNeed}</p>
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                    Contact : {a.requesterContactDisplay}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  {a.status === 'offered' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(
                            a.assignmentId,
                            'accept',
                            {},
                            `Lead accepté (-${a.creditCost} crédits). Contact déverrouillé !`
                          )
                        }
                        className="rounded-lg bg-emerald-900 px-3 py-1.5 font-bold text-white"
                      >
                        Accepter (-{a.creditCost} cr.)
                      </button>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'decline', {}, 'Lead refusé (0 crédit débité).')
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-700"
                      >
                        Refuser
                      </button>
                    </>
                  ) : null}

                  {a.status === 'accepted' ? (
                    <button
                      type="button"
                      disabled={busyId === a.assignmentId}
                      onClick={() =>
                        void act(a.assignmentId, 'status', { status: 'contacted' }, 'Statut : Contacté ✓')
                      }
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                    >
                      Marquer Contacté
                    </button>
                  ) : null}

                  {a.status === 'contacted' ? (
                    <button
                      type="button"
                      disabled={busyId === a.assignmentId}
                      onClick={() =>
                        void act(a.assignmentId, 'status', { status: 'quoted' }, 'Statut : Devis envoyé ✓')
                      }
                      className="rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950"
                    >
                      Devis envoyé
                    </button>
                  ) : null}

                  {a.status === 'quoted' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'status', { status: 'won' }, 'Affaire gagnée 🎉')
                        }
                        className="rounded-lg bg-emerald-900 px-3 py-1.5 font-bold text-white"
                      >
                        Gagné
                      </button>
                      <button
                        type="button"
                        disabled={busyId === a.assignmentId}
                        onClick={() =>
                          void act(a.assignmentId, 'status', { status: 'lost' }, 'Marqué perdu')
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 font-bold text-slate-600"
                      >
                        Perdu
                      </button>
                    </>
                  ) : null}

                  {a.contactUnlocked && a.trackedWhatsAppUrl ? (
                    <a
                      href={a.trackedWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900"
                    >
                      Ouvrir WhatsApp →
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
