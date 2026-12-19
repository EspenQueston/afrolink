'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import {
  getLegalDocument,
  LEGAL_TABS,
  type LegalDocKey
} from '@/lib/legal-content';

export function LegalDocLayout({
  locale,
  docKey
}: {
  locale: PublicLocale;
  docKey: LegalDocKey;
}) {
  const isEn = locale === 'en';
  const doc = getLegalDocument(locale, docKey);
  const tabs = LEGAL_TABS[isEn ? 'en' : 'fr'];
  const [activeId, setActiveId] = useState(doc.sections[0]?.id ?? '');

  useEffect(() => {
    setActiveId(doc.sections[0]?.id ?? '');
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target.id) setActiveId(visible.target.id);
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0.05 }
    );
    for (const s of doc.sections) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [doc]);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-2.5 py-4 sm:space-y-7 sm:px-4 sm:py-7">
      {/* Emerald Hero Banner — matching /about visual grammar */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#064E3B] p-5 text-white shadow-[0_18px_46px_rgba(6,78,59,0.18)] sm:rounded-[28px] sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#F59E0B]/15 blur-2xl" />
        <div className="relative space-y-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[11px] font-bold text-white/75"
          >
            <Link href={`/${locale}`} className="hover:text-white">
              {isEn ? 'Home' : 'Accueil'}
            </Link>
            <span>/</span>
            <span className="text-[#F59E0B]">{doc.title}</span>
          </nav>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#F59E0B]">
            <Icon name="check" className="h-3.5 w-3.5" />
            {doc.badge}
          </span>

          <h1 className="text-2xl font-black tracking-tight sm:text-4xl">{doc.title}</h1>
          <p className="max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
            {doc.subtitle}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {/* Legal Document Switcher Tabs */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {tabs.map((tab) => {
                const active = tab.key === docKey;
                return (
                  <Link
                    key={tab.key}
                    href={`/${locale}${tab.href}`}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? 'bg-[#F59E0B] text-[#0B1F17]'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
              <Link
                href={`/${locale}/legal/delete-account`}
                className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90 hover:bg-white/20"
              >
                {isEn ? 'Delete account' : 'Supprimer mon compte'}
              </Link>
            </div>
            <span className="text-[11px] font-semibold text-white/70">{doc.updatedAt}</span>
          </div>
        </div>
      </section>

      {/* Mobile Horizontal Quick-Jump TOC */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {doc.sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
              activeId === s.id
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#C2D1C9]'
            }`}
          >
            {s.title}
          </a>
        ))}
      </div>

      {/* Desktop 2-Column Layout (Sticky Sidebar TOC + Section Cards) matching /about */}
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        <aside className="sticky top-24 hidden rounded-[20px] border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] lg:block">
          <p className="mb-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'On this page' : 'Sommaire'}
          </p>
          <nav className="space-y-1">
            {doc.sections.map((s) => {
              const active = activeId === s.id;
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#4B5B53] hover:bg-[#F3F5EE] hover:text-[#0B1F17] dark:text-[#C2D1C9] dark:hover:bg-[#12271F]'
                  }`}
                >
                  <Icon
                    name={s.icon}
                    className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#F59E0B]' : 'text-[#064E3B] dark:text-[#34D399]'}`}
                  />
                  <span className="truncate">{s.title}</span>
                </a>
              );
            })}
          </nav>

          <div className="mt-4 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
            <Link
              href={`/${locale}/about`}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399]"
            >
              {isEn ? '← About AfroLink' : '← À propos d’AfroLink'}
            </Link>
          </div>
        </aside>

        <div className="space-y-4 sm:space-y-5">
          {doc.sections.map((section) => (
            <article
              key={section.id}
              id={section.id}
              className="scroll-mt-24 rounded-[22px] border border-[#E2E7DC] bg-white p-4 shadow-[0_12px_36px_rgba(11,31,23,0.05)] dark:border-[#223D32] dark:bg-[#0D2119] sm:p-7"
            >
              <h2 className="flex items-center gap-3 text-base font-extrabold tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]">
                  <Icon name={section.icon} className="h-5 w-5" />
                </span>
                <span>{section.title}</span>
              </h2>

              {section.intro ? (
                <p className="mt-3 text-xs leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9] sm:text-sm sm:leading-7">
                  {section.intro}
                </p>
              ) : null}

              {section.bullets ? (
                <ul className="mt-4 space-y-2.5">
                  {section.bullets.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-2.5 rounded-xl bg-[#F3F5EE]/75 px-3.5 py-2.5 text-xs leading-relaxed text-[#0B1F17] dark:bg-[#091812] dark:text-[#E6EEE9] sm:text-[13px]"
                    >
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#064E3B] dark:bg-[#F59E0B]" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {section.twoCols ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#064E3B]/20 bg-[#F3F5EE]/80 p-4 dark:border-[#223D32] dark:bg-[#091812]">
                    <p className="text-xs font-black uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                      ✓ {section.twoCols.leftTitle}
                    </p>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#0B1F17] dark:text-[#D5E6DD]">
                      {section.twoCols.leftItems.map((it) => (
                        <li key={it} className="flex items-start gap-2">
                          <span className="font-black text-[#064E3B] dark:text-[#34D399]">•</span>
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#F59E0B]/35 bg-[#FFFBEB]/60 p-4 dark:border-[#F59E0B]/25 dark:bg-[#141A14]">
                    <p className="text-xs font-black uppercase tracking-wide text-[#92400E] dark:text-[#F59E0B]">
                      ✕ {section.twoCols.rightTitle}
                    </p>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#0B1F17] dark:text-[#D5E6DD]">
                      {section.twoCols.rightItems.map((it) => (
                        <li key={it} className="flex items-start gap-2">
                          <span className="font-black text-[#F59E0B]">•</span>
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}

              {section.callout ? (
                <div className="mt-4 rounded-2xl border-l-4 border-[#F59E0B] bg-[#064E3B]/5 p-4 dark:bg-[#064E3B]/20">
                  <p className="text-xs font-black text-[#064E3B] dark:text-[#F59E0B]">
                    {section.callout.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9]">
                    {section.callout.body}
                  </p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
