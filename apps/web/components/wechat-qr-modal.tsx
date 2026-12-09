'use client';

import React from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export function WeChatQrModal({
  open,
  locale,
  title,
  wechatId,
  wechatQrUrl,
  onCopy,
  onClose
}: {
  open: boolean;
  locale: SupportedLocale;
  title: string;
  wechatId?: string | null;
  wechatQrUrl?: string | null;
  onCopy: () => void;
  onClose: () => void;
}) {
  const isEn = locale === 'en';

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WeChat QR"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/80 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex items-center justify-between bg-[#064E3B] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F59E0B]">
              WeChat · 微信
            </p>
            <p className="truncate text-sm font-black">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Fermer'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center p-5 text-center">
          {wechatQrUrl ? (
            <div className="w-full space-y-2">
              <div className="mx-auto inline-flex items-center justify-center rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm">
                <img
                  src={wechatQrUrl}
                  alt={`WeChat QR · ${title}`}
                  className="h-52 w-52 rounded-xl object-contain"
                />
              </div>
              <p className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Official QR · Scan directly in WeChat' : 'QR officiel · Scannez dans WeChat'}
              </p>
            </div>
          ) : (
            <div className="w-full rounded-2xl border border-dashed border-[#064E3B]/30 bg-[#F3F5EE]/70 px-4 py-5 dark:border-[#223D32] dark:bg-[#091812]">
              <p className="text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Add via WeChat ID' : 'Ajouter par ID WeChat'}
              </p>
              <p className="mt-1 text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn
                  ? 'Copy the ID below, open WeChat → + → Add Contacts.'
                  : 'Copiez l’ID ci-dessous, ouvrez WeChat → + → Ajouter un contact.'}
              </p>
            </div>
          )}

          {wechatId ? (
            <div className="mt-4 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3.5 py-2.5 dark:border-[#223D32] dark:bg-[#091812]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                WeChat ID
              </p>
              <p className="mt-0.5 select-all font-mono text-base font-black text-[#0B1F17] dark:text-white">
                {wechatId}
              </p>
            </div>
          ) : null}

          <div className="mt-4 flex w-full gap-2">
            {wechatId ? (
              <button
                type="button"
                onClick={onCopy}
                className="flex-1 rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
              >
                {isEn ? 'Copy WeChat ID' : 'Copier l’ID WeChat'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className={`${wechatId ? '' : 'flex-1'} rounded-xl border border-[#E2E7DC] px-4 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:text-white`}
            >
              {isEn ? 'Close' : 'Fermer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
