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
  mediaUrls?: string[];
  partnerReply?: string | null;
  partnerRepliedAt?: string | null;
  status: string;
  createdAt: string;
}

type ReviewCategoryFilter = 'all' | 'good' | 'neutral' | 'bad' | 'media';

function matchesReviewCategory(r: PlaceReviewItem, cat: ReviewCategoryFilter): boolean {
  const score = typeof r.overallRating === 'number' ? r.overallRating : 5;
  if (cat === 'all') return true;
  if (cat === 'good') return score >= 4;
  if (cat === 'neutral') return score >= 2.5 && score < 4;
  if (cat === 'bad') return score < 2.5;
  if (cat === 'media') {
    return (
      (Array.isArray(r.mediaUrls) && r.mediaUrls.length > 0) ||
      /\b(photo|photos|vidéo|video|image|images)\b/i.test(r.comment)
    );
  }
  return true;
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
  const [activeCategory, setActiveCategory] = useState<ReviewCategoryFilter>('all');
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [overallRating, setOverallRating] = useState(5);
  const [responsiveness, setResponsiveness] = useState(5);
  const [transparency, setTransparency] = useState(5);
  const [accuracy, setAccuracy] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [eligibleInteraction, setEligibleInteraction] = useState<{
    type: 'accepted_request_assignment' | 'logged_contact_event';
    id: string;
  } | null | undefined>(undefined);

  const checkReviewEligibility = async () => {
    try {
      const res = await fetch(`/api/v1/listings/${encodeURIComponent(slug)}/reviews`, {
        cache: 'no-store'
      });
      if (!res.ok) {
        setEligibleInteraction(null);
        return null;
      }
      const data = (await res.json()) as {
        eligibleInteraction?: {
          type: 'accepted_request_assignment' | 'logged_contact_event';
          id: string;
        } | null;
      };
      const found = data.eligibleInteraction ?? null;
      setEligibleInteraction(found);
      return found;
    } catch {
      setEligibleInteraction(null);
      return null;
    }
  };

  const summary = useMemo(
    () => (reviews === initialReviews ? initialSummary : computeLocalSummary(reviews)),
    [reviews, initialReviews, initialSummary]
  );

  const sortedReviews = useMemo(
    () =>
      [...reviews].sort((a, b) => {
        const scoreDiff = (b.overallRating ?? 5) - (a.overallRating ?? 5);
        if (scoreDiff !== 0) return scoreDiff;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }),
    [reviews]
  );

  const categoryCounts = useMemo(
    () => ({
      all: sortedReviews.length,
      good: sortedReviews.filter((r) => matchesReviewCategory(r, 'good')).length,
      neutral: sortedReviews.filter((r) => matchesReviewCategory(r, 'neutral')).length,
      bad: sortedReviews.filter((r) => matchesReviewCategory(r, 'bad')).length,
      media: sortedReviews.filter((r) => matchesReviewCategory(r, 'media')).length
    }),
    [sortedReviews]
  );

  const filteredReviews = useMemo(
    () => sortedReviews.filter((r) => matchesReviewCategory(r, activeCategory)),
    [sortedReviews, activeCategory]
  );

  const visibleReviews = showAllReviews ? filteredReviews : filteredReviews.slice(0, 1);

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
      const verified =
        eligibleInteraction !== undefined ? eligibleInteraction : await checkReviewEligibility();
      if (!verified) {
        setStatusMsg({
          tone: 'err',
          text: isEn
            ? 'Contact this listing first (Encrypted Chat, WhatsApp, or on-site QR) to publish a verified review.'
            : 'Contactez d’abord cet établissement (Messagerie directe, WhatsApp ou scan QR sur place) pour publier un avis vérifié.'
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
          traceableInteractionType: verified.type,
          traceableInteractionId: verified.id,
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
            {summary.reviewCount > 0 ? (
              <p className="text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn
                  ? `${summary.reviewCount} verified comment${summary.reviewCount > 1 ? 's' : ''}`
                  : `${summary.reviewCount} avis vérifié${summary.reviewCount > 1 ? 's' : ''}`}
              </p>
            ) : null}
          </div>
        </div>

        {/* Strictly visible for connected users only */}
        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => {
              const next = !composerOpen;
              setComposerOpen(next);
              if (next) void checkReviewEligibility();
            }}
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
                label: isEn ? 'Response' : 'Réactivité',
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

      {/* Review Category Filter Pills + Top Best Review (with "See all reviews" toggle) */}
      {reviews.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { key: 'all' as const, label: isEn ? 'All' : 'Tous', count: categoryCounts.all },
                { key: 'good' as const, label: isEn ? 'Good' : 'Positifs', count: categoryCounts.good },
                { key: 'neutral' as const, label: isEn ? 'Neutral' : 'Neutres', count: categoryCounts.neutral },
                { key: 'bad' as const, label: isEn ? 'Bad' : 'Négatifs', count: categoryCounts.bad },
                { key: 'media' as const, label: isEn ? 'Photo / Video' : 'Photo / Vidéo', count: categoryCounts.media }
              ] as const
            ).map((tab) => {
              const active = activeCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(tab.key);
                    setShowAllReviews(false);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          {visibleReviews.length === 0 ? (
            <p className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-4 py-3 text-xs font-medium text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
              {isEn ? 'No reviews in this category yet.' : 'Aucun avis dans cette catégorie.'}
            </p>
          ) : (
            <div className={`grid gap-3 ${showAllReviews && visibleReviews.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
              {visibleReviews.map((r, idx) => {
                const score = typeof r.overallRating === 'number' ? r.overallRating : 5;
                return (
                  <article
                    key={r.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-black text-white">
                            {(r.authorLabel ?? 'A').slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#0B1F17] dark:text-white">
                              {r.authorLabel ?? (isEn ? 'Verified Buyer' : 'Acheteur vérifié')}
                            </p>
                            <p className="text-[10px] text-[#5F6E66] dark:text-[#8FA49A]">
                              {formatDate(r.createdAt)}
                              {!showAllReviews && idx === 0 && activeCategory === 'all'
                                ? isEn
                                  ? ' · Top review'
                                  : ' · Meilleur avis'
                                : ''}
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
          )}

          {filteredReviews.length > 1 ? (
            <button
              type="button"
              onClick={() => setShowAllReviews((v) => !v)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#064E3B]/25 bg-[#F3F5EE] py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:border-[#064E3B] hover:bg-[#ECFDF5] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
            >
              <span>
                {showAllReviews
                  ? isEn
                    ? 'Show top review only'
                    : 'Afficher uniquement le meilleur avis'
                  : isEn
                    ? `See all reviews (${filteredReviews.length})`
                    : `Voir tous les avis (${filteredReviews.length})`}
              </span>
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
