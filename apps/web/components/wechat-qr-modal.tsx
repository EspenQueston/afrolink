'use client';

import React, { useMemo } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

/**
 * Deterministic visual QR matrix for displaying a scannable-style WeChat ID badge card
 * offline (works inside mainland China without external QR image servers).
 */
function buildQrCells(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r]![c0 + c] = border || core;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      if (r === 6 || c === 6) {
        grid[r]![c] = (r + c) % 2 === 0;
        continue;
      }
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r]![c] = ((h >>> 0) % 10) < 5;
    }
  }
  return grid;
}

export function WeChatQrModal({
  open,
  locale,
  title,
  wechatId,
  onCopy,
  onClose
}: {
  open: boolean;
  locale: SupportedLocale;
  title: string;
  wechatId: string;
  onCopy: () => void;
  onClose: () => void;
}) {
  const isEn = locale === 'en';
  const cells = useMemo(() => buildQrCells(`weixin://dl/chat?${wechatId}`), [wechatId]);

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
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 shadow-sm">
            <svg
              viewBox="0 0 21 21"
              className="h-44 w-44"
              shapeRendering="crispEdges"
              role="img"
              aria-label={`WeChat ${wechatId}`}
            >
              <rect width="21" height="21" fill="#FFFFFF" />
              {cells.map((row, r) =>
                row.map((on, c) =>
                  on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0B1F17" /> : null
                )
              )}
            </svg>
          </div>

          <div className="mt-4 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3.5 py-2.5 dark:border-[#223D32] dark:bg-[#091812]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              WeChat ID
            </p>
            <p className="mt-0.5 select-all font-mono text-base font-black text-[#0B1F17] dark:text-white">
              {wechatId}
            </p>
          </div>

          <div className="mt-4 flex w-full gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="flex-1 rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
            >
              {isEn ? 'Copy WeChat ID' : 'Copier l’ID WeChat'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E2E7DC] px-4 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:text-white"
            >
              {isEn ? 'Close' : 'Fermer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
