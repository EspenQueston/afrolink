'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

const CONSENT_TYPES = [
  { key: 'terms', labelFr: 'Conditions générales d’utilisation', labelEn: 'Terms of Service' },
  { key: 'privacy_pipl', labelFr: 'Politique de confidentialité PIPL', labelEn: 'PIPL Privacy Policy' },
  { key: 'cross_border_transfer', labelFr: 'Transferts transfrontaliers encadrés', labelEn: 'Cross-border data transfer' },
  { key: 'search_history_sync', labelFr: 'Synchronisation favoris & recherches', labelEn: 'Sync favorites & searches' },
  { key: 'marketing', labelFr: 'Campagnes & guides sponsorisés', labelEn: 'Sponsored guides & offers' }
] as const;

interface ConsentEntry {
  id: string;
  consentType: string;
  policyVersion: string;
  granted: boolean;
  grantedAt: string;
}

export function ConsentManagerInteractive({ locale }: { locale: SupportedLocale }) {
  const [entries, setEntries] = useState<ConsentEntry[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/v1/consents', { cache: 'no-store' });
    if (res.status === 401) {
      setUnauth(true);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { items?: ConsentEntry[] };
      setEntries(data.items ?? []);
      setUnauth(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const currentStatus = (key: string): boolean => {
    const matching = entries.filter((e) => e.consentType === key);
    return matching.length > 0 ? matching[matching.length - 1]!.granted : false;
  };

  const toggleConsent = async (consentType: string, granted: boolean) => {
    const res = await fetch('/api/v1/consents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idem('cns')
      },
      body: JSON.stringify({ consentType, policyVersion: '2026.11', granted })
    });
    if (res.ok) {
      setToast(`Consentement "${consentType}" ${granted ? 'accordé' : 'révoqué'} (v2026.11) ✓`);
      await load();
    } else if (res.status === 401) {
      setUnauth(true);
    }
  };

  if (unauth) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
        <p className="font-bold text-amber-950">Connexion requise pour enregistrer vos choix</p>
        <Link
          href={`/${locale}/auth/sign-in`}
          className="mt-2 inline-block rounded-lg bg-emerald-900 px-3.5 py-2 font-bold text-white"
        >
          Se connecter →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs sm:text-sm">
      {toast ? (
        <div className="rounded-xl bg-emerald-950 px-3.5 py-2 text-xs font-semibold text-amber-200">
          {toast}
        </div>
      ) : null}

      {CONSENT_TYPES.map((item) => {
        const active = currentStatus(item.key);
        return (
          <div
            key={item.key}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
          >
            <div>
              <p className="font-bold text-slate-900">
                {locale === 'en' ? item.labelEn : item.labelFr}
              </p>
              <p className="text-[11px] text-slate-500">Version 2026.11 · Horodaté</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleConsent(item.key, !active)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                active
                  ? 'bg-emerald-800 text-white'
                  : 'border border-slate-300 bg-white text-slate-600'
              }`}
            >
              {active ? 'Activé ✓' : 'Désactivé'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
