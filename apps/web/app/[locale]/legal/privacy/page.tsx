import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'https://afrolink.app';
  return {
    title: `${dict.legal.privacyTitle} | AfroLink`,
    description: dict.legal.privacyTitle,
    alternates: {
      canonical: `${baseUrl}/${locale}/legal/privacy`,
      languages: { fr: `${baseUrl}/fr/legal/privacy`, en: `${baseUrl}/en/legal/privacy` }
    }
  };
}

export default async function LegalPrivacyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  return (
    <article className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-[#0B1A16]">{dict.legal.privacyTitle}</h1>

      <p className="text-sm text-slate-700">
        {isEn
          ? 'Data Minimization (PIPL / GDPR): AfroLink never collects passports or government IDs on regular user profiles. Inquiry contact details are encrypted with AES-256-GCM and shared only with explicit user consent.'
          : 'Minimisation des données personnelles (PIPL / RGPD) : AfroLink ne collecte jamais de passeport ni de pièce d’identité sur les profils utilisateurs. Les coordonnées vérifiées d’une demande sont chiffrées en AES-256-GCM et ne sont révélées qu’après consentement explicite.'}
      </p>

      <section className="space-y-2 text-sm text-slate-700">
        <h2 className="text-base font-bold text-[#0B1A16]">
          {isEn ? 'Data we collect' : 'Données collectées'}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm text-slate-600">
          <li>
            {isEn
              ? 'Account & Contact Info: email address, display name, and optional phone/WhatsApp number when submitting a booking or quote.'
              : 'Compte & Contact : adresse email, nom affiché et téléphone/WhatsApp uniquement lors d’une réservation ou demande de devis.'}
          </li>
          <li>
            {isEn
              ? 'Location (When In Use only): optional approximate/precise location solely to calculate distance to Guangdong markets and providers — never tracked in the background and never sold.'
              : 'Localisation (uniquement en cours d’utilisation) : calcul ponctuel de distance vers les marchés et prestataires du Guangdong — aucun suivi en arrière-plan, aucune revente.'}
          </li>
          <li>
            {isEn
              ? 'Partner Media & KYB: photos or business licenses uploaded voluntarily by service providers (stored in private encrypted buckets with short-lived signed URLs).'
              : 'Médias & KYB Partenaires : photos ou licences professionnelles déposées volontairement par les prestataires (stockage privé avec URL signées à durée limitée ≤ 120s).'}
          </li>
          <li>
            {isEn
              ? 'Push Notification Tokens: used solely for request status updates; promotional notifications are opt-in and disabled by default.'
              : 'Jetons Push : utilisés uniquement pour le suivi de vos demandes ; les notifications promotionnelles sont désactivées par défaut.'}
          </li>
        </ul>
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-700">
        <h2 className="text-base font-bold text-[#0B1A16]">
          {isEn ? 'Your rights (Export & Deletion)' : 'Vos droits (Export & Suppression)'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          {isEn
            ? 'You may export your personal data (JSON), revoke consent, or permanently delete your account at any time from the mobile app or via the web deletion portal.'
            : 'Vous disposez à tout moment d’un droit d’export JSON, de retrait de consentement et de suppression définitive de votre compte depuis l’application mobile ou le portail web dédié.'}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href={`/${locale}/legal/delete-account`}
            className="inline-flex rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#053d2e] transition"
          >
            {isEn ? 'Delete my account →' : 'Supprimer mon compte →'}
          </Link>
          <a
            href="mailto:contact@afrolink.app"
            className="inline-flex rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            contact@afrolink.app
          </a>
        </div>
      </section>
    </article>
  );
}
