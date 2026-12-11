import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { resolvePublicLocale } from '@afrolink/i18n';
import { DeleteAccountPanel } from '../../../../components/delete-account-panel';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const isEn = locale === 'en';
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'https://afrolink.app';
  return {
    title: isEn ? 'Delete Your AfroLink Account' : 'Supprimer votre compte AfroLink',
    description: isEn
      ? 'Request permanent deletion of your AfroLink account and associated personal data.'
      : 'Demandez la suppression définitive de votre compte AfroLink et de vos données personnelles.',
    alternates: {
      canonical: `${baseUrl}/${locale}/legal/delete-account`,
      languages: {
        fr: `${baseUrl}/fr/legal/delete-account`,
        en: `${baseUrl}/en/legal/delete-account`
      }
    }
  };
}

export default async function LegalDeleteAccountPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const isEn = locale === 'en';

  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B]">
          AfroLink · {isEn ? 'Account & Data Rights' : 'Compte & Droits Données'}
        </p>
        <h1 className="text-2xl font-extrabold text-[#0B1A16]">
          {isEn ? 'Delete Your AfroLink Account' : 'Supprimer votre compte AfroLink'}
        </h1>
        <p className="text-sm text-slate-600">
          {isEn
            ? 'In accordance with Google Play, Apple App Store, GDPR, and PIPL requirements, you may permanently delete your AfroLink account at any time.'
            : 'Conformément aux exigences Google Play, Apple App Store, RGPD et PIPL, vous pouvez supprimer définitivement votre compte AfroLink à tout moment.'}
        </p>
      </div>

      <DeleteAccountPanel locale={locale} />

      <section className="space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-700">
        <h2 className="text-base font-bold text-[#0B1A16]">
          {isEn ? 'What data is deleted' : 'Données supprimées'}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm text-slate-600">
          <li>
            {isEn
              ? 'Account profile (name, email, phone number, language preferences).'
              : 'Profil du compte (nom, email, numéro de téléphone, préférences de langue).'}
          </li>
          <li>
            {isEn
              ? 'Saved places, favorites, sourcing trips, and push notification tokens.'
              : 'Favoris, parcours sourcing enregistrés et jetons de notifications push.'}
          </li>
          <li>
            {isEn
              ? 'Active sessions across Web and Mobile devices.'
              : 'Sessions actives sur tous vos appareils Web et Mobile.'}
          </li>
        </ul>
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-5 text-sm text-slate-700">
        <h2 className="text-base font-bold text-[#0B1A16]">
          {isEn ? 'Data retained for legal & security obligations' : 'Données conservées pour obligations légales'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          {isEn
            ? 'Anonymized security audit logs and partner business verification records required by law may be retained without personal identifiers.'
            : 'Les journaux d’audit de sécurité anonymisés et les justificatifs légaux de vérification entreprise peuvent être conservés sans identifiants personnels.'}
        </p>
      </section>

      <section className="space-y-2 border-t border-slate-200 pt-5 text-xs sm:text-sm text-slate-600">
        <p>
          {isEn
            ? 'Need manual assistance (for example, if you no longer have access to your account)? Email '
            : 'Besoin d’une suppression manuelle (par exemple si vous n’avez plus accès à votre compte) ? Écrivez à '}
          <a href="mailto:contact@afrolink.app" className="font-bold text-[#064E3B] underline">
            contact@afrolink.app
          </a>
          {isEn ? ' — requests are processed within 72 hours.' : ' — traitement sous 72 heures ouvrées.'}
        </p>
        <p>
          <Link href={`/${locale}/legal/privacy`} className="font-semibold text-[#064E3B] underline">
            {isEn ? '← Back to Privacy Policy' : '← Retour à la politique de confidentialité'}
          </Link>
        </p>
      </section>
    </article>
  );
}
