'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';
import {
  PartnerServicesEditor,
  type PartnerDirectBooking,
  type PartnerEditableListing
} from './partner-services-editor';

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
  const [partnerListings, setPartnerListings] = useState<PartnerEditableListing[]>([]);
  const [directBookings, setDirectBookings] = useState<PartnerDirectBooking[]>([]);
  const [metrics, setMetrics] = useState<PartnerMetrics | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [qrSlug, setQrSlug] = useState('sahel-pearl-logistics-baiyun');
  const [qrData, setQrData] = useState<{
    title: string;
    checkInUrl: string;
    expiresAt: string;
    qrSvg: string;
  } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [aRes, mRes, cRes, lRes] = await Promise.all([
      fetch('/api/v1/partner/assignments', { cache: 'no-store' }),
      fetch('/api/v1/partner/metrics', { cache: 'no-store' }),
      fetch('/api/v1/partner/credits', { cache: 'no-store' }),
      fetch('/api/v1/partner/listings', { cache: 'no-store' })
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
    if (lRes.ok) {
      const l = (await lRes.json()) as {
        items?: PartnerEditableListing[];
        directBookings?: PartnerDirectBooking[];
      };
      setPartnerListings(l.items ?? []);
      setDirectBookings(l.directBookings ?? []);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const generatePartnerQr = async () => {
    setQrBusy(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/v1/partner/qr/${encodeURIComponent(qrSlug.trim())}?locale=${locale === 'en' ? 'en' : 'fr'}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        setToast(err.message ?? 'Impossible de générer le QR Partenaire.');
        return;
      }
      const data = (await res.json()) as {
        title: string;
        checkInUrl: string;
        expiresAt: string;
        qrSvg: string;
      };
      setQrData(data);
    } finally {
      setQrBusy(false);
    }
  };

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
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-5 text-xs">
        <p className="font-bold text-[#0B1F17]">Connexion partenaire requise</p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-3 inline-block rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white"
        >
          Se connecter →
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
                          void act(a.assignmentId, 'status', { status: 'won' }, 'Affaire gagnée')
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

      {/* Printable On-Site Partner QR Code (§5.8 Verified Reviews) */}
      <div className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-[#F3F5EE]/50 p-4 dark:border-[#223D32] dark:bg-[#091812]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {locale === 'en' ? 'On-site Partner QR Check-In' : 'QR Code Vérifié sur site'}
            </h3>
            <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
              {locale === 'en'
                ? 'Display at your counter so visiting African buyers unlock Verified Interaction reviews.'
                : 'À afficher au comptoir pour que vos visiteurs africains débloquent le badge Interaction vérifiée.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={qrSlug}
              onChange={(e) => setQrSlug(e.target.value)}
              aria-label="Listing slug"
              className="w-52 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            />
            <button
              type="button"
              disabled={qrBusy || !qrSlug.trim()}
              onClick={() => void generatePartnerQr()}
              className="rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              {qrBusy ? '…' : locale === 'en' ? 'Generate QR' : 'Générer QR'}
            </button>
          </div>
        </div>

        {qrData ? (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#0D2119]">
            <div
              className="afl-keep-light h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E2E7DC] bg-white p-1.5"
              dangerouslySetInnerHTML={{ __html: qrData.qrSvg }}
            />
            <div className="min-w-0 flex-1 space-y-1 text-xs">
              <p className="font-extrabold text-[#0B1F17] dark:text-white">{qrData.title}</p>
              <p className="truncate font-mono text-[11px] text-[#064E3B] dark:text-[#34D399]">
                {qrData.checkInUrl}
              </p>
              <p className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                {locale === 'en' ? 'Valid until:' : 'Valide jusqu’au :'} {qrData.expiresAt.slice(0, 10)}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Partner Self-Service: Direct Bookings, Services, Tariff Grid & Portfolio */}
      <PartnerServicesEditor
        locale={locale}
        listings={partnerListings}
        directBookings={directBookings}
        onSaved={(msg) => {
          setToast(msg);
          void loadData();
        }}
      />
    </div>
  );
}
