'use client';

import React, { useState } from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import type { TrustLevel } from '@afrolink/schemas';

const LEVEL_EXPLAIN: Record<TrustLevel, { fr: string; en: string }> = {
  performance_observed: {
    fr: 'Identité KYB, localisation et interactions réelles vérifiées par AfroLink.',
    en: 'KYB identity, location and verified interactions checked by AfroLink.'
  },
  identity_checked: {
    fr: 'Pièces d’entreprise (licence chinoise / KYB) et contacts vérifiés.',
    en: 'Business registration (KYB) and official contacts verified.'
  },
  location_checked: {
    fr: 'Adresse physique et coordonnées GPS contrôlées sur place dans le Guangdong.',
    en: 'Physical address and GPS coordinates verified on-site in Guangdong.'
  },
  claimed: {
    fr: 'Fiche revendiquée par le prestataire — vérification KYB en cours.',
    en: 'Listing claimed by provider — KYB verification in progress.'
  },
  unclaimed: {
    fr: 'Information publique répertoriée — non encore revendiquée par le prestataire.',
    en: 'Public directory entry — not yet claimed by the provider.'
  },
  expired: {
    fr: 'Vérification expirée — re-contrôle périodique programmé.',
    en: 'Verification expired — periodic re-check scheduled.'
  },
  suspended: {
    fr: 'Fiche temporairement suspendue par la modération AfroLink.',
    en: 'Listing temporarily suspended by AfroLink moderation.'
  }
};

export function TrustExplainerPill({
  trustLevel,
  locale
}: {
  trustLevel: TrustLevel;
  locale: PublicLocale;
}) {
  const [open, setOpen] = useState(false);
  const isEn = locale === 'en';
  const info = LEVEL_EXPLAIN[trustLevel] ?? LEVEL_EXPLAIN.unclaimed;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={isEn ? 'What does this badge mean?' : 'Que signifie ce badge ?'}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#DCE5DD] bg-[#F3F5EE] text-[10px] font-black text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#132A20] dark:text-[#34D399]"
      >
        ?
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl border border-[#DCE5DD] bg-white p-5 text-xs shadow-2xl dark:border-[#223D32] dark:bg-[#0D1E17]"
          >
            <div className="flex items-center justify-between">
              <p className="font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'AfroLink Trust Signal' : 'Badge de confiance AfroLink'}
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3F5EE] font-bold text-[#0B1F17] dark:bg-[#132A20] dark:text-white"
              >
                ✕
              </button>
            </div>
            <p className="font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
              {isEn ? info.en : info.fr}
            </p>
            <ul className="space-y-1.5 text-[11px] text-[#4B5B53] dark:text-[#A3B8AE]">
              <li>
                •{' '}
                {isEn
                  ? 'Paid promotion never grants a verified badge.'
                  : 'La promotion payante ne donne jamais un badge vérifié.'}
              </li>
              <li>
                •{' '}
                {isEn
                  ? 'Verification checks identity/location — it is not a guarantee of transaction outcome.'
                  : 'La vérification atteste l’identité/lieu, mais ne garantit pas le résultat commercial.'}
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full rounded-xl bg-[#064E3B] py-2 text-xs font-extrabold text-white"
            >
              {isEn ? 'Got it' : 'Compris'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
