import React from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { PlaceReviewsSection } from '@/components/place-reviews-section';
import { QrCheckinVerifier } from '@/components/qr-checkin-verifier';

async function resolveViewer() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return { isAuthenticated: false, displayName: null as string | null };
    const verified = await verifySignedSessionCookie(rawToken);
    if (!verified || verified.isBlocked || verified.recoveryOnly) {
      return { isAuthenticated: false, displayName: null as string | null };
    }
    const hydrated = await hydrateActor(verified);
    if (!hydrated || hydrated.isBlocked || hydrated.recoveryOnly) {
      return { isAuthenticated: false, displayName: null as string | null };
    }
    return {
      isAuthenticated: true,
      displayName: hydrated.email ? hydrated.email.split('@')[0] ?? null : null
    };
  } catch {
    return { isAuthenticated: false, displayName: null as string | null };
  }
}

export default async function PlaceReviewPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale: rawLocale, slug }, rawQuery] = await Promise.all([params, searchParams]);
  const locale = resolvePublicLocale(rawLocale);
  const qrToken = typeof rawQuery.qr === 'string' && rawQuery.qr.trim() ? rawQuery.qr.trim() : null;
  const isEn = locale === 'en';

  const [repos, viewer] = [
    createDataAccess({ mode: resolveExecutionMode(), actor: null }),
    await resolveViewer()
  ];
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) notFound();

  const ratingSummary = listing.ratingSummary ?? {
    averageScore: null,
    reviewCount: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    criteriaAverages: null
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/${locale}/places/${listing.slug}`}
          className="text-xs font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
        >
          ← {listing.commonName ?? listing.title}
        </Link>
      </div>

      {!viewer.isAuthenticated ? (
        <div className="space-y-4 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-6 text-center shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
          <p className="text-lg font-black text-[#0B1F17] dark:text-white">
            {isEn ? 'Sign in required to publish a review' : 'Connexion requise pour publier un avis'}
          </p>
          <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn
              ? 'Only signed-in AfroLink members can rate and review verified places.'
              : 'Seuls les membres connectés AfroLink peuvent noter et commenter une fiche.'}
          </p>
          <Link
            href={`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/places/${listing.slug}/review`)}`}
            className="inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
          >
            {isEn ? 'Sign in' : 'Connexion'}
          </Link>
        </div>
      ) : (
        <>
          {qrToken ? (
            <QrCheckinVerifier locale={locale} slug={listing.slug} qrToken={qrToken} />
          ) : null}
          <PlaceReviewsSection
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            initialReviews={listing.reviews}
            initialSummary={ratingSummary}
            isAuthenticated
            viewerName={viewer.displayName}
          />
        </>
      )}
    </section>
  );
}
