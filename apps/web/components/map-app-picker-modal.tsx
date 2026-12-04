'use client';

import React, { useState } from 'react';
import {
  EXTERNAL_MAP_APPS,
  getPreferredMapUrl,
  type ExternalMapLinks,
  type PreferredMapApp
} from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export function MapAppPickerModal({
  open,
  locale,
  title,
  addressZh,
  addressTranslated,
  links,
  currentPreferred,
  onSelect,
  onClose
}: {
  open: boolean;
  locale: SupportedLocale;
  title: string;
  addressZh: string;
  addressTranslated: string;
  links: ExternalMapLinks;
  currentPreferred: PreferredMapApp | null;
  onSelect: (app: PreferredMapApp, remember: boolean) => void;
  onClose: () => void;
}) {
  const [remember, setRemember] = useState(true);
  const isEn = locale === 'en';

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Choose your maps app' : 'Choisir votre application GPS'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1F17]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-5 shadow-2xl dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
              {isEn ? 'Open address in Maps' : 'Ouvrir l’adresse dans'}
            </p>
            <h3 className="mt-1 truncate text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
              {title}
            </h3>
            <p lang="zh-CN" className="mt-1 text-sm font-bold text-[#064E3B] dark:text-emerald-300">
              {addressZh}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{addressTranslated}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Fermer'}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-2">
          {EXTERNAL_MAP_APPS.map((app) => {
            const href = getPreferredMapUrl(links, app.id);
            const isCurrent = currentPreferred === app.id;
            return (
              <a
                key={app.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onSelect(app.id, remember)}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                  isCurrent
                    ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-emerald-400 dark:bg-emerald-950/50'
                    : 'border-[#E2E7DC] bg-[#F3F5EE]/70 hover:border-[#064E3B] hover:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-emerald-400'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B1F17] dark:text-[#F3F6F1]">{app.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? app.regionHintEn : app.regionHintFr}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-[#064E3B] dark:text-emerald-300">
                  {isCurrent ? (
                    <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] text-white">
                      {isEn ? 'Default' : 'Favori'}
                    </span>
                  ) : null}
                  <Icon name="external" className="h-4 w-4" />
                </div>
              </a>
            );
          })}
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#064E3B]"
          />
          <span>
            {isEn
              ? 'Remember as my default Maps app for all addresses'
              : 'Mémoriser comme application GPS par défaut pour toutes les adresses'}
          </span>
        </label>
      </div>
    </div>
  );
}
