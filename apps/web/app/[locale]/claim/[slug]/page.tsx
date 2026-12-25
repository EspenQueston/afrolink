import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { ClaimFormInteractive } from '@/components/claim-form-interactive';

export default async function ClaimListingPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const isEn = locale === 'en';
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) notFound();

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const actor = rawToken ? await verifySignedSessionCookie(rawToken) : null;
  const isAuthenticated = Boolean(actor && !actor.isBlocked && !actor.recoveryOnly);
  const returnPath = `/${locale}/claim/${listing.slug}`;
  const listingName = listing.commonName ?? listing.title;

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <Link
        href={`/${locale}/places/${listing.slug}`}
        className="inline-block text-xs font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
      >
        ← {listingName}
      </Link>

      <div className="space-y-5 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-8">
        <div>
          <span className="inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
            KYB · AfroLink
          </span>
          <h1 className="mt-2 text-xl font-black text-[#0B1F17] dark:text-white sm:text-2xl">
            {isEn ? 'Claim this listing' : 'Revendiquer cette fiche'}
          </h1>
          <p className="mt-1 text-sm font-bold text-[#064E3B] dark:text-[#34D399]">
            {listingName}
          </p>
        </div>

        {isAuthenticated ? (
          <ClaimFormInteractive locale={locale} listingId={listing.id} />
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-5 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="space-y-1.5">
              <p className="text-sm font-black text-[#0B1F17] dark:text-white">
                {isEn
                  ? 'Sign in to verify ownership'
                  : 'Connectez-vous pour revendiquer cette entreprise'}
              </p>
              <p className="text-xs font-medium text-[#5F6E66] dark:text-[#9EB3A9]">
                {isEn
                  ? 'One AfroLink account unlocks your Partner Studio automatically once approved. You will return right here after signing in.'
                  : 'Un seul compte AfroLink débloque automatiquement votre Espace Partenaire après validation. Vous reviendrez directement ici après connexion.'}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                href={`/${locale}/auth/sign-in?intent=partner&next=${encodeURIComponent(returnPath)}`}
                className="flex items-center justify-center rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#053D2E]"
              >
                {isEn ? 'Sign in →' : 'Se connecter →'}
              </Link>
              <Link
                href={`/${locale}/auth/sign-up?intent=partner&next=${encodeURIComponent(returnPath)}`}
                className="flex items-center justify-center rounded-xl border border-[#064E3B] bg-white px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#34D399] dark:bg-[#0D2119] dark:text-[#34D399]"
              >
                {isEn ? 'Create an account' : 'Créer un compte'}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
