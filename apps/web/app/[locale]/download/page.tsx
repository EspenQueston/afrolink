import React from 'react';
import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { getMarketingDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { DownloadOptions } from '@/components/download-options';
import { ANDROID_APK_URL, APP_STORE_URL, downloadPath, PLAY_STORE_URL, webBaseUrl } from '@/lib/app-links';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const t = getMarketingDictionary(locale).download;
  const baseUrl = webBaseUrl();
  return {
    title: `${t.title} — AfroLink`,
    description: t.subtitle,
    alternates: {
      canonical: `${baseUrl}${downloadPath(locale)}`,
      languages: { fr: `${baseUrl}/fr/download`, en: `${baseUrl}/en/download` }
    }
  };
}

/** Install page: the QR code on the website and every "get the app" button lead here. */
export default async function DownloadPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const t = getMarketingDictionary(locale).download;
  const qrSvg = await QRCode.toString(`${webBaseUrl()}${downloadPath(locale)}`, {
    type: 'svg',
    margin: 1,
    color: { dark: '#064E3B', light: '#FFFFFF' }
  });

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{t.title}</h1>
        <p className="mt-1 text-slate-600">{t.subtitle}</p>
      </header>
      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <DownloadOptions
          locale={locale}
          androidApkUrl={ANDROID_APK_URL}
          playStoreUrl={PLAY_STORE_URL}
          appStoreUrl={APP_STORE_URL}
        />
        {/* Shown on larger screens only: a computer visitor scans it with their phone. */}
        <aside className="hidden h-fit rounded-2xl border border-[#E4E7E4] bg-white p-4 text-center md:block">
          <p className="text-sm font-bold">{t.qrTitle}</p>
          <div
            className="mx-auto mt-3 h-40 w-40"
            role="img"
            aria-label={t.qrText}
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="mt-3 text-xs text-slate-500">{t.qrText}</p>
        </aside>
      </div>
    </div>
  );
}
