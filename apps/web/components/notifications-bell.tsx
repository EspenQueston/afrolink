'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

interface NotificationItem {
  id: string;
  notificationType: string;
  readAt: string | null;
  createdAt: string;
  payload: Record<string, unknown>;
}

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function NotificationsBell({ locale }: { locale: SupportedLocale }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: NotificationItem[]; unreadCount?: number };
      setItems(data.items ?? []);
      setUnread(data.unreadCount ?? 0);
    } catch {
      // ignore unauthenticated / offline
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = async () => {
    const res = await fetch('/api/v1/notifications', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('notif-read')
      },
      body: JSON.stringify({ markAll: true })
    });
    if (res.ok) {
      await load();
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          void load();
        }}
        aria-label="Notifications"
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7E4] bg-white text-[#0F172A] transition hover:border-[#064E3B] hover:text-[#064E3B]"
      >
        <Icon name="bell" className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[9px] font-black text-[#0F172A]">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E4E7E4] bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-[#F5F6F4] px-3 py-2 text-xs">
            <span className="font-bold text-[#0F172A]">Notifications ({unread})</span>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="font-semibold text-[#064E3B] hover:underline"
              >
                {locale === 'en' ? 'Read all' : 'Tout lire'}
              </button>
            ) : null}
          </div>
          <div className="max-h-56 divide-y divide-[#F5F6F4] overflow-y-auto text-xs">
            {items.length === 0 ? (
              <p className="p-4 text-center text-slate-500">
                {locale === 'en' ? 'No alerts' : 'Aucune alerte'}
              </p>
            ) : (
              items.slice(0, 10).map((n) => (
                <div
                  key={n.id}
                  className={`p-3 ${n.readAt ? 'bg-white text-slate-500' : 'bg-[#ECFDF5]/60 text-[#0F172A]'}`}
                >
                  <p className="font-semibold">{n.notificationType}</p>
                  {n.payload?.referenceCode ? (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {String(n.payload.referenceCode)}
                    </p>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
