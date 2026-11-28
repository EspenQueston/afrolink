import React from 'react';
import Image from 'next/image';
import { getAuthDictionary, type PublicLocale } from '@afrolink/i18n';

/**
 * Two-column auth layout on large screens (photo of Guangzhou + form),
 * form only on phones, where the page already sits in the app frame.
 */
export function AuthFrame({ locale, children }: { locale: PublicLocale; children: React.ReactNode }) {
  const t = getAuthDictionary(locale);
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 lg:min-h-[640px] lg:grid-cols-[1.05fr_1fr] lg:gap-12">
      <aside className="relative hidden overflow-hidden rounded-[28px] lg:block">
        <Image
          src="/images/auth-guangzhou.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 520px, 0px"
          className="scale-105 object-cover motion-safe:animate-[afl-drift_24s_ease-in-out_infinite_alternate]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F17] via-[#064E3B]/55 to-[#064E3B]/10" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/afrolink-app-icon.png" alt="" width={44} height={44} className="mb-6 h-11 w-11 rounded-xl ring-1 ring-white/25" />
          <p className="max-w-sm text-[28px] font-extrabold leading-[1.15] tracking-tight">{t.panel.title}</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {t.panel.points.map((p) => (
              <li
                key={p}
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[13px] font-semibold backdrop-blur-sm"
              >
                <svg className="h-3.5 w-3.5 text-[#F59E0B]" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M3 8.5 6.5 12 13 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="flex items-start justify-center sm:items-center">
        <div className="w-full max-w-[400px] rounded-[24px] bg-white p-6 shadow-[0_1px_0_#E8E0C9,0_20px_50px_-30px_rgba(11,31,23,0.35)] motion-safe:animate-[afl-rise_.45s_ease-out] sm:p-8 lg:bg-transparent lg:p-0 lg:shadow-none">
          {children}
        </div>
      </div>
    </div>
  );
}
