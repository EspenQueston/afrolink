'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ExternalMapLinks, PreferredMapApp } from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { getStoredPreferredMapApp, setStoredPreferredMapApp } from '@/lib/map-preference';

function idempKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function PlaceInteractiveActions({
  locale,
  listingId,
  slug,
  title,
  addressZh,
  addressTranslated,
  whatsappUrl,
  wechatHandle,
  trackingRef,
  mapLinks
}: {
  locale: SupportedLocale;
  listingId: string;
  slug: string;
  title: string;
  addressZh: string;
  addressTranslated: string;
  whatsappUrl: string;
  wechatHandle?: string | null;
  trackingRef: string;
  mapLinks: ExternalMapLinks;
}) {
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [preferredMap, setPreferredMap] = useState<PreferredMapApp | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [contactEventId, setContactEventId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [listName, setListName] = useState('default');
  const [toast, setToast] = useState<string | null>(null);

  const [reportCategory, setReportCategory] = useState('wrong_contact_or_hours');
  const [reportDesc, setReportDesc] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPreferredMap(getStoredPreferredMapApp());
  }, []);

  const chooseMap = (app: PreferredMapApp) => {
    setPreferredMap(app);
    setStoredPreferredMapApp(app);
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };

  const logContactClick = async (channel: string) => {
    try {
      const res = await fetch('/api/v1/analytics/events', {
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
      if (res.ok) {
        const data = (await res.json()) as { contactEventId?: string; id?: string };
        if (data.contactEventId || data.id) {
          setContactEventId(data.contactEventId ?? data.id ?? null);
        }
      }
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

  const handleSaveFavorite = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('fav-place')
        },
        body: JSON.stringify({ listingId, collectionName: listName.trim() || 'default' })
      });
      if (res.status === 401) {
        notify(
          locale === 'en'
            ? 'Please sign in first to save favorites.'
            : 'Connectez-vous pour enregistrer ce lieu dans vos favoris.'
        );
        return;
      }
      if (res.ok) {
        setSaved(true);
        notify(locale === 'en' ? 'Saved to favorites ♥' : 'Enregistré dans vos favoris ♥');
      }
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
      if (res.status === 401) {
        notify(locale === 'en' ? 'Sign in required to submit a report.' : 'Connexion requise pour signaler.');
        return;
      }
      if (res.ok) {
        setReportOpen(false);
        setReportDesc('');
        notify(
          locale === 'en'
            ? 'Report submitted to AfroLink moderation.'
            : 'Signalement transmis à la modération AfroLink.'
        );
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Validation error (min 10 chars)');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactEventId) {
      notify(
        locale === 'en'
          ? 'Click a tracked contact channel first to generate an eligible interaction.'
          : 'Utilisez d’abord un canal de contact tracké pour générer une interaction éligible.'
      );
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/listings/${slug}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('review')
        },
        body: JSON.stringify({
          listingId,
          traceableInteractionType: 'logged_contact_event',
          traceableInteractionId: contactEventId,
          overallRating: reviewRating,
          criteriaRatings: {
            responsiveness: reviewRating,
            transparency: reviewRating,
            accuracy: reviewRating
          },
          comment: reviewComment
        })
      });
      if (res.ok) {
        setReviewOpen(false);
        setReviewComment('');
        notify(
          locale === 'en'
            ? 'Verified review submitted for moderation!'
            : 'Avis vérifié transmis à la modération !'
        );
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Sign in & ensure comment has 20+ chars.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-3.5 py-2 text-xs font-semibold text-[#F59E0B]">
          {toast}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void logContactClick('whatsapp')}
          className="inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-3 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-[#047857] sm:px-5 sm:text-sm"
        >
          WhatsApp
        </a>

        <Link
          href={`/${locale}/request`}
          className="inline-flex items-center justify-center rounded-xl bg-[#F59E0B] px-3 py-2.5 text-center text-xs font-bold text-[#0B1F17] transition hover:bg-[#D97706] sm:px-5 sm:text-sm"
        >
          {locale === 'en' ? 'Request quote' : 'Devis'}
        </Link>

        {wechatHandle ? (
          <button
            type="button"
            onClick={() => {
              void logContactClick('wechat');
              void handleCopy(
                `${wechatHandle} [Ref: ${trackingRef}]`,
                `WeChat : ${wechatHandle}`
              );
            }}
            className="inline-flex items-center justify-center rounded-xl border border-[#064E3B] bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-[#064E3B] hover:text-white sm:px-4 sm:text-sm"
          >
            WeChat · {wechatHandle}
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setDriverModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] hover:border-[#064E3B] sm:px-4 sm:text-sm"
        >
          <Icon name="car" className="h-3.5 w-3.5 text-[#064E3B]" />
          <span>{locale === 'en' ? 'Taxi Card' : 'Carte Taxi'}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            void handleCopy(
              addressZh,
              locale === 'en' ? 'Chinese address copied' : 'Adresse copiée'
            )
          }
          className="inline-flex items-center justify-center rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#064E3B] sm:px-4 sm:text-sm"
        >
          {locale === 'en' ? 'Copy CN' : 'Copier CN'}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSaveFavorite()}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
            saved
              ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E]'
              : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B]'
          }`}
        >
          <Icon name={saved ? 'heartFilled' : 'heart'} className="h-3.5 w-3.5" />
          <span>{saved ? 'Sauvé' : 'Favori'}</span>
        </button>
      </div>

      {/* External Navigation Links (Amap, Baidu Maps, Apple Maps, Google Maps) */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {(
          [
            { id: 'amap' as const, label: 'Amap (高德地图)', href: mapLinks.amapGaodeUrl },
            { id: 'baidu' as const, label: 'Baidu Maps (百度地图)', href: mapLinks.baiduMapsUrl },
            { id: 'apple' as const, label: locale === 'en' ? 'Apple Maps' : 'Apple Plans', href: mapLinks.appleMapsUrl },
            { id: 'google' as const, label: 'Google Maps', href: mapLinks.googleMapsUrl }
          ] as const
        ).map((item) => {
          const isFav = preferredMap === item.id;
          return (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => chooseMap(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                isFav
                  ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-[#E2E7DC] bg-[#F3F5EE]/70 text-slate-700 hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-slate-200'
              }`}
            >
              <Icon name="pin" className="h-3 w-3 text-[#B45309] dark:text-[#F59E0B]" />
              <span>{item.label}</span>
              <Icon name="external" className="h-3 w-3 opacity-70" />
            </a>
          );
        })}
        <input
          type="text"
          value={listName}
          onChange={(e) => setListName(e.target.value)}
          placeholder={locale === 'en' ? 'Favorite list (e.g. Canton)' : 'Liste favoris (ex: Canton)'}
          className="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#223D32] dark:bg-[#091812] dark:text-slate-200"
        />
      </div>

      {/* Review & Report Triggers */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setReviewOpen((v) => !v)}
            className="font-semibold text-emerald-800 hover:underline"
          >
            ★ {locale === 'en' ? 'Leave a verified review' : 'Publier un avis vérifié'}
          </button>
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            className="font-medium text-slate-500 hover:text-[#0B1F17] hover:underline"
          >
            {locale === 'en' ? 'Report issue' : 'Signaler'}
          </button>
        </div>
        <Link
          href={`/${locale}/claim/${slug}`}
          className="font-semibold text-emerald-800 hover:underline"
        >
          {locale === 'fr' ? 'Revendiquer cette fiche' : 'Claim this listing'}
        </Link>
      </div>

      {reviewOpen ? (
        <form
          onSubmit={handleReviewSubmit}
          className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs"
        >
          <p className="font-bold text-slate-900">
            {locale === 'en'
              ? 'Verified Interaction Review (moderated before publication)'
              : 'Avis vérifié après interaction (modéré avant publication)'}
          </p>
          <div className="flex items-center gap-2">
            <label className="font-semibold text-slate-700">Note :</label>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setReviewRating(n)}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  reviewRating >= n ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-400'
                }`}
              >
                {n}★
              </button>
            ))}
          </div>
          <textarea
            required
            minLength={20}
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            rows={3}
            placeholder={
              locale === 'en'
                ? 'Describe responsiveness, pricing transparency and accuracy (min 20 chars)…'
                : 'Décrivez la réactivité, la transparence des prix et la fiabilité (20 caractères min.)…'
            }
            className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-emerald-900 px-4 py-2 font-bold text-white hover:bg-emerald-800"
          >
            {locale === 'en' ? 'Submit verified review' : 'Envoyer l’avis vérifié'}
          </button>
        </form>
      ) : null}

      {reportOpen ? (
        <form
          onSubmit={handleReportSubmit}
          className="space-y-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 text-xs"
        >
          <p className="font-bold text-[#0B1F17]">
            {locale === 'en' ? 'Report listing' : 'Signaler cette fiche'}
          </p>
          <select
            value={reportCategory}
            onChange={(e) => setReportCategory(e.target.value)}
            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2"
          >
            <option value="wrong_contact_or_hours">Contact ou horaires inexacts</option>
            <option value="closed_or_moved">Lieu fermé ou déménagé</option>
            <option value="scam_or_hidden_fees">Frais cachés / comportement suspect</option>
            <option value="impersonation">Usurpation d’identité</option>
            <option value="inappropriate_content">Contenu inapproprié</option>
          </select>
          <textarea
            required
            minLength={10}
            value={reportDesc}
            onChange={(e) => setReportDesc(e.target.value)}
            rows={2}
            placeholder="Détaillez le problème (10 car. min.)…"
            className="w-full rounded-xl border border-[#E2E7DC] bg-white p-2.5"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#0B1F17] px-4 py-2 font-semibold text-white hover:bg-[#064E3B]"
          >
            Envoyer
          </button>
        </form>
      ) : null}

      {/* Fullscreen Taxi / Didi Driver Modal */}
      {driverModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              请带我去这个地址 · Montrer au chauffeur
            </p>
            <p lang="zh-CN" className="mt-3 text-3xl font-black leading-snug text-slate-950">
              {addressZh}
            </p>
            <p className="mt-3 text-sm font-medium text-slate-600">{title}</p>
            <p className="mt-1 text-xs text-slate-500">{addressTranslated}</p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(addressZh, 'Adresse copiée !')}
                className="flex-1 rounded-xl bg-emerald-900 py-3 text-xs font-bold text-white"
              >
                Copier l’adresse
              </button>
              <button
                type="button"
                onClick={() => setDriverModalOpen(false)}
                className="rounded-xl border border-slate-300 px-5 py-3 text-xs font-bold text-slate-700"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
