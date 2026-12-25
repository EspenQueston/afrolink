import React from 'react';
import Image from 'next/image';
import { getAuthDictionary, type PublicLocale } from '@afrolink/i18n';

/**
 * Unified pure-emerald Auth frame:
 * - Desktop: sleek 2-column elevated split card (Guangzhou photo + emerald overlay | crisp form)
 * - Mobile: clean centered card with generous breathing room and zero visual clutter
 */
export function AuthFrame({
  locale,
  intent,
  children
}: {
  locale: PublicLocale;
  intent?: string | null;
  children: React.ReactNode;
}) {
  const t = getAuthDictionary(locale);
  const isEn = locale === 'en';
  const isPartnerIntent = intent === 'partner';
  return (
    <div className="mx-auto w-full max-w-[440px] overflow-hidden rounded-[28px] border border-[#064E3B]/15 bg-white/95 shadow-[0_24px_60px_-24px_rgba(4,47,36,0.45)] backdrop-blur-xl motion-safe:animate-[afl-rise_.4s_ease-out] dark:border-emerald-400/20 dark:bg-[#081F17]/90 lg:grid lg:max-w-4xl lg:min-h-[580px] lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative hidden overflow-hidden lg:block">
        <Image
          src="/images/auth-guangzhou.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 460px, 0px"
          className="scale-105 object-cover motion-safe:animate-[afl-drift_24s_ease-in-out_infinite_alternate]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#031B14] via-[#064E3B]/65 to-[#064E3B]/20" />
        <div className="absolute inset-x-0 bottom-0 p-9 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/afrolink-app-icon.png"
            alt=""
            width={44}
            height={44}
            className="mb-5 h-11 w-11 rounded-xl ring-1 ring-emerald-300/35"
          />
          <p className="max-w-xs text-[26px] font-extrabold leading-[1.16] tracking-tight">{t.panel.title}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {t.panel.points.map((p) => (
              <li
                key={p}
                className="flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-[#064E3B]/55 px-3 py-1.5 text-[12px] font-semibold text-emerald-50 backdrop-blur-sm"
              >
                <svg className="h-3.5 w-3.5 text-emerald-300" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path
                    d="M3 8.5 6.5 12 13 4.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="flex items-center justify-center p-6 sm:p-8 lg:p-10">
        <div className="w-full max-w-[360px] space-y-4">
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-bold ${
              isPartnerIntent
                ? 'border-[#F59E0B]/40 bg-[#FEF3C7]/70 text-[#0B1F17] dark:border-[#F59E0B]/30 dark:bg-[#F59E0B]/15 dark:text-[#FDE68A]'
                : 'border-[#DCE5DD] bg-[#F3F5EE]/80 text-[#4B5B53] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#9EB3A9]'
            }`}
          >
            <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#064E3B] dark:bg-[#F59E0B]" />
            <span>
              {isEn
                ? 'One AfroLink account · Client & Partner Studio'
                : 'Compte unique AfroLink · Client & Espace Partenaire'}
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
