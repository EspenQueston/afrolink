'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AFRICAN_COUNTRIES,
  CHINA_COUNTRY,
  formatCountryName
} from '@afrolink/config/countries';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function initialsFrom(name: string, email: string): string {
  const src = (name || email || 'AF').trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

/** Center-crops & resizes any uploaded photo to a crisp 256×256 JPEG data URI (~15–25 KB). */
async function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AccountInteractivePanel({
  locale,
  initialProfile
}: {
  locale: SupportedLocale;
  initialProfile: {
    displayName: string;
    email: string;
    preferredLocale: string;
    preferredChannel: string;
    countryCode: string | null;
    avatarUrl: string | null;
    notificationPreferences?: {
      transactional?: boolean;
      request_updates?: boolean;
      sponsored_campaigns?: boolean;
    };
  };
}) {
  const router = useRouter();
  const isEn = locale === 'en';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortedAfrica = useMemo(
    () =>
      [...AFRICAN_COUNTRIES].sort((a, b) =>
        (isEn ? a.nameEn : a.nameFr).localeCompare(isEn ? b.nameEn : b.nameFr, isEn ? 'en' : 'fr')
      ),
    [isEn]
  );

  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [preferredChannel, setPreferredChannel] = useState(initialProfile.preferredChannel);
  const [preferredLocale, setPreferredLocale] = useState(initialProfile.preferredLocale);
  const [countryCode, setCountryCode] = useState(initialProfile.countryCode ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialProfile.avatarUrl);

  useEffect(() => {
    setAvatarUrl(initialProfile.avatarUrl);
  }, [initialProfile.avatarUrl]);
  const [notifPrefs, setNotifPrefs] = useState({
    transactional: initialProfile.notificationPreferences?.transactional ?? true,
    request_updates: initialProfile.notificationPreferences?.request_updates ?? true,
    sponsored_campaigns: initialProfile.notificationPreferences?.sponsored_campaigns ?? false
  });
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const persistAvatar = async (nextAvatar: string | null) => {
    setUploadingAvatar(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('me-avatar')
        },
        body: JSON.stringify({ avatarUrl: nextAvatar })
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as { message?: string } | null;
        setErrorMsg(
          errData?.message ??
            (isEn ? 'Could not update profile picture.' : 'Impossible de mettre à jour la photo.')
        );
        return;
      }
      setAvatarUrl(nextAvatar);
      setStatusMsg(
        nextAvatar
          ? isEn
            ? 'Profile picture updated ✓'
            : 'Photo de profil mise à jour ✓'
          : isEn
            ? 'Profile picture removed'
            : 'Photo de profil retirée'
      );
      router.refresh();
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg(isEn ? 'Select a JPEG, PNG or WebP image.' : 'Choisissez une image JPEG, PNG ou WebP.');
      return;
    }
    try {
      const dataUri = await compressAvatarFile(file);
      await persistAvatar(dataUri);
    } catch {
      setErrorMsg(isEn ? 'Image processing failed.' : 'Erreur de traitement de l’image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('me-patch')
        },
        body: JSON.stringify({
          displayName: displayName.trim(),
          preferredChannel,
          preferredLocale,
          countryCode: countryCode ? countryCode.toUpperCase().slice(0, 2) : null,
          avatarUrl,
          notificationPreferences: notifPrefs
        })
      });
      if (res.ok) {
        setStatusMsg(isEn ? 'Profile saved ✓' : 'Profil enregistré ✓');
        router.refresh();
      } else {
        setErrorMsg(isEn ? 'Update failed.' : 'Erreur de mise à jour.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async (everywhere = false) => {
    setBusy(true);
    try {
      await fetch('/api/v1/auth/session', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(everywhere ? 'signout-all' : 'signout')
        },
        body: JSON.stringify({ everywhere })
      });
      router.push(`/${locale}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/me/export', { cache: 'no-store' });
      if (!res.ok) {
        setErrorMsg(isEn ? 'Could not export your data.' : 'Impossible d’exporter vos données.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `afrolink-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatusMsg(isEn ? 'Personal data exported (JSON) ✓' : 'Données personnelles exportées (JSON) ✓');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/me/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('me-del')
        },
        body: JSON.stringify({ confirm: true })
      });
      if (res.ok) {
        router.push(`/${locale}`);
        router.refresh();
      } else {
        const err = (await res.json()) as { message?: string };
        setErrorMsg(err.message ?? 'Suppression refusée.');
      }
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'mt-1 w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1] sm:text-sm';

  return (
    <div className="space-y-5">
      {/* Live Profile Identity & Avatar Uploader Card */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-4 dark:border-[#223D32] dark:bg-[#091812]">
        <div className="relative">
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
            aria-label={isEn ? 'Change profile picture' : 'Changer la photo de profil'}
            className="group relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-[#064E3B] bg-[#064E3B] text-xl font-black text-white shadow-md transition hover:border-[#F59E0B]"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initialsFrom(displayName, initialProfile.email)}</span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-[#0B1F17]/55 text-[10px] font-extrabold text-white opacity-0 transition group-hover:opacity-100">
              {uploadingAvatar ? '…' : isEn ? 'Edit' : 'Photo'}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleAvatarSelected(e)}
            className="hidden"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate text-base font-black text-[#0B1F17] dark:text-white">
            {displayName || initialProfile.email}
          </p>
          <p className="truncate text-xs text-[#5F6E66] dark:text-[#8FA49A]">
            {initialProfile.email}
            {countryCode ? ` · ${formatCountryName(countryCode, locale)}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              <Icon name="user" className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>
                {uploadingAvatar
                  ? isEn
                    ? 'Uploading…'
                    : 'Envoi…'
                  : avatarUrl
                    ? isEn
                      ? 'Change photo'
                      : 'Changer la photo'
                    : isEn
                      ? 'Add profile picture'
                      : 'Ajouter une photo'}
              </span>
            </button>
            {avatarUrl ? (
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => void persistAvatar(null)}
                className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#5F6E66] hover:text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#C2D1C9]"
              >
                {isEn ? 'Remove' : 'Retirer'}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {statusMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#064E3B] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-[#34D399]">
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-[#B91C1C] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Display name' : 'Nom d’affichage'}
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Country (Africa & China)' : 'Pays (Afrique & Chine)'}
            </label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              aria-label={isEn ? 'Country' : 'Pays'}
              className={inputCls}
            >
              <option value="">
                {isEn ? '— Select country (55) —' : '— Choisir un pays (55) —'}
              </option>
              <optgroup label={isEn ? 'China' : 'Chine'}>
                <option value={CHINA_COUNTRY.code}>
                  {isEn ? CHINA_COUNTRY.nameEn : CHINA_COUNTRY.nameFr} ({CHINA_COUNTRY.code}) · {CHINA_COUNTRY.dialCode}
                </option>
              </optgroup>
              <optgroup label={isEn ? 'Africa (54 countries)' : 'Afrique (54 pays)'}>
                {sortedAfrica.map((c) => (
                  <option key={c.code} value={c.code}>
                    {isEn ? c.nameEn : c.nameFr} ({c.code}) · {c.dialCode}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Preferred channel' : 'Canal préféré'}
            </label>
            <select
              value={preferredChannel}
              onChange={(e) => setPreferredChannel(e.target.value)}
              className={inputCls}
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="wechat">WeChat</option>
              <option value="phone">{isEn ? 'Phone' : 'Téléphone'}</option>
              <option value="email">E-mail</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
              {isEn ? 'Language' : 'Langue'}
            </label>
            <select
              value={preferredLocale}
              onChange={(e) => setPreferredLocale(e.target.value)}
              className={inputCls}
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        {/* Notification Preferences (§5.1) */}
        <div className="space-y-2.5 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
          <p className="text-xs font-extrabold text-[#0B1F17] dark:text-white">
            {isEn ? 'Notifications' : 'Préférences de notifications'}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                ['transactional', isEn ? 'Account & Security' : 'Compte & Sécurité'],
                ['request_updates', isEn ? 'Quote updates' : 'Suivi des devis'],
                ['sponsored_campaigns', isEn ? 'Partner offers' : 'Offres partenaires']
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F3F6F1]"
              >
                <input
                  type="checkbox"
                  checked={notifPrefs[key]}
                  onChange={(e) =>
                    setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#064E3B]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] disabled:opacity-60"
          >
            {busy
              ? isEn
                ? 'Saving…'
                : 'Enregistrement…'
              : isEn
                ? 'Save profile'
                : 'Enregistrer mon profil'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSignOut(false)}
            className="rounded-xl border border-[#E2E7DC] bg-white px-4 py-2.5 text-xs font-bold text-[#0B1F17] hover:bg-[#F3F5EE] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
          >
            {isEn ? 'Sign out' : 'Se déconnecter'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSignOut(true)}
            className="rounded-xl border border-[#E2E7DC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#5F6E66] hover:border-[#0B1F17] hover:text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]"
          >
            {isEn ? 'Sign out all devices' : 'Déconnecter tous les appareils'}
          </button>
        </div>
      </form>

      {/* PIPL / GDPR Data Export & Account Deletion */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 text-xs dark:border-[#223D32] dark:bg-[#091812]">
          <p className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Personal data export (PIPL)' : 'Export de mes données (PIPL)'}
          </p>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportData()}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#064E3B] bg-white px-3 py-1.5 font-bold text-[#064E3B] hover:bg-[#ECFDF5] disabled:opacity-50 dark:border-[#10B981] dark:bg-[#0D2119] dark:text-[#34D399]"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            <span>
              {exporting
                ? '…'
                : isEn
                  ? 'Download JSON export'
                  : 'Télécharger l’export JSON'}
            </span>
          </button>
        </div>

        <div className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 text-xs dark:border-[#223D32] dark:bg-[#091812]">
          <p className="font-bold text-[#0B1F17] dark:text-white">
            {isEn ? 'Account deletion' : 'Suppression du compte'}
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="mt-2.5 rounded-lg border border-[#E2E7DC] bg-white px-3 py-1.5 font-semibold text-[#0B1F17] hover:border-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F3F6F1]"
            >
              {isEn ? 'Delete my account' : 'Supprimer mon compte'}
            </button>
          ) : (
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteAccount()}
                className="rounded-lg bg-[#0B1F17] px-3.5 py-1.5 font-bold text-[#F59E0B]"
              >
                {isEn ? 'Confirm' : 'Confirmer'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-[#E2E7DC] bg-white px-3 py-1.5 font-semibold text-slate-700"
              >
                {isEn ? 'Cancel' : 'Annuler'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
