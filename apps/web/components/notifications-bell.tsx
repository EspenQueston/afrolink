'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import {
  NOTIFICATIONS_CHANGED_EVENT,
  subscribeBrowserNotifications
} from '@/components/web-notification-center';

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

function formatNotifLabel(
  type: string,
  isEn: boolean,
  payload?: Record<string, unknown>
): string {
  switch (type) {
    case 'request_matched':
      return isEn ? 'Request matched with partners' : 'Demande transmise aux partenaires';
    case 'request_accepted':
    case 'assignment_accepted':
      return isEn ? 'Partner accepted your request' : 'Demande prise en charge';
    case 'request_expired':
      return isEn ? 'Request expired' : 'Demande expirée';
    case 'request_status_updated':
    case 'assignment_status_updated':
      return isEn ? 'Request status updated' : 'Statut de demande mis à jour';
    case 'booking_received':
      return isEn ? 'Booking request received' : 'Réservation bien reçue';
    case 'booking_status_updated':
      return isEn ? 'Booking status updated' : 'Réservation mise à jour';
    case 'partner_booking_received':
      return isEn ? 'New client booking' : 'Nouvelle réservation client';
    case 'partner_lead_assigned':
      return isEn ? 'New B2B lead assigned' : 'Nouveau devis B2B reçu';
    case 'partner_lead_expiring_topup':
      return isEn
        ? 'Lead expires in 30m · Top-Up $3 to unlock →'
        : 'Demande expire dans 30 min · Rechargez $3 →';
    case 'partner_new_review':
      return isEn ? 'New client review on your listing' : 'Nouvel avis sur votre fiche';
    case 'kyb_decided':
    case 'partner_kyb_decided': {
      const outcome = String(payload?.decisionOutcome ?? payload?.status ?? '');
      if (outcome === 'more_info_required') {
        return isEn ? 'KYB: Additional info required' : 'KYB : Complément d’information requis';
      }
      if (outcome === 'approved') {
        return isEn
          ? 'KYB approved ✓ · Open Partner Studio →'
          : 'KYB approuvé ✓ · Ouvrir mon Espace Partenaire →';
      }
      if (outcome === 'rejected') {
        return isEn ? 'KYB verification update' : 'Mise à jour dossier KYB';
      }
      return isEn ? 'KYB verification decision' : 'Décision vérification KYB';
    }
    case 'partner_campaign_budget_low':
      return isEn ? 'Sponsored campaign budget alert' : 'Budget campagne presque épuisé';
    case 'partner_subscription_expiring':
      return isEn ? 'Partner plan expiring soon · Renew →' : 'Abonnement bientôt expiré · Renouveler →';
    case 'partner_credits_low':
      return isEn
        ? 'Low balance (≤1 credit) · Top-Up $5 →'
        : 'Solde bas (≤1 crédit) · Rechargez $5 →';
    case 'security_new_device':
      return isEn ? 'New device sign-in detected' : 'Nouvelle connexion détectée';
    case 'security_sessions_revoked':
      return isEn ? 'Account sessions revoked' : 'Sessions de compte révoquées';
    case 'chat_message':
      return isEn ? 'New encrypted message' : 'Nouveau message chiffré';
    case 'platform_update':
      return isEn ? 'Platform update' : 'Nouveauté AfroLink';
    case 'partner_plan_activated':
      return isEn ? 'Partner plan activated' : 'Plan Partenaire activé';
    case 'partner_plan_payment_submitted':
      return isEn ? 'New B2B payment proof' : 'Nouvelle preuve de paiement B2B';
    case 'review_partner_replied':
      return isEn ? 'Partner replied to your review' : 'Réponse du partenaire à votre avis';
    default:
      return type.replace(/_/g, ' ');
  }
}

function resolveWebNotifHref(n: NotificationItem, locale: SupportedLocale): string {
  const slug = typeof n.payload?.listingSlug === 'string' ? n.payload.listingSlug : '';
  switch (n.notificationType) {
    case 'chat_message':
      return `/${locale}/messages`;
    case 'platform_update':
      return `/${locale}/updates`;
    case 'booking_received':
    case 'booking_status_updated':
    case 'review_partner_replied':
      return slug ? `/${locale}/places/${slug}` : `/${locale}/account`;
    case 'partner_lead_assigned':
    case 'partner_lead_expiring_topup':
      return `/${locale}/partner`;
    case 'kyb_decided':
    case 'partner_kyb_decided': {
      const outcome = String(n.payload?.decisionOutcome ?? n.payload?.status ?? '');
      return outcome === 'approved' ? `/${locale}/partner` : `/${locale}/account#kyb`;
    }
    case 'partner_booking_received':
    case 'partner_new_review':
    case 'partner_campaign_budget_low':
    case 'partner_subscription_expiring':
    case 'partner_credits_low':
    case 'partner_plan_activated':
      return `/${locale}/partner`;
    case 'security_new_device':
    case 'security_sessions_revoked':
    default:
      return `/${locale}/account`;
  }
}

export function NotificationsBell({ locale }: { locale: SupportedLocale }) {
  const isEn = locale === 'en';
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [pushPerm, setPushPerm] = useState<NotificationPermission | 'unsupported'>('default');

  useEffect(() => {
    const syncPerm = () => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        setPushPerm('unsupported');
      } else {
        setPushPerm(Notification.permission);
      }
    };
    syncPerm();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, syncPerm);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, syncPerm);
  }, []);

  const load = useCallback(async () => {
    try {
      const [nRes, pRes] = await Promise.all([
        fetch('/api/v1/notifications', { cache: 'no-store' }),
        fetch('/api/v1/notifications/preferences', { cache: 'no-store' })
      ]);
      if (nRes.ok) {
        const data = (await nRes.json()) as { items?: NotificationItem[]; unreadCount?: number };
        setItems(data.items ?? []);
        setUnread(data.unreadCount ?? 0);
      }
      if (pRes.ok) {
        const prefs = (await pRes.json()) as { promotionalEnabled?: boolean };
        setPromoEnabled(Boolean(prefs.promotionalEnabled));
      }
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

  const togglePromo = async () => {
    const next = !promoEnabled;
    setPromoEnabled(next);
    await fetch('/api/v1/notifications/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ promotionalEnabled: next })
    }).catch(() => {});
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
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
      >
        <Icon name="bell" className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[9px] font-black text-[#0B1F17]">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]">
          <div className="flex items-center justify-between border-b border-[#F3F5EE] px-3 py-2.5 text-xs dark:border-[#223D32]">
            <span className="font-extrabold text-[#0B1F17] dark:text-white">
              Notifications ({unread})
            </span>
            <div className="flex items-center gap-2.5">
              <Link
                href={`/${locale}/updates`}
                onClick={() => setOpen(false)}
                className="font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
              >
                {isEn ? 'What’s New →' : 'Nouveautés →'}
              </Link>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="font-bold text-[#5F6E66] hover:underline dark:text-[#8FA49A]"
                >
                  {isEn ? 'Read all' : 'Tout lire'}
                </button>
              ) : null}
            </div>
          </div>
          <div className="max-h-60 divide-y divide-[#F3F5EE] overflow-y-auto text-xs dark:divide-[#223D32]">
            {items.length === 0 ? (
              <p className="p-4 text-center text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'No alerts yet' : 'Aucune alerte'}
              </p>
            ) : (
              items.slice(0, 10).map((n) => (
                <Link
                  key={n.id}
                  href={resolveWebNotifHref(n, locale)}
                  onClick={() => {
                    setOpen(false);
                    if (!n.readAt) {
                      setItems((prev) =>
                        prev.map((item) => (item.id === n.id ? { ...item, readAt: new Date().toISOString() } : item))
                      );
                      setUnread((u) => Math.max(0, u - 1));
                      void fetch('/api/v1/notifications', {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                          'Idempotency-Key': idem('notif-one')
                        },
                        body: JSON.stringify({ notificationId: n.id })
                      }).catch(() => {});
                    }
                  }}
                  className={`block p-3 transition hover:bg-[#F3F5EE] dark:hover:bg-[#12271F] ${
                    n.readAt
                      ? 'bg-white text-[#5F6E66] dark:bg-[#0D2119] dark:text-[#8FA49A]'
                      : 'bg-[#ECFDF5]/60 text-[#0B1F17] dark:bg-[#064E3B]/25 dark:text-white'
                  }`}
                >
                  <p className="font-bold">{formatNotifLabel(n.notificationType, isEn, n.payload)}</p>
                  {n.payload?.referenceCode || n.payload?.listingName || n.payload?.deviceLabel ? (
                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#064E3B] dark:text-[#34D399]">
                      {String(n.payload.listingName ?? n.payload.referenceCode ?? n.payload.deviceLabel)}
                      {n.payload?.status ? ` · ${String(n.payload.status)}` : ''}
                    </p>
                  ) : null}
                </Link>
              ))
            )}
          </div>
          <div className="flex items-center justify-between border-t border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[11px] dark:border-[#223D32] dark:bg-[#091812]">
            <span className="font-semibold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Browser push' : 'Push navigateur'}
            </span>
            {pushPerm === 'granted' ? (
              <span className="rounded-full bg-[#064E3B]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Active ✓' : 'Actif ✓'}
              </span>
            ) : pushPerm === 'denied' ? (
              <span className="text-[10px] font-bold text-[#5F6E66]">
                {isEn ? 'Blocked' : 'Bloqué'}
              </span>
            ) : pushPerm === 'default' ? (
              <button
                type="button"
                onClick={async () => {
                  const p = await subscribeBrowserNotifications(locale);
                  setPushPerm(p);
                }}
                className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-[#053F30]"
              >
                {isEn ? 'Enable' : 'Activer'}
              </button>
            ) : null}
          </div>
          <div className="flex items-center justify-between border-t border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-[11px] dark:border-[#223D32] dark:bg-[#091812]">
            <span className="font-semibold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Promo alerts' : 'Alertes promo'}
            </span>
            <button
              type="button"
              onClick={() => void togglePromo()}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                promoEnabled
                  ? 'bg-[#064E3B] text-white'
                  : 'border border-[#E2E7DC] bg-white text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#8FA49A]'
              }`}
            >
              {promoEnabled ? (isEn ? 'ON' : 'OUI') : (isEn ? 'OFF' : 'NON')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
