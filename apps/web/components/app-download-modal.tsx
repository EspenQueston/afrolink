'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { ANDROID_APK_URL } from '@/lib/app-links';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const EXPO_BUILDS_URL =
  'https://expo.dev/accounts/afrolink7s-team/projects/afrolink/builds';
const DEFAULT_LOCAL_APK = '/downloads/afrolink-android.apk';

export function AppDownloadButton({
  locale,
  variant = 'navbar'
}: {
  locale: SupportedLocale;
  variant?: 'navbar' | 'dock';
}) {
  const [open, setOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [apkAvailable, setApkAvailable] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  const configuredApkUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() || ANDROID_APK_URL;
  const apkUrl = configuredApkUrl || DEFAULT_LOCAL_APK;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = window.navigator.userAgent || '';
    setIsIos(/iPad|iPhone|iPod/.test(ua));
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    if (configuredApkUrl) {
      setApkAvailable(true);
      return;
    }
    fetch(DEFAULT_LOCAL_APK, { method: 'HEAD' })
      .then((res) => setApkAvailable(res.ok))
      .catch(() => setApkAvailable(false));
  }, [open, configuredApkUrl]);

  const triggerPwaInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  const copyBuildCommand = async () => {
    try {
      await navigator.clipboard.writeText('pnpm --filter @afrolink/mobile build:apk');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const label = locale === 'en' ? 'Get App' : 'Télécharger';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          variant === 'dock'
            ? 'inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] py-2.5 text-xs font-semibold text-white transition hover:bg-[#047857]'
            : 'inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white'
        }
      >
        <Icon name="download" className="h-3.5 w-3.5" />
        <span>{variant === 'dock' ? (locale === 'en' ? 'Download App (.apk / PWA)' : 'Télécharger l’App (.apk / PWA)') : label}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={locale === 'en' ? 'Download AfroLink App' : 'Télécharger AfroLink'}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#F3F5EE] bg-[#064E3B] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/afrolink-app-icon.png" alt="" width={32} height={32} className="h-8 w-8 rounded-xl ring-1 ring-white/20" />
                <div>
                  <h2 className="text-sm font-extrabold leading-tight">AfroLink Mobile</h2>
                  <p className="text-[11px] text-white/80">
                    {locale === 'en' ? 'Direct install · Zero App Store' : 'Installation directe · Sans store'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="space-y-3 p-5">
              {/* 1. Android APK Direct Download */}
              <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon name="phone" className="h-4 w-4 text-[#064E3B]" />
                    <span className="text-xs font-bold text-[#0B1F17]">Android (.apk)</span>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#064E3B] ring-1 ring-[#E2E7DC]">
                    {apkAvailable ? 'v0.3.0 · Prêt' : 'EAS · afrolink7s-team'}
                  </span>
                </div>

                {apkAvailable ? (
                  <a
                    href={apkUrl}
                    download="afrolink-android.apk"
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] py-2.5 text-xs font-bold text-white transition hover:bg-[#047857]"
                  >
                    <Icon name="download" className="h-4 w-4 text-[#F59E0B]" />
                    <span>
                      {locale === 'en' ? 'Download Android APK' : 'Télécharger l’APK Android'}
                    </span>
                  </a>
                ) : (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={EXPO_BUILDS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] py-2 text-xs font-semibold text-white transition hover:bg-[#047857]"
                      >
                        <span>{locale === 'en' ? 'Expo EAS Builds' : 'Builds Expo EAS'}</span>
                        <Icon name="external" className="h-3.5 w-3.5 text-[#F59E0B]" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void copyBuildCommand()}
                        className="rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[11px] font-semibold text-[#0B1F17] hover:border-[#064E3B]"
                      >
                        {copied ? 'Copié ✓' : 'Cmd APK'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Instant 1-Click PWA (iPhone Safari + Android Chrome) */}
              <div className="rounded-xl border border-[#E2E7DC] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon name="share" className="h-4 w-4 text-[#D97706]" />
                    <span className="text-xs font-bold text-[#0B1F17]">
                      {locale === 'en' ? 'iPhone & Android (PWA)' : 'iPhone & Android (PWA)'}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                    {isInstalled ? 'Installée ✓' : '1 clic'}
                  </span>
                </div>

                {isInstalled ? (
                  <p className="mt-2.5 text-xs font-semibold text-[#064E3B]">
                    {locale === 'en'
                      ? 'AfroLink is already installed on this device.'
                      : 'AfroLink est déjà installée sur cet appareil.'}
                  </p>
                ) : deferredPrompt ? (
                  <button
                    type="button"
                    onClick={() => void triggerPwaInstall()}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] py-2.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#D97706]"
                  >
                    <Icon name="download" className="h-4 w-4" />
                    <span>
                      {locale === 'en' ? 'Install App Now' : 'Installer sur l’écran d’accueil'}
                    </span>
                  </button>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-[#F3F5EE] px-3 py-2 text-[11px] text-slate-600">
                    <Icon name="share" className="h-3.5 w-3.5 shrink-0 text-[#064E3B]" />
                    <span>
                      {isIos
                        ? locale === 'en'
                          ? 'Safari: Tap Share → Add to Home Screen'
                          : 'Safari : Partager → Sur l’écran d’accueil'
                        : locale === 'en'
                          ? 'Browser menu (⋮) → Install App'
                          : 'Menu navigateur (⋮) → Installer l’application'}
                    </span>
                  </div>
                )}
              </div>

              {/* Footer Shortcut */}
              <div className="flex items-center justify-between pt-1 text-[11px]">
                <span className="font-mono text-slate-400">EAS · 17e4157c</span>
                <Link
                  href={`/${locale}/mobile-studio`}
                  onClick={() => setOpen(false)}
                  className="font-semibold text-[#064E3B] hover:underline"
                >
                  {locale === 'en' ? 'Preview Mobile Studio →' : 'Aperçu Studio Mobile →'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
