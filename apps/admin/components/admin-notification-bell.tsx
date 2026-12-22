'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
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

const CAT_BADGE: Record<AdminNotificationItem['category'], string> = {
  booking: 'Booking',
  subscription: 'Paiement',
  kyb: 'KYB',
  report: 'Abus',
  review: 'Avis',
  request: 'Devis'
};

function formatAge(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return 'À l’instant';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}j`;
}

export function AdminNotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [adminEmail, setAdminEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/notifications?scope=bell', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: AdminNotificationItem[];
        unreadCount?: number;
        adminEmail?: string;
      };
      setItems(data.items ?? []);
      setUnreadCount(data.unreadCount ?? (data.items?.length ?? 0));
      if (data.adminEmail) setAdminEmail(data.adminEmail);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const openAndMarkRead = async (item: AdminNotificationItem) => {
    // Optimistically remove from bell & decrement unread badge immediately
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    setUnreadCount((c) => Math.max(0, c - 1));
    setOpen(false);

    void fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read', id: item.id }),
      keepalive: true
    });
    router.push(item.href);
  };

  const markAllRead = async () => {
    setItems([]);
    setUnreadCount(0);
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read_all' })
    });
  };

  const clearAll = async () => {
    setItems([]);
    setUnreadCount(0);
    await fetch('/api/admin/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_all' })
    });
  };

  const sendDigestEmail = async () => {
    setSendingEmail(true);
    setEmailFeedback(null);
    try {
      const res = await fetch('/api/admin/notifications', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { sent?: boolean; to?: string; status?: string };
      if (data.sent) {
        setEmailFeedback(`Résumé envoyé à ${data.to ?? adminEmail} ✓`);
      } else {
        setEmailFeedback(`Email non envoyé (${data.status ?? 'error'}).`);
      }
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          void load();
        }}
        aria-label="Admin Notifications"
        title="Notifications Admin"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7DC] bg-[#F3F5EE]/70 text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F59E0B]"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
          <path d="M15 7a5 5 0 0 0-10 0c0 4.5-2 6-2 6h14s-2-1.5-2-6" />
          <path d="M8.6 16a1.7 1.7 0 0 0 2.8 0" />
        </svg>
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-black text-[#0B1F17] shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[356px] max-w-[92vw] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E7DC] px-4 py-3 dark:border-[#223D32]">
            <div className="flex items-center gap-2">
              <p className="text-xs font-black text-[#0B1F17] dark:text-white">
                Notifications
              </p>
              <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                {unreadCount}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[10px] font-extrabold text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]"
                >
                  Tout lire
                </button>
              ) : null}
              <button
                type="button"
                disabled={sendingEmail}
                onClick={() => void sendDigestEmail()}
                className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[10px] font-extrabold text-[#5F6E66] hover:border-[#064E3B] hover:text-[#064E3B] disabled:opacity-50 dark:border-[#223D32] dark:text-[#8FA49A]"
              >
                {sendingEmail ? '…' : 'Email'}
              </button>
            </div>
          </div>

          {emailFeedback ? (
            <div className="border-b border-[#E2E7DC] bg-[#F3F5EE] px-4 py-2 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]">
              {emailFeedback}
            </div>
          ) : null}

          {/* Unread List */}
          <div className="max-h-[320px] divide-y divide-[#E2E7DC] overflow-y-auto dark:divide-[#223D32]">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                Aucune notification non lue.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void openAndMarkRead(item)}
                  className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-[#F3F5EE]/70 dark:hover:bg-[#091812]"
                >
                  <span
                    className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase ${
                      item.severity === 'high'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#F3F5EE] text-[#064E3B] dark:bg-[#064E3B]/30 dark:text-[#34D399]'
                    }`}
                  >
                    {CAT_BADGE[item.category]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-[#0B1F17] dark:text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    {formatAge(item.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>

          {/* Footer: Clear All + See All */}
          <div className="flex items-center justify-between border-t border-[#E2E7DC] bg-[#F3F5EE]/70 px-4 py-2.5 dark:border-[#223D32] dark:bg-[#091812]">
            <button
              type="button"
              onClick={() => void clearAll()}
              className="text-[11px] font-bold text-[#B91C1C] hover:underline"
            >
              Tout supprimer
            </button>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-[11px] font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399]"
            >
              Voir tout →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
