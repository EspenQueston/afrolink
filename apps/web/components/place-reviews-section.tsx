'use client';

import React, { useMemo, useState } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export interface PlaceReviewItem {
  id: string;
  authorLabel?: string;
  overallRating: number | null;
  criteriaRatings?: { responsiveness: number; transparency: number; accuracy: number };
  comment: string;
  partnerReply?: string | null;
  partnerRepliedAt?: string | null;
  status: string;
  createdAt: string;
}

export interface PlaceRatingSummary {
  averageScore: number | null;
  reviewCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  criteriaAverages: {
    responsiveness: number;
    transparency: number;
    accuracy: number;
  } | null;
}

function idempKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function computeLocalSummary(reviews: PlaceReviewItem[]): PlaceRatingSummary {
  const published = reviews.filter((r) => r.status === 'published');
  const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (published.length === 0) {
    return { averageScore: null, reviewCount: 0, distribution: dist, criteriaAverages: null };
  }
  let sum = 0;
  let resp = 0;
  let trans = 0;
  let acc = 0;
  let cCount = 0;
  for (const r of published) {
    const s = typeof r.overallRating === 'number' ? r.overallRating : 5;
    sum += s;
    const b = Math.min(5, Math.max(1, Math.round(s))) as 1 | 2 | 3 | 4 | 5;
    dist[b] += 1;
    if (r.criteriaRatings) {
      resp += r.criteriaRatings.responsiveness;
      trans += r.criteriaRatings.transparency;
      acc += r.criteriaRatings.accuracy;
      cCount += 1;
    }
  }
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    averageScore: r1(sum / published.length),
    reviewCount: published.length,
    distribution: dist,
    criteriaAverages:
      cCount > 0
        ? { responsiveness: r1(resp / cCount), transparency: r1(trans / cCount), accuracy: r1(acc / cCount) }
        : null
  };
}

export function PlaceReviewsSection({
  locale,
  listingId,
  slug,
  initialReviews,
  initialSummary,
  isAuthenticated,
  viewerName
}: {
  locale: SupportedLocale;
  listingId: string;
  slug: string;
  initialReviews: PlaceReviewItem[];
  initialSummary: PlaceRatingSummary;
  isAuthenticated: boolean;
  viewerName?: string | null;
}) {
  const isEn = locale === 'en';
  const [reviews, setReviews] = useState<PlaceReviewItem[]>(initialReviews);
  const [composerOpen, setComposerOpen] = useState(false);
  const [overallRating, setOverallRating] = useState(5);
  const [responsiveness, setResponsiveness] = useState(5);
  const [transparency, setTransparency] = useState(5);
  const [accuracy, setAccuracy] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const summary = useMemo(
    () => (reviews === initialReviews ? initialSummary : computeLocalSummary(reviews)),
    [reviews, initialReviews, initialSummary]
  );

  // If there are no comments AND user is not signed in, render nothing to keep page uncluttered
  if (reviews.length === 0 && !isAuthenticated) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      // Ensure an eligible logged_contact_event exists for the authenticated user on this listing
      const evtRes = await fetch('/api/v1/analytics/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('review-evt')
        },
        body: JSON.stringify({
          name: 'contact_action_clicked',
          listingId,
          properties: { channel: 'web_review_check_in', eventSource: 'web_click' }
        })
      });
      const evtData = (await evtRes.json()) as { contactEventId?: string; id?: string };
      const interactionId = evtData.contactEventId ?? evtData.id;
      if (!evtRes.ok || !interactionId) {
        setStatusMsg({
          tone: 'err',
          text: isEn ? 'Unable to verify interaction. Please retry.' : 'Impossible de vérifier votre interaction.'
        });
        return;
      }

      const res = await fetch(`/api/v1/listings/${slug}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('review-submit')
        },
        body: JSON.stringify({
          listingId,
          traceableInteractionType: 'logged_contact_event',
          traceableInteractionId: interactionId,
          overallRating,
          criteriaRatings: { responsiveness, transparency, accuracy },
          comment: comment.trim()
        })
      });
      const data = (await res.json()) as { item?: PlaceReviewItem; review?: PlaceReviewItem; message?: string };
      if (!res.ok) {
        setStatusMsg({
          tone: 'err',
          text: data.message ?? (isEn ? 'Comment must be at least 20 characters.' : 'Minimum 20 caractères requis.')
        });
        return;
      }

      const created = data.item ?? data.review;
      if (created) {
        setReviews((prev) => [
          {
            ...created,
            authorLabel: viewerName ?? (isEn ? 'You' : 'Vous')
          },
          ...prev
        ]);
      }
      setComment('');
      setComposerOpen(false);
      setStatusMsg({
        tone: 'ok',
        text: isEn
          ? 'Review submitted! It is visible to you now and pending moderation.'
          : 'Avis enregistré ! Il est visible pour vous et en attente de modération.'
      });
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(isEn ? 'en-US' : 'fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  return (
    <section
      id="place-reviews"
      className="space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5"
    >
      {/* Header: Score Summary + Connected-only Publish CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {summary.averageScore !== null ? (
            <div className="flex items-baseline gap-1 rounded-2xl bg-[#064E3B] px-3.5 py-2 text-white shadow-sm">
              <span className="text-2xl font-black tracking-tight">{summary.averageScore.toFixed(1)}</span>
              <span className="text-xs font-bold text-[#F59E0B]">/ 5</span>
            </div>
          ) : null}
          <div>
            <h2 className="text-base font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Buyer Reviews' : 'Avis & Note'}
            </h2>
            <p className="text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
              {summary.reviewCount > 0
                ? isEn
                  ? `${summary.reviewCount} verified comment${summary.reviewCount > 1 ? 's' : ''}`
                  : `${summary.reviewCount} avis vérifié${summary.reviewCount > 1 ? 's' : ''}`
                : isEn
                  ? 'Be the first connected buyer to rate this place'
                  : 'Soyez le premier acheteur connecté à noter ce lieu'}
            </p>
          </div>
        </div>

        {/* Strictly visible for connected users only */}
        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#053F30]"
          >
            <span className="text-[#F59E0B]">★</span>
            <span>{isEn ? 'Publish a review' : 'Publier un avis'}</span>
          </button>
        ) : null}
      </div>

      {/* Criteria breakdown bars when score exists */}
      {summary.criteriaAverages ? (
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/75 p-3 dark:border-[#223D32] dark:bg-[#091812]">
          {(
            [
              {
                label: isEn ? 'Responsiveness' : 'Réactivité',
                value: summary.criteriaAverages.responsiveness
              },
              {
                label: isEn ? 'Transparency' : 'Transparence',
                value: summary.criteriaAverages.transparency
              },
              {
                label: isEn ? 'Accuracy' : 'Fiabilité',
                value: summary.criteriaAverages.accuracy
              }
            ] as const
          ).map((metric) => (
            <div key={metric.label} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {metric.label}
                </span>
                <span className="font-black text-[#0B1F17] dark:text-white">
                  {metric.value.toFixed(1)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#E2E7DC] dark:bg-[#1B3329]">
                <div
                  className="h-full rounded-full bg-[#F59E0B]"
                  style={{ width: `${Math.min(100, (metric.value / 5) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {statusMsg ? (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
            statusMsg.tone === 'ok'
              ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-[#064E3B]/35 dark:text-[#34D399]'
              : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
          }`}
        >
          {statusMsg.text}
        </div>
      ) : null}

      {/* Connected-only inline review composer */}
      {isAuthenticated && composerOpen ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[#064E3B]/30 bg-[#F3F5EE] p-4 dark:border-[#223D32] dark:bg-[#091812]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Your rating' : 'Votre note'}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setOverallRating(n);
                    setResponsiveness(n);
                    setTransparency(n);
                    setAccuracy(n);
                  }}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black transition ${
                    overallRating >= n
                      ? 'bg-[#F59E0B] text-[#0B1F17]'
                      : 'border border-[#E2E7DC] bg-white text-[#8E9A93] dark:border-[#223D32] dark:bg-[#12271F]'
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="ml-1.5 text-xs font-black text-[#064E3B] dark:text-[#F59E0B]">
                {overallRating}.0 / 5
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            {(
              [
                { label: isEn ? 'Responsiveness' : 'Réactivité', val: responsiveness, set: setResponsiveness },
                { label: isEn ? 'Transparency' : 'Transparence', val: transparency, set: setTransparency },
                { label: isEn ? 'Accuracy' : 'Fiabilité', val: accuracy, set: setAccuracy }
              ] as const
            ).map((c) => (
              <label key={c.label} className="space-y-1">
                <span className="block font-semibold text-[#5F6E66] dark:text-[#8FA49A]">{c.label}</span>
                <select
                  value={c.val}
                  onChange={(e) => c.set(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E2E7DC] bg-white px-2 py-1.5 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <textarea
            required
            minLength={20}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder={
              isEn
                ? 'Share your on-site experience (min. 20 chars)…'
                : 'Partagez votre retour terrain (20 caractères min.)…'
            }
            className="w-full rounded-xl border border-[#E2E7DC] bg-white p-3 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-xl border border-[#E2E7DC] bg-white px-3.5 py-2 text-xs font-bold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]"
            >
              {isEn ? 'Cancel' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              {busy
                ? isEn
                  ? 'Sending…'
                  : 'Envoi…'
                : isEn
                  ? 'Publish review'
                  : 'Publier l’avis'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Comments List (displayed when there is at least 1 comment) */}
      {reviews.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {reviews.map((r) => {
            const score = typeof r.overallRating === 'number' ? r.overallRating : 5;
            return (
              <article
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-black text-white">
                        {(r.authorLabel ?? 'A').slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0B1F17] dark:text-white">
                          {r.authorLabel ?? (isEn ? 'Verified Buyer' : 'Acheteur vérifié')}
                        </p>
                        <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                          {formatDate(r.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                      ★ {score.toFixed(1)}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9]">
                    {r.comment}
                  </p>
                </div>

                {r.partnerReply ? (
                  <div className="mt-3 rounded-xl border-l-2 border-[#064E3B] bg-white/80 px-3 py-2 text-[11px] text-[#4B5B53] dark:bg-[#12271F] dark:text-[#C2D1C9]">
                    <p className="font-bold text-[#064E3B] dark:text-[#34D399]">
                      {isEn ? 'Partner reply' : 'Réponse du partenaire'}
                    </p>
                    <p className="mt-0.5">{r.partnerReply}</p>
                  </div>
                ) : null}

                {r.status === 'pending_moderation' ? (
                  <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#B45309] dark:text-[#F59E0B]">
                    <Icon name="clock" className="h-3 w-3" />
                    {isEn ? 'Pending moderation' : 'En attente de modération'}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
