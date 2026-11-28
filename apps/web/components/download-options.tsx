'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMarketingDictionary, type PublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'android' | 'ios' | 'other';

function detectPlatform(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'other';
}

/**
 * Install options, ordered for the visitor's device: Android APK (works without Google Play),
 * iPhone home-screen install (until an iOS build exists), and the installable web app.
 */
export function DownloadOptions({
  locale,
  androidApkUrl,
  playStoreUrl,
  appStoreUrl
}: {
  locale: PublicLocale;
  androidApkUrl: string;
  playStoreUrl: string | null;
  appStoreUrl: string | null;
}) {
  const t = getMarketingDictionary(locale).download;
  const [platform, setPlatform] = useState<Platform>('other');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setPlatform(detectPlatform(window.navigator.userAgent || ''));
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true);
    } catch {
      // matchMedia unavailable: keep defaults.
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const android = (
    <section key="android" className="rounded-2xl border border-[#E4E7E4] bg-white p-5" aria-labelledby="dl-android">
      <h2 id="dl-android" className="flex items-center gap-2 text-lg font-bold">
        <Icon name="phone" className="h-5 w-5 text-[#047857]" />
        {t.androidTitle}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{t.androidText}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={androidApkUrl}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-bold text-white"
          rel="noopener"
        >
          <Icon name="download" className="h-4 w-4" />
          {t.androidButton}
        </a>
        {playStoreUrl ? (
          <a
            href={playStoreUrl}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#CBD5D1] px-4 text-sm font-semibold"
            rel="noopener"
          >
            Google Play
          </a>
        ) : null}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">{t.androidChinaNote}</p>
    </section>
  );

  const ios = (
    <section key="ios" className="rounded-2xl border border-[#E4E7E4] bg-white p-5" aria-labelledby="dl-ios">
      <h2 id="dl-ios" className="flex items-center gap-2 text-lg font-bold">
        <Icon name="phone" className="h-5 w-5 text-[#047857]" />
        {t.iosTitle}
      </h2>
      {appStoreUrl ? (
        <a
          href={appStoreUrl}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-bold text-white"
          rel="noopener"
        >
          App Store
        </a>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-600">{t.iosText}</p>
          <ol className="mt-3 space-y-2">
            {t.iosSteps.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-sm">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-xs font-bold text-[#064E3B]">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );

  const pwa = (
    <section key="pwa" className="rounded-2xl border border-[#E4E7E4] bg-white p-5" aria-labelledby="dl-pwa">
      <h2 id="dl-pwa" className="flex items-center gap-2 text-lg font-bold">
        <Icon name="grid" className="h-5 w-5 text-[#047857]" />
        {t.pwaTitle}
      </h2>
      <p className="mt-1 text-sm text-slate-600">{installed ? t.installed : t.pwaText}</p>
      {installPrompt && !installed ? (
        <button
          type="button"
          onClick={async () => {
            await installPrompt.prompt();
            const choice = await installPrompt.userChoice;
            if (choice.outcome === 'accepted') setInstalled(true);
            setInstallPrompt(null);
          }}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F59E0B] px-4 text-sm font-bold text-[#0F172A]"
        >
          <Icon name="plus" className="h-4 w-4" />
          {t.pwaButton}
        </button>
      ) : null}
    </section>
  );

  const ordered =
    platform === 'ios' ? [ios, pwa, android] : platform === 'android' ? [android, pwa, ios] : [android, ios, pwa];

  return (
    <div className="space-y-4">
      {ordered}
      <Link
        href={`/${locale}/app`}
        className="block text-center text-sm font-semibold text-[#047857] underline-offset-4 hover:underline"
      >
        {t.continueWeb}
      </Link>
    </div>
  );
}
