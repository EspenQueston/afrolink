'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ExternalMapLinks, PreferredMapApp } from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { WeChatQrModal } from '@/components/wechat-qr-modal';
import { getStoredPreferredMapApp, setStoredPreferredMapApp } from '@/lib/map-preference';

export interface PlacePublicContact {
  channel: string;
  displayValue: string;
  isVerified?: boolean;
}

export interface PlaceHourRow {
  dayOfWeek: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}

function idempKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

const DAY_LABELS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function PlaceInteractiveActions({
  locale,
  listingId,
  slug,
  title,
  cityCode,
  categoryKey,
  addressZh,
  addressTranslated,
  whatsappUrl,
  wechatQrUrl,
  contacts,
  hours,
  hoursConfirmed = true,
  isOpenNow,
  trackingRef,
  mapLinks,
  trustLevel,
  isAuthenticated,
  viewerName,
  viewerEmail
}: {
  locale: SupportedLocale;
  listingId: string;
  slug: string;
  title: string;
  cityCode: string;
  categoryKey: string;
  addressZh: string;
  addressTranslated: string;
  whatsappUrl: string | null;
  wechatQrUrl?: string | null;
  contacts: PlacePublicContact[];
  hours?: PlaceHourRow[];
  hoursConfirmed?: boolean;
  isOpenNow?: boolean;
  trackingRef: string;
  mapLinks: ExternalMapLinks;
  trustLevel?: string;
  isAuthenticated: boolean;
  viewerName?: string | null;
  viewerEmail?: string | null;
}) {
  const isEn = locale === 'en';
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [wechatQrOpen, setWechatQrOpen] = useState(false);
  const [mapsOpen, setMapsOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [preferredMap, setPreferredMap] = useState<PreferredMapApp | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Direct inquiry form state
  const [senderName, setSenderName] = useState(viewerName ?? '');
  const [contactChannel, setContactChannel] = useState<'whatsapp' | 'wechat' | 'email' | 'phone'>('whatsapp');
  const [contactValue, setContactValue] = useState(viewerEmail ?? '');
  const [message, setMessage] = useState('');
  const [inquirySuccessRef, setInquirySuccessRef] = useState<string | null>(null);

  // Report modal state
  const [reportCategory, setReportCategory] = useState('wrong_contact_or_hours');
  const [reportDesc, setReportDesc] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPreferredMap(getStoredPreferredMapApp());
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };

  const chooseMap = (app: PreferredMapApp) => {
    setPreferredMap(app);
    setStoredPreferredMapApp(app);
    setMapsOpen(false);
  };

  const logContactClick = async (channel: string) => {
    try {
      await fetch('/api/v1/analytics/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('contact-evt')
        },
        body: JSON.stringify({
          name: 'contact_action_clicked',
          listingId,
          properties: { channel, trackingRef, eventSource: 'web_click' }
        })
      });
    } catch {
      // Non-blocking telemetry
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(label);
    } catch {
      notify(text);
    }
  };

  const handleDirectInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/listings/${slug}/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('inquiry')
        },
        body: JSON.stringify({
          senderName: senderName.trim(),
          contactChannel,
          contactValue: contactValue.trim(),
          message: message.trim()
        })
      });
      const data = (await res.json()) as { trackingRef?: string; message?: string };
      if (!res.ok) {
        notify(
          data.message ??
            (isEn ? 'Please fill in all fields (min 8 chars message).' : 'Complétez tous les champs (message 8 car. min.).')
        );
        return;
      }
      setInquirySuccessRef(data.trackingRef ?? trackingRef);
      setMessage('');
      setContactFormOpen(false);
      notify(
        isEn
          ? `Inquiry sent (${data.trackingRef ?? trackingRef})`
          : `Message envoyé (${data.trackingRef ?? trackingRef})`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/v1/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('report')
        },
        body: JSON.stringify({
          entityType: 'listing',
          entityId: listingId,
          category: reportCategory,
          description: reportDesc
        })
      });
      if (res.ok) {
        setReportModalOpen(false);
        setReportDesc('');
        notify(
          isEn
            ? 'Report submitted to AfroLink moderation.'
            : 'Signalement transmis à la modération AfroLink.'
        );
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? (isEn ? 'Min 10 characters required.' : 'Minimum 10 caractères requis.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const wechatHandle = contacts.find((c) => c.channel === 'wechat')?.displayValue ?? null;
  const phoneValue = contacts.find((c) => c.channel === 'phone')?.displayValue ?? null;
  const emailValue = contacts.find((c) => c.channel === 'email')?.displayValue ?? null;

  const mapOptions = [
    { id: 'amap' as const, label: 'Amap (高德地图)', tag: 'Chine', href: mapLinks.amapGaodeUrl },
    { id: 'baidu' as const, label: 'Baidu Maps (百度地图)', tag: 'Chine', href: mapLinks.baiduMapsUrl },
    { id: 'apple' as const, label: isEn ? 'Apple Maps' : 'Apple Plans', tag: 'iOS', href: mapLinks.appleMapsUrl },
    { id: 'google' as const, label: 'Google Maps', tag: 'Global', href: mapLinks.googleMapsUrl }
  ];
  const preferredMapLabel =
    preferredMap === 'amap'
      ? 'Amap'
      : preferredMap === 'baidu'
        ? 'Baidu'
        : preferredMap === 'apple'
          ? 'Apple'
          : preferredMap === 'google'
            ? 'Google'
            : isEn
              ? 'Maps'
              : 'Cartes';

  return (
    <div className="space-y-4">
      {toast ? (
        <div
          role="status"
          className="rounded-xl bg-[#0B1F17] px-3.5 py-2.5 text-xs font-bold text-[#F59E0B] shadow-sm"
        >
          {toast}
        </div>
      ) : null}

      {inquirySuccessRef ? (
        <div className="rounded-2xl border border-[#064E3B]/25 bg-[#ECFDF5] p-3 text-xs dark:border-emerald-800 dark:bg-emerald-950/40">
          <p className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Direct message sent' : 'Demande transmise'} · {inquirySuccessRef}
          </p>
        </div>
      ) : null}

      {/* 1. Primary Conversion Contact Actions (Honest: WhatsApp only when a verified number exists) */}
      {whatsappUrl ? (
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void logContactClick('whatsapp')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-3.5 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] sm:text-sm"
          >
            <Icon name="phone" className="h-4 w-4 text-[#F59E0B]" />
            <span>WhatsApp</span>
          </a>

          <Link
            href={`/${locale}/request?city=${encodeURIComponent(cityCode)}&category=${encodeURIComponent(categoryKey)}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 py-3 text-xs font-extrabold text-[#0B1F17] shadow-sm transition hover:bg-[#D97706] sm:text-sm"
          >
            <Icon name="plus" className="h-4 w-4" />
            <span>{isEn ? 'Get a quote' : 'Demander un devis'}</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-1.5">
          <Link
            href={`/${locale}/request?city=${encodeURIComponent(cityCode)}&category=${encodeURIComponent(categoryKey === 'markets' ? 'sourcing' : categoryKey)}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] sm:text-sm"
          >
            <Icon name="plus" className="h-4 w-4 text-[#F59E0B]" />
            <span>
              {categoryKey === 'markets'
                ? isEn
                  ? 'Request a Sourcing Agent'
                  : 'Demander un agent sourcing'
                : isEn
                  ? 'Request a Quote'
                  : 'Demander un devis'}
            </span>
          </Link>
          <p className="text-center text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'No direct WhatsApp listed yet' : 'Aucun WhatsApp direct renseigné'}
          </p>
        </div>
      )}

      {/* 3-Case Messaging Routing CTA (Markets -> Sourcing Agent + Concierge | Unclaimed -> Concierge | Claimed -> Direct Chat) */}
      {categoryKey === 'markets' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link
            href={`/${locale}/request?city=${encodeURIComponent(cityCode)}&type=sourcing&place=${encodeURIComponent(title)}`}
            className="flex items-center justify-between rounded-xl border border-[#064E3B]/35 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#10B981]/35 dark:bg-[#0B2920] dark:text-[#34D399]"
          >
            <span className="truncate">
              {isEn ? 'Verified Sourcing / Interpreter' : 'Agent Sourcing / Interprète'}
            </span>
            <span className="ml-1 shrink-0 text-[11px] font-black">→</span>
          </Link>
          <Link
            href={`/${locale}/messages?with=${encodeURIComponent(slug)}`}
            className="flex items-center justify-between rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3.5 py-2.5 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <span className="truncate">
              {isEn ? 'AfroLink Concierge' : 'Conciergerie AfroLink'}
            </span>
            <span className="ml-1 shrink-0 text-[11px] font-black text-[#064E3B] dark:text-[#F59E0B]">→</span>
          </Link>
        </div>
      ) : (
        <Link
          href={`/${locale}/messages?with=${encodeURIComponent(slug)}`}
          className="flex w-full items-center justify-between rounded-xl border border-[#064E3B]/35 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#10B981]/35 dark:bg-[#0B2920] dark:text-[#34D399] dark:hover:bg-[#064E3B] dark:hover:text-white"
        >
          <span className="inline-flex items-center gap-2">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>
              {trustLevel === 'unclaimed'
                ? isEn
                  ? 'AfroLink Concierge'
                  : 'Conciergerie AfroLink'
                : isEn
                  ? 'Direct encrypted chat'
                  : 'Messagerie directe'}
            </span>
          </span>
          <span className="text-[11px] font-black">→</span>
        </Link>
      )}

      {/* Direct In-App Contact Form Toggle */}
      <button
        type="button"
        onClick={() => setContactFormOpen((v) => !v)}
        aria-expanded={contactFormOpen}
        className="flex w-full items-center justify-between rounded-xl border border-[#064E3B]/25 bg-[#F3F5EE] px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1] dark:hover:border-[#34D399]"
      >
        <span className="inline-flex items-center gap-2">
          <Icon name="briefcase" className="h-4 w-4 text-[#064E3B] dark:text-[#34D399]" />
          <span>{isEn ? 'Send a direct message' : 'Envoyer un message direct'}</span>
        </span>
        <span className="text-[11px] font-black text-[#064E3B] dark:text-[#F59E0B]">
          {contactFormOpen ? '▴' : '▾'}
        </span>
      </button>

      {contactFormOpen ? (
        <form
          onSubmit={handleDirectInquiry}
          className="space-y-2.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/80 p-3.5 text-xs dark:border-[#223D32] dark:bg-[#091812]"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={2}
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder={isEn ? 'Your name / company' : 'Votre nom / société'}
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
            />
            <select
              value={contactChannel}
              onChange={(e) => setContactChannel(e.target.value as 'whatsapp' | 'wechat' | 'email' | 'phone')}
              className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="wechat">WeChat</option>
              <option value="phone">{isEn ? 'Phone' : 'Téléphone'}</option>
              <option value="email">Email</option>
            </select>
          </div>
          <input
            type="text"
            required
            minLength={3}
            value={contactValue}
            onChange={(e) => setContactValue(e.target.value)}
            placeholder={
              contactChannel === 'email'
                ? 'vous@entreprise.com'
                : contactChannel === 'wechat'
                  ? 'WeChat ID'
                  : '+221 / +225 / +86…'
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
          <textarea
            required
            minLength={8}
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              isEn
                ? 'Products, quantities, or visit date…'
                : 'Produits recherchés, quantités ou date de visite…'
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white p-2.5 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
          >
            {busy ? (isEn ? 'Sending…' : 'Envoi…') : isEn ? 'Send inquiry' : 'Envoyer la demande'}
          </button>
        </form>
      ) : null}

      {/* Direct verified channels (only rendered when available on this place) */}
      {wechatHandle || wechatQrUrl || phoneValue || emailValue ? (
        <div className="space-y-1.5 rounded-2xl border border-[#E2E7DC] bg-white p-3 dark:border-[#223D32] dark:bg-[#091812]">
          {wechatHandle || wechatQrUrl ? (
            <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#F3F5EE] dark:hover:bg-[#12271F]">
              <button
                type="button"
                onClick={() => {
                  void logContactClick('wechat');
                  if (wechatHandle) {
                    void handleCopy(wechatHandle, `WeChat copié : ${wechatHandle}`);
                  } else {
                    setWechatQrOpen(true);
                  }
                }}
                className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
              >
                <span className="font-bold text-[#064E3B] dark:text-[#34D399]">WeChat</span>
                <span className="truncate font-mono text-[11px] font-semibold text-[#0B1F17] dark:text-white">
                  {wechatHandle ?? (isEn ? 'Scan QR' : 'Scanner QR')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void logContactClick('wechat_qr');
                  setWechatQrOpen(true);
                }}
                className="shrink-0 rounded-md bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B] transition hover:bg-[#053F30]"
              >
                {wechatQrUrl ? 'QR ✓' : 'QR'}
              </button>
            </div>
          ) : null}
          {phoneValue ? (
            <a
              href={`tel:${phoneValue}`}
              onClick={() => void logContactClick('phone')}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#F3F5EE] dark:hover:bg-[#12271F]"
            >
              <span className="font-bold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Phone' : 'Téléphone'}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#0B1F17] dark:text-white">
                {phoneValue}
              </span>
            </a>
          ) : null}
          {emailValue ? (
            <a
              href={`mailto:${emailValue}`}
              onClick={() => void logContactClick('email')}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition hover:bg-[#F3F5EE] dark:hover:bg-[#12271F]"
            >
              <span className="font-bold text-[#064E3B] dark:text-[#34D399]">Email</span>
              <span className="truncate text-[11px] font-semibold text-[#0B1F17] dark:text-white">
                {emailValue}
              </span>
            </a>
          ) : null}
        </div>
      ) : null}

      {/* 2. Collapsible Maps Dropdown + Taxi Card (All 4 maps cleanly hidden inside toggle!) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMapsOpen((v) => !v)}
            aria-expanded={mapsOpen}
            className="flex w-full items-center justify-between gap-1.5 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2.5 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Icon name="pin" className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span className="truncate">{preferredMapLabel}</span>
            </span>
            <span className="text-[10px] opacity-70">{mapsOpen ? '▴' : '▾'}</span>
          </button>

          <div
            hidden={!mapsOpen}
            className={`${
              mapsOpen ? 'block' : 'hidden'
            } absolute left-0 top-12 z-30 w-56 overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white p-1.5 shadow-xl dark:border-[#223D32] dark:bg-[#0D2119]`}
          >
            {mapOptions.map((item) => {
              const isFav = preferredMap === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => chooseMap(item.id)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                    isFav
                      ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                      : 'text-[#0B1F17] hover:bg-[#F3F5EE] dark:text-[#F3F6F1] dark:hover:bg-[#12271F]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-[10px] font-semibold opacity-65">{item.tag} ↗</span>
                </a>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDriverModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2.5 text-xs font-bold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
        >
          <Icon name="car" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
          <span>{isEn ? 'Taxi Card' : 'Carte Taxi'}</span>
        </button>
      </div>

      {/* Collapsible Opening Hours (or honest unconfirmed badge) */}
      {hoursConfirmed && hours && hours.length > 0 ? (
        <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 dark:border-[#223D32] dark:bg-[#091812]">
          <button
            type="button"
            onClick={() => setHoursOpen((v) => !v)}
            aria-expanded={hoursOpen}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]"
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="clock" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
              <span>{isEn ? 'Opening hours' : 'Horaires'}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  isOpenNow
                    ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]'
                    : 'bg-white text-[#5F6E66] dark:bg-[#12271F] dark:text-[#8FA49A]'
                }`}
              >
                {isOpenNow ? (isEn ? 'Open' : 'Ouvert') : isEn ? 'Closed' : 'Fermé'}
              </span>
            </span>
            <span className="text-[10px] opacity-70">{hoursOpen ? '▴' : '▾'}</span>
          </button>
          {hoursOpen ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-[#E2E7DC] px-3.5 py-2.5 text-[11px] dark:border-[#223D32]">
              {hours.map((h) => (
                <div key={h.dayOfWeek} className="flex items-center justify-between">
                  <span className="font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                    {(isEn ? DAY_LABELS_EN : DAY_LABELS_FR)[h.dayOfWeek]}
                  </span>
                  <span className="font-semibold text-[#0B1F17] dark:text-white">
                    {h.isClosed ? (isEn ? 'Closed' : 'Fermé') : `${h.opensAt ?? '09:00'}–${h.closesAt ?? '18:30'}`}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3.5 py-2.5 text-xs dark:border-[#223D32] dark:bg-[#091812]">
          <span className="inline-flex items-center gap-2 font-bold text-[#5F6E66] dark:text-[#8FA49A]">
            <Icon name="clock" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
            <span>{isEn ? 'Hours unconfirmed' : 'Horaires à confirmer'}</span>
          </span>
        </div>
      )}

      {/* 3. Structured Trust & Listing Management Bar (Review [connected only], Report, Claim) */}
      <div className="space-y-2 border-t border-[#E2E7DC] pt-3.5 dark:border-[#223D32]">
        <div className={`grid gap-2 ${isAuthenticated ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {isAuthenticated ? (
            <Link
              href={`/${locale}/places/${slug}/review`}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#064E3B]/25 bg-[#ECFDF5]/70 px-2 py-2.5 text-center text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-[#34D399]"
            >
              <span className="text-sm leading-none text-[#F59E0B]">★</span>
              <span className="leading-tight">{isEn ? 'Write review' : 'Publier un avis'}</span>
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/80 px-2 py-2.5 text-center text-[11px] font-bold text-[#4B5B53] transition hover:border-[#0B1F17] hover:text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]"
          >
            <Icon name="sliders" className="h-3.5 w-3.5" />
            <span className="leading-tight">{isEn ? 'Report' : 'Signaler'}</span>
          </button>

          <Link
            href={`/${locale}/claim/${slug}`}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#F59E0B]/40 bg-[#FEF3C7]/60 px-2 py-2.5 text-center text-[11px] font-bold text-[#92400E] transition hover:border-[#F59E0B] hover:bg-[#FEF3C7] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/10 dark:text-[#F59E0B]"
          >
            <Icon name="check" className="h-3.5 w-3.5" />
            <span className="leading-tight">{isEn ? 'Claim place' : 'Revendiquer'}</span>
          </Link>
        </div>
      </div>

      {/* Report Modal */}
      {reportModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md space-y-3.5 rounded-3xl border border-[#E2E7DC] bg-white p-5 shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
                {isEn ? 'Report an issue' : 'Signaler cette fiche'}
              </h3>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value)}
              className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              <option value="wrong_contact_or_hours">
                {isEn ? 'Incorrect contact or hours' : 'Contact ou horaires inexacts'}
              </option>
              <option value="closed_or_moved">
                {isEn ? 'Closed or relocated' : 'Lieu fermé ou déménagé'}
              </option>
              <option value="scam_or_hidden_fees">
                {isEn ? 'Hidden fees / suspicious behavior' : 'Frais cachés / comportement suspect'}
              </option>
              <option value="impersonation">
                {isEn ? 'Impersonation' : 'Usurpation d’identité'}
              </option>
              <option value="inappropriate_content">
                {isEn ? 'Inappropriate content' : 'Contenu inapproprié'}
              </option>
            </select>
            <textarea
              required
              minLength={10}
              rows={3}
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder={isEn ? 'Describe the issue (min 10 chars)…' : 'Détaillez le problème (10 car. min.)…'}
              className="w-full rounded-xl border border-[#E2E7DC] bg-white p-3 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <Link
                href={`/${locale}/places/${slug}/report`}
                className="text-[11px] font-semibold text-[#5F6E66] underline dark:text-[#8FA49A]"
              >
                {isEn ? 'Full page form' : 'Ouvrir en pleine page'}
              </Link>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
              >
                {busy ? '…' : isEn ? 'Submit report' : 'Envoyer'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Fullscreen Taxi / Didi Driver Modal */}
      {driverModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/85 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#E2E7DC] bg-white p-6 shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
              请带我去这个地址 · {isEn ? 'Show to taxi / Didi driver' : 'Montrer au chauffeur'}
            </p>
            <p lang="zh-CN" className="mt-3 text-3xl font-black leading-snug text-[#0B1F17] dark:text-white">
              {addressZh}
            </p>
            <p className="mt-3 text-sm font-semibold text-[#4B5B53] dark:text-[#C2D1C9]">{title}</p>
            <p className="mt-1 text-xs text-[#5F6E66] dark:text-[#8FA49A]">{addressTranslated}</p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(addressZh, isEn ? 'Chinese address copied' : 'Adresse copiée')}
                className="flex-1 rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
              >
                {isEn ? 'Copy Chinese address' : 'Copier l’adresse 中文'}
              </button>
              <button
                type="button"
                onClick={() => setDriverModalOpen(false)}
                className="rounded-xl border border-[#E2E7DC] px-5 py-3 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:text-white"
              >
                {isEn ? 'Close' : 'Fermer'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {wechatHandle || wechatQrUrl ? (
        <WeChatQrModal
          open={wechatQrOpen}
          locale={locale}
          title={title}
          wechatId={wechatHandle}
          wechatQrUrl={wechatQrUrl}
          onCopy={() => {
            if (wechatHandle) void handleCopy(wechatHandle, `WeChat copié : ${wechatHandle}`);
          }}
          onClose={() => setWechatQrOpen(false)}
        />
      ) : null}
    </div>
  );
}
