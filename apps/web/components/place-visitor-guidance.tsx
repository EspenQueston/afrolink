'use client';

import React, { useState } from 'react';
import type { LocalizedVisitorGuidance } from '@afrolink/config/guangdong';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

export function PlaceVisitorGuidance({
  locale,
  guidance
}: {
  locale: SupportedLocale;
  guidance: LocalizedVisitorGuidance;
}) {
  const isEn = locale === 'en';
  const [tipsOpen, setTipsOpen] = useState(false);

  const specs = [
    {
      icon: 'briefcase' as const,
      label: isEn ? 'Trade' : 'Type',
      value: guidance.tradeMode
    },
    {
      icon: 'markets' as const,
      label: 'MOQ',
      value: guidance.typicalMoq
    },
    {
      icon: 'clock' as const,
      label: isEn ? 'Best time' : 'Créneau',
      value: guidance.bestVisitWindow
    },
    {
      icon: 'check' as const,
      label: isEn ? 'Payment' : 'Paiement',
      value: guidance.paymentModes
    }
  ];

  return (
    <section
      aria-label={isEn ? 'Visitor essentials' : 'Infos pratiques'}
      className="rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1]">
          {isEn ? 'Buyer Essentials' : 'Repères acheteur'}
        </h2>
        <button
          type="button"
          onClick={() => setTipsOpen((v) => !v)}
          aria-expanded={tipsOpen}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#064E3B]/20 bg-[#F3F5EE] px-3 py-1 text-[11px] font-bold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
        >
          <span>{isEn ? 'Tips' : 'Conseils'} ({guidance.tips.length})</span>
          <span className="text-[10px]">{tipsOpen ? '▴' : '▾'}</span>
        </button>
      </div>

      {/* Compact 2x2 / 4-col Spec Grid — scannable at a glance, zero prose bloat */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {specs.map((spec) => (
          <div
            key={spec.label}
            className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              <Icon name={spec.icon} className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#F59E0B]" />
              <span>{spec.label}</span>
            </div>
            <p className="mt-1 text-xs font-extrabold leading-snug text-[#0B1F17] dark:text-[#F3F6F1]">
              {spec.value}
            </p>
          </div>
        ))}
      </div>

      {/* Collapsible 3 micro-tips */}
      {tipsOpen && guidance.tips.length > 0 ? (
        <ul className="mt-3 space-y-1.5 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
          {guidance.tips.map((tip) => (
            <li
              key={tip}
              className="flex items-start gap-2 text-xs font-medium text-[#4B5B53] dark:text-[#C2D1C9]"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
