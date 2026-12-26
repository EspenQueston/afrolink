'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PublicLocale } from '@afrolink/i18n';
import { ThemeSwitcher } from '@/components/theme-switcher';

export function WebSettingsClient({
  locale,
  email,
  displayName
}: {
  locale: PublicLocale;
  email: string;
  displayName: string;
}) {
  const isEn = locale === 'en';
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const clearLocalCache = async () => {
    let cleared = 0;
    try {
      const cacheKeys = [
        'afrolink_web_push_prompt_v1',
        'afrolink_seen_announcements_v1',
        'afrolink_web_location_prompt_v1'
      ];
      for (const k of cacheKeys) {
        if (localStorage.getItem(k) !== null) {
          localStorage.removeItem(k);
          cleared += 1;
        }
      }
      sessionStorage.clear();
    } catch {
      // ignore storage restrictions
    }
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(names.map((n) => window.caches.delete(n)));
        cleared += names.length;
      }
    } catch {
      // ignore cache API errors
    }
    showToast(
      isEn
        ? `Cache cleared (${cleared} items).`
        : `Cache local et PWA vidé (${cleared} éléments).`
    );
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/v1/auth/session', { method: 'DELETE' });
      router.push(`/${locale}`);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            href={`/${locale}/account`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] bg-white text-sm font-black text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
            aria-label={isEn ? 'Back' : 'Retour'}
          >
            ←
          </Link>
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-xl">
            {isEn ? 'Settings' : 'Paramètres'}
          </h1>
        </div>
      </div>

      {toast ? (
        <div className="rounded-xl bg-[#0B1F17] px-4 py-2 text-center text-xs font-bold text-[#F59E0B]">
          {toast}
        </div>
      ) : null}

      {/* Bloc 1 — Compte & Sécurité */}
      <section className="space-y-1.5">
        <p className="px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'Account & Security' : 'Compte & Sécurité'}
        </p>
        <div className="divide-y divide-[#F3F5EE] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:divide-[#223D32] dark:border-[#223D32] dark:bg-[#0D2119]">
          <Link
            href={`/${locale}/account#profile-info`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Account info' : 'Informations du compte'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">{displayName || email} ›</span>
          </Link>
          <Link
            href={`/${locale}/account#security`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Security & Connected Devices' : 'Sécurité & Appareils connectés'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">2FA · Sessions ›</span>
          </Link>
        </div>
      </section>

      {/* Bloc 2 — Préférences */}
      <section className="space-y-1.5">
        <p className="px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'Preferences' : 'Préférences'}
        </p>
        <div className="divide-y divide-[#F3F5EE] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:divide-[#223D32] dark:border-[#223D32] dark:bg-[#0D2119]">
          <Link
            href={`/${locale === 'fr' ? 'en' : 'fr'}/account/settings`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Language' : 'Langue'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">{locale === 'en' ? 'English' : 'Français'} ›</span>
          </Link>
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs font-bold text-[#0B1F17] dark:text-white">
            <span>{isEn ? 'Appearance' : 'Apparence'}</span>
            <ThemeSwitcher locale={locale} variant="labeled" />
          </div>
          <Link
            href={`/${locale}/updates`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Platform Updates' : 'Nouveautés plateforme'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">›</span>
          </Link>
        </div>
      </section>

      {/* Bloc 3 — Vie privée & Légal */}
      <section className="space-y-1.5">
        <p className="px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'Privacy & Legal' : 'Vie privée & Légal'}
        </p>
        <div className="divide-y divide-[#F3F5EE] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:divide-[#223D32] dark:border-[#223D32] dark:bg-[#0D2119]">
          <Link
            href={`/${locale}/legal/privacy`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Privacy Policy & Data' : 'Vie privée & Données'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">›</span>
          </Link>
          <Link
            href={`/${locale}/legal/terms`}
            className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Terms & Legal Notice' : 'Mentions légales & CGU'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">›</span>
          </Link>
        </div>
      </section>

      {/* Bloc 4 — À propos */}
      <section className="space-y-1.5">
        <p className="px-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'About Application' : 'À propos'}
        </p>
        <div className="divide-y divide-[#F3F5EE] overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:divide-[#223D32] dark:border-[#223D32] dark:bg-[#0D2119]">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 text-xs font-bold text-[#0B1F17] dark:text-white">
            <span>{isEn ? 'App version' : 'Version de l’application'}</span>
            <span className="font-mono text-[#064E3B] dark:text-[#34D399]">v0.1.0 · PWA</span>
          </div>
          <button
            type="button"
            onClick={() => void clearLocalCache()}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE]/70 dark:text-white dark:hover:bg-[#12271F]"
          >
            <span>{isEn ? 'Clear local cache' : 'Vider le cache local'}</span>
            <span className="text-[#5F6E66] dark:text-[#8FA49A]">›</span>
          </button>
        </div>
      </section>

      <button
        type="button"
        disabled={signingOut}
        onClick={() => void handleSignOut()}
        className="w-full rounded-2xl border border-[#E2E7DC] bg-white py-3.5 text-xs font-extrabold text-[#B91C1C] transition hover:bg-red-50 disabled:opacity-60 dark:border-[#223D32] dark:bg-[#0D2119] dark:hover:bg-red-950/30"
      >
        {signingOut ? '…' : isEn ? 'Sign out' : 'Se déconnecter'}
      </button>
    </div>
  );
}
