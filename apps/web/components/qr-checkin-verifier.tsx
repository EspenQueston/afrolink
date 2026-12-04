'use client';

import React, { useEffect, useState } from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export function QrCheckinVerifier({
  locale,
  slug,
  qrToken
}: {
  locale: PublicLocale;
  slug: string;
  qrToken: string;
}) {
  const isEn = locale === 'en';
  const [state, setState] = useState<'verifying' | 'verified' | 'error'>('verifying');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const key = `qr-checkin-${slug.slice(0, 24)}-${qrToken.slice(0, 24)}`;
    fetch(`/api/v1/listings/${encodeURIComponent(slug)}/qr-checkin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key
      },
      body: JSON.stringify({ token: qrToken })
    })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) {
          setState('verified');
        } else {
          const data = (await res.json().catch(() => ({}))) as { message?: string };
          setState('error');
          setMessage(data.message ?? (isEn ? 'Invalid or expired QR code.' : 'QR code invalide ou expiré.'));
        }
      })
      .catch(() => {
        if (active) {
          setState('error');
          setMessage(isEn ? 'Could not verify QR code.' : 'Vérification QR impossible.');
        }
      });

    return () => {
      active = false;
    };
  }, [slug, qrToken, isEn]);

  if (state === 'verifying') {
    return (
      <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] px-4 py-3 text-xs font-bold text-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#34D399]">
        {isEn ? 'Verifying on-site Partner QR check-in…' : 'Vérification du QR Partenaire sur site…'}
      </div>
    );
  }

  if (state === 'verified') {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-[#ECFDF5] px-4 py-3 text-xs font-extrabold text-[#064E3B] dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-[#34D399]">
        <Icon name="check" className="h-4 w-4 shrink-0 text-[#F59E0B]" />
        <span>
          {isEn
            ? 'On-site visit verified via Partner QR — your review will carry the Verified Interaction badge.'
            : 'Visite sur site confirmée via QR Partenaire — votre avis portera le badge Interaction vérifiée.'}
        </span>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 bg-[#FEF3C7] px-4 py-3 text-xs font-bold text-[#92400E]"
    >
      {message}
    </div>
  );
}
