'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

interface AdminNotificationItem {
  id: string;
  category: 'booking' | 'subscription' | 'kyb' | 'report' | 'review' | 'request';
  severity: 'high' | 'normal';
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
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
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [adminEmail, setAdminEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: AdminNotificationItem[];
        total?: number;
        adminEmail?: string;
      };
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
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

  const sendDigestEmail = async () => {
    setSendingEmail(true);
    setEmailFeedback(null);
    try {
      const res = await fetch('/api/admin/notifications', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { sent?: boolean; to?: string; status?: string };
      if (data.sent) {
        setEmailFeedback(`Résumé envoyé à ${data.to ?? adminEmail} ✓`);
      } else {
        setEmailFeedback(`Clé Resend absente ou domaine non vérifié (${data.status ?? 'error'}).`);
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
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5" aria-hidden>
          <path d="M15 7a5 5 0 0 0-10 0c0 4.5-2 6-2 6h14s-2-1.5-2-6" />
          <path d="M8.6 16a1.7 1.7 0 0 0 2.8 0" />
        </svg>
        {total > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-black text-[#0B1F17] shadow-sm">
            {total > 99 ? '99+' : total}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[340px] max-w-[90vw] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]">
          <div className="flex items-center justify-between border-b border-[#E2E7DC] px-4 py-3 dark:border-[#223D32]">
            <div className="flex items-center gap-2">
              <p className="text-xs font-black text-[#0B1F17] dark:text-white">
                Notifications Admin
              </p>
              <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                {total}
              </span>
            </div>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => void sendDigestEmail()}
              className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[10px] font-extrabold text-[#064E3B] hover:border-[#064E3B] disabled:opacity-50 dark:border-[#223D32] dark:text-[#34D399]"
            >
              {sendingEmail ? 'Envoi…' : 'Email résumé'}
            </button>
          </div>

          {emailFeedback ? (
            <div className="border-b border-[#E2E7DC] bg-[#F3F5EE] px-4 py-2 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]">
              {emailFeedback}
            </div>
          ) : null}

          <div className="max-h-[360px] divide-y divide-[#E2E7DC] overflow-y-auto dark:divide-[#223D32]">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                Aucune alerte en attente.
              </p>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-2.5 px-4 py-3 transition hover:bg-[#F3F5EE]/70 dark:hover:bg-[#091812]"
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
                </Link>
              ))
            )}
          </div>

          {adminEmail ? (
            <div className="border-t border-[#E2E7DC] bg-[#F3F5EE]/60 px-4 py-2 text-[10px] font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
              Alertes email directes → <span className="font-mono font-bold">{adminEmail}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
