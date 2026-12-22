'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface AdminNotificationItem {
  id: string;
  category: 'booking' | 'subscription' | 'kyb' | 'report' | 'review' | 'request';
  severity: 'high' | 'normal';
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
  isRead: boolean;
}

type PeriodKey = '24h' | '7d' | '30d' | 'all';
type StatusKey = 'all' | 'unread' | 'read';

const CAT_BADGE: Record<AdminNotificationItem['category'], string> = {
  booking: 'Booking',
  subscription: 'Paiement',
  kyb: 'KYB',
  report: 'Abus',
  review: 'Avis',
  request: 'Devis'
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function AdminNotificationsCenter() {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [status, setStatus] = useState<StatusKey>('all');
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/notifications?scope=all&period=${period}&status=${status}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: AdminNotificationItem[];
        unreadCount?: number;
      };
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } finally {
      setLoading(false);
    }
  }, [period, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (payload: { action: 'read' | 'read_all' | 'delete' | 'clear_all'; id?: string }) => {
    setBusy(true);
    try {
      await fetch('/api/admin/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
            Notifications Admin
          </h1>
          <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-xs font-extrabold text-[#F59E0B]">
            {unreadCount} non lue(s)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || unreadCount === 0}
            onClick={() => void act({ action: 'read_all' })}
            className="rounded-full bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
          >
            Tout lire
          </button>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={() => void act({ action: 'clear_all' })}
            className="rounded-full border border-[#E2E7DC] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#B91C1C] hover:border-[#B91C1C] disabled:opacity-50 dark:border-[#223D32] dark:bg-[#12271F]"
          >
            Tout supprimer
          </button>
        </div>
      </div>

      {/* Period (24h · 7j · 1 mois · Tout) + Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#12271F]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { k: '24h' as const, label: '24h' },
              { k: '7d' as const, label: '7 jours' },
              { k: '30d' as const, label: '1 mois' },
              { k: 'all' as const, label: 'Tout' }
            ]
          ).map((p) => (
            <button
              key={p.k}
              type="button"
              onClick={() => setPeriod(p.k)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                period === p.k
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { k: 'all' as const, label: 'Toutes' },
              { k: 'unread' as const, label: 'Non lues' },
              { k: 'read' as const, label: 'Lues' }
            ]
          ).map((s) => (
            <button
              key={s.k}
              type="button"
              onClick={() => setStatus(s.k)}
              className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                status === s.k
                  ? 'bg-[#0B1F17] text-white dark:bg-[#F59E0B] dark:text-[#0B1F17]'
                  : 'border border-[#E2E7DC] bg-white text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Notifications List */}
      <div className="divide-y divide-[#E2E7DC] overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white dark:divide-[#223D32] dark:border-[#223D32] dark:bg-[#12271F]">
        {loading ? (
          <p className="px-4 py-10 text-center text-xs font-semibold text-[#5F6E66]">Chargement…</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-12 text-center text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
            Aucune notification sur cette période.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-[#F3F5EE]/50 dark:hover:bg-[#091812]/50 ${
                item.isRead ? 'opacity-70' : ''
              }`}
            >
              <button
                type="button"
                onClick={async () => {
                  if (!item.isRead) {
                    await act({ action: 'read', id: item.id });
                  }
                  router.push(item.href);
                }}
                className="flex min-w-0 flex-1 items-start gap-3 text-left"
              >
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    item.isRead ? 'bg-transparent' : 'bg-[#F59E0B]'
                  }`}
                />
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                    item.severity === 'high'
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-[#F3F5EE] text-[#064E3B] dark:bg-[#064E3B]/30 dark:text-[#34D399]'
                  }`}
                >
                  {CAT_BADGE[item.category]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                    {item.subtitle}
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {formatDateTime(item.createdAt)}
                </span>
                {!item.isRead ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act({ action: 'read', id: item.id })}
                    className="rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
                  >
                    Lu
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act({ action: 'delete', id: item.id })}
                  className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[10px] font-bold text-[#5F6E66] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:border-[#223D32] dark:text-[#8FA49A]"
                >
                  Supprimer
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
