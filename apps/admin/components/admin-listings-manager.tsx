'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import { getListingMedia } from '@afrolink/config/media';
import type {
  AccommodationProfile,
  FreightProfile,
  InterpreterProfile,
  RestaurantProfile,
  SourcingProfile
} from '@afrolink/schemas';
import {
  AdminFreightProfileEditor,
  AdminInterpreterProfileEditor,
  AdminSourcingProfileEditor,
  createDefaultFreightProfile,
  createDefaultInterpreterProfile,
  createDefaultSourcingProfile
} from '@/components/admin-b2b-profile-editor';
import { AdminCsvPanel } from '@/components/admin-csv-panel';
import {
  AdminHotelProfileEditor,
  AdminRestaurantProfileEditor,
  createDefaultAccommodationProfile,
  createDefaultRestaurantProfile
} from '@/components/admin-meituan-profile-editor';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

type CategoryKey =
  | 'markets'
  | 'freight'
  | 'sourcing'
  | 'interpreters'
  | 'hotels'
  | 'offices'
  | 'restaurants'
  | 'business_services';

type CityCode = 'guangzhou' | 'foshan' | 'shenzhen' | 'dongguan' | 'zhongshan' | 'zhaoqing';
type TrustKey = 'unclaimed' | 'claimed' | 'location_checked' | 'identity_checked' | 'performance_observed';
type LocaleKey = 'fr' | 'en' | 'zh-CN' | 'pt';

interface TranslationFields {
  title: string;
  summary: string;
  description: string;
  addressTranslated: string;
  servicesTags: string[];
}

interface AdminListing {
  id: string;
  slug: string;
  officialName: string;
  commonName: string | null;
  cityCode: CityCode;
  districtSlug?: string;
  districtName?: string;
  categoryKey: CategoryKey;
  status: string;
  trustLevel: string;
  addressZh?: string;
  nearestMetroOrLandmark?: string | null;
  coordinatesWgs84?: { lat: number; lng: number };
  priceBand?: number | null;
  spokenLanguages?: LocaleKey[];
  contacts?: Array<{ channel: 'whatsapp' | 'wechat' | 'phone' | 'email'; contactValue: string }>;
  hours?: Array<{ dayOfWeek: number; opensAt: string | null; closesAt: string | null; isClosed: boolean }>;
  mediaUrls?: string[];
  wechatQrUrl?: string | null;
  accommodationProfile?: AccommodationProfile | null;
  restaurantProfile?: RestaurantProfile | null;
  freightProfile?: FreightProfile | null;
  sourcingProfile?: SourcingProfile | null;
  interpreterProfile?: InterpreterProfile | null;
  translations?: Record<string, TranslationFields>;
  lastCheckedAt?: string | null;
}

const CATEGORIES: ReadonlyArray<{ key: CategoryKey; label: string }> = [
  { key: 'markets', label: 'Markets' },
  { key: 'freight', label: 'Freight & Cargo' },
  { key: 'sourcing', label: 'Sourcing' },
  { key: 'interpreters', label: 'Interpreters' },
  { key: 'hotels', label: 'Hotels' },
  { key: 'offices', label: 'Offices' },
  { key: 'restaurants', label: 'Restaurants' },
  { key: 'business_services', label: 'Advisory' }
];

const TRUST_LEVELS: ReadonlyArray<{ key: TrustKey; label: string }> = [
  { key: 'unclaimed', label: 'Unclaimed' },
  { key: 'claimed', label: 'Claimed' },
  { key: 'location_checked', label: 'Location Checked' },
  { key: 'identity_checked', label: 'KYB Identity Checked' },
  { key: 'performance_observed', label: 'Performance Observed' }
];

const ALL_LANGS: readonly LocaleKey[] = ['fr', 'en', 'zh-CN', 'pt'];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

interface PlaceFormState {
  id: string | null;
  slug: string;
  officialName: string;
  commonName: string;
  categoryKey: CategoryKey;
  cityCode: CityCode;
  districtSlug: string;
  addressZh: string;
  nearestMetroOrLandmark: string;
  lat: string;
  lng: string;
  priceBand: string;
  trustLevel: TrustKey;
  spokenLanguages: LocaleKey[];
  whatsapp: string;
  wechat: string;
  wechatQrUrl: string;
  phone: string;
  email: string;
  hasConfirmedHours: boolean;
  opensAt: string;
  closesAt: string;
  mediaUrlsText: string;
  accommodationProfile: AccommodationProfile;
  restaurantProfile: RestaurantProfile;
  freightProfile: FreightProfile;
  sourcingProfile: SourcingProfile;
  interpreterProfile: InterpreterProfile;
  translations: Record<'fr' | 'en' | 'zh-CN', { title: string; summary: string; description: string; addressTranslated: string; tags: string }>;
}

function createEmptyForm(): PlaceFormState {
  return {
    id: null,
    slug: '',
    officialName: '',
    commonName: '',
    categoryKey: 'markets',
    cityCode: 'guangzhou',
    districtSlug: 'yuexiu-xiaobei',
    addressZh: '',
    nearestMetroOrLandmark: '',
    lat: '23.1291',
    lng: '113.2644',
    priceBand: '2',
    trustLevel: 'location_checked',
    spokenLanguages: ['fr', 'en', 'zh-CN'],
    whatsapp: '',
    wechat: '',
    wechatQrUrl: '',
    phone: '',
    email: '',
    hasConfirmedHours: true,
    opensAt: '09:00',
    closesAt: '18:00',
    mediaUrlsText: '',
    accommodationProfile: createDefaultAccommodationProfile(),
    restaurantProfile: createDefaultRestaurantProfile(),
    freightProfile: createDefaultFreightProfile(),
    sourcingProfile: createDefaultSourcingProfile(),
    interpreterProfile: createDefaultInterpreterProfile(),
    translations: {
      fr: { title: '', summary: '', description: '', addressTranslated: '', tags: '' },
      en: { title: '', summary: '', description: '', addressTranslated: '', tags: '' },
      'zh-CN': { title: '', summary: '', description: '', addressTranslated: '', tags: '' }
    }
  };
}

function formFromListing(item: AdminListing): PlaceFormState {
  const getContact = (ch: string) =>
    item.contacts?.find((c) => c.channel === ch)?.contactValue ?? '';
  const firstOpenHour = item.hours?.find((h) => !h.isClosed && h.opensAt && h.closesAt);
  const tr = (loc: 'fr' | 'en' | 'zh-CN') => {
    const t = item.translations?.[loc];
    return {
      title: t?.title ?? '',
      summary: t?.summary ?? '',
      description: t?.description ?? '',
      addressTranslated: t?.addressTranslated ?? '',
      tags: (t?.servicesTags ?? []).join(', ')
    };
  };

  return {
    id: item.id,
    slug: item.slug,
    officialName: item.officialName,
    commonName: item.commonName ?? '',
    categoryKey: item.categoryKey,
    cityCode: item.cityCode,
    districtSlug: item.districtSlug ?? '',
    addressZh: item.addressZh ?? '',
    nearestMetroOrLandmark: item.nearestMetroOrLandmark ?? '',
    lat: String(item.coordinatesWgs84?.lat ?? 23.1291),
    lng: String(item.coordinatesWgs84?.lng ?? 113.2644),
    priceBand: item.priceBand ? String(item.priceBand) : '',
    trustLevel: (TRUST_LEVELS.some((t) => t.key === item.trustLevel)
      ? item.trustLevel
      : 'unclaimed') as TrustKey,
    spokenLanguages: item.spokenLanguages?.length ? item.spokenLanguages : ['fr', 'en'],
    whatsapp: getContact('whatsapp'),
    wechat: getContact('wechat'),
    wechatQrUrl: item.wechatQrUrl ?? '',
    phone: getContact('phone'),
    email: getContact('email'),
    hasConfirmedHours: (item.hours?.length ?? 0) > 0,
    opensAt: firstOpenHour?.opensAt ?? '09:00',
    closesAt: firstOpenHour?.closesAt ?? '18:00',
    mediaUrlsText: (item.mediaUrls ?? []).join('\n'),
    accommodationProfile: item.accommodationProfile ?? createDefaultAccommodationProfile(),
    restaurantProfile: item.restaurantProfile ?? createDefaultRestaurantProfile(),
    freightProfile: item.freightProfile ?? createDefaultFreightProfile(),
    sourcingProfile: item.sourcingProfile ?? createDefaultSourcingProfile(),
    interpreterProfile: item.interpreterProfile ?? createDefaultInterpreterProfile(),
    translations: {
      fr: tr('fr'),
      en: tr('en'),
      'zh-CN': tr('zh-CN')
    }
  };
}

export function AdminListingsManager() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<AdminListing[]>([]);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [city, setCity] = useState(searchParams.get('city') ?? '');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState(searchParams.get('q') ?? '');

  const [showCsv, setShowCsv] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(searchParams.get('create') === '1');
  const [drawerTab, setDrawerTab] = useState<'core' | 'translations' | 'media' | 'profile'>('core');
  const [trLocale, setTrLocale] = useState<'fr' | 'en' | 'zh-CN'>('en');
  const [form, setForm] = useState<PlaceFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'gallery'>('list');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('afrolink_admin_places_view');
      if (saved === 'list' || saved === 'gallery') setViewMode(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const changeViewMode = (mode: 'list' | 'gallery') => {
    setViewMode(mode);
    try {
      window.localStorage.setItem('afrolink_admin_places_view', mode);
    } catch {
      // ignore storage errors
    }
  };

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ tone, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 4000);
  };

  const load = useCallback(
    async (cursor?: string, append = false) => {
      if (!append) setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (city) params.set('city', city);
        if (category) params.set('category', category);
        if (status) params.set('status', status);
        if (q.trim()) params.set('q', q.trim());
        if (cursor) params.set('cursor', cursor);

        const res = await fetch(`/api/admin/listings?${params.toString()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as {
            items?: AdminListing[];
            total?: number;
            nextCursor?: string | null;
          };
          const incoming = data.items ?? [];
          setItems((prev) => {
            const merged = append ? [...prev, ...incoming] : incoming;
            setTotal(Math.max(data.total ?? 0, merged.length));
            return merged;
          });
          setNextCursor(data.nextCursor ?? null);
        }
      } finally {
        setLoading(false);
      }
    },
    [city, category, status, q]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const published = items.filter((i) => i.status === 'published').length;
    const verified = items.filter((i) =>
      ['location_checked', 'identity_checked', 'performance_observed'].includes(i.trustLevel)
    ).length;
    const drafts = items.filter((i) => i.status === 'draft' || i.status === 'suspended').length;
    return { published, verified, drafts };
  }, [items]);

  const openCreate = () => {
    setForm(createEmptyForm());
    setDrawerTab('core');
    setDrawerOpen(true);
  };

  const openEdit = (item: AdminListing) => {
    setForm(formFromListing(item));
    setDrawerTab('core');
    setDrawerOpen(true);
  };

  const handleCityChange = (nextCity: CityCode) => {
    const meta = GUANGDONG_CITIES.find((c) => c.code === nextCity);
    setForm((prev) => ({
      ...prev,
      cityCode: nextCity,
      lat: meta ? String(meta.center.lat) : prev.lat,
      lng: meta ? String(meta.center.lng) : prev.lng
    }));
  };

  const toggleLanguage = (lang: LocaleKey) => {
    setForm((prev) => {
      const exists = prev.spokenLanguages.includes(lang);
      if (exists && prev.spokenLanguages.length === 1) return prev;
      return {
        ...prev,
        spokenLanguages: exists
          ? prev.spokenLanguages.filter((l) => l !== lang)
          : [...prev.spokenLanguages, lang]
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const contacts = [
        form.whatsapp.trim() ? { channel: 'whatsapp' as const, contactValue: form.whatsapp.trim(), isPublic: true, isVerified: true } : null,
        form.wechat.trim() ? { channel: 'wechat' as const, contactValue: form.wechat.trim(), isPublic: true, isVerified: true } : null,
        form.phone.trim() ? { channel: 'phone' as const, contactValue: form.phone.trim(), isPublic: true, isVerified: true } : null,
        form.email.trim() ? { channel: 'email' as const, contactValue: form.email.trim(), isPublic: true, isVerified: true } : null
      ].filter(Boolean);

      const hours = form.hasConfirmedHours
        ? [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            opensAt: form.opensAt || '09:00',
            closesAt: form.closesAt || '18:00',
            isClosed: false
          }))
        : [];

      const mediaUrls = form.mediaUrlsText
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s));

      const buildTr = (loc: 'fr' | 'en' | 'zh-CN') => {
        const t = form.translations[loc];
        const fallbackName = form.commonName.trim() || form.officialName.trim();
        return {
          title: t.title.trim() || fallbackName,
          summary: t.summary.trim() || `${fallbackName} (${form.cityCode})`,
          description: t.description.trim() || t.summary.trim() || `${fallbackName} — ${form.addressZh.trim()}`,
          addressTranslated: t.addressTranslated.trim() || form.addressZh.trim(),
          servicesTags: t.tags
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        };
      };

      const lat = Number.parseFloat(form.lat);
      const lng = Number.parseFloat(form.lng);
      const coords = {
        lat: Number.isFinite(lat) ? lat : 23.1291,
        lng: Number.isFinite(lng) ? lng : 113.2644
      };

      const translations: Record<string, ReturnType<typeof buildTr>> = {
        fr: buildTr('fr'),
        en: buildTr('en')
      };
      if (form.translations['zh-CN'].title.trim() || form.translations['zh-CN'].description.trim()) {
        translations['zh-CN'] = buildTr('zh-CN');
      }

      if (form.id) {
        const res = await fetch(`/api/admin/listings/${form.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('place-patch')
          },
          body: JSON.stringify({
            officialName: form.officialName.trim(),
            commonName: form.commonName.trim() || null,
            categoryKey: form.categoryKey,
            cityCode: form.cityCode,
            ...(form.districtSlug.trim() ? { districtSlug: form.districtSlug.trim() } : {}),
            addressZh: form.addressZh.trim(),
            nearestMetroOrLandmark: form.nearestMetroOrLandmark.trim() || null,
            coordinatesWgs84: coords,
            spokenLanguages: form.spokenLanguages,
            priceBand: form.priceBand ? Number(form.priceBand) : null,
            trustLevel: form.trustLevel,
            contacts,
            hours,
            mediaUrls,
            wechatQrUrl: form.wechatQrUrl.trim() || null,
            ...(form.categoryKey === 'hotels' ? { accommodationProfile: form.accommodationProfile } : {}),
            ...(form.categoryKey === 'restaurants' ? { restaurantProfile: form.restaurantProfile } : {}),
            ...(form.categoryKey === 'freight' ? { freightProfile: form.freightProfile } : {}),
            ...(form.categoryKey === 'sourcing' ? { sourcingProfile: form.sourcingProfile } : {}),
            ...(form.categoryKey === 'interpreters' ? { interpreterProfile: form.interpreterProfile } : {}),
            translations
          })
        });
        if (!res.ok) {
          const err = (await res.json()) as { message?: string };
          notify(err.message ?? 'Update failed.', 'err');
          return;
        }
        setDrawerOpen(false);
        notify('Place updated & audited.');
        await load();
      } else {
        const cleanSlug =
          slugify(form.slug.trim() || form.commonName.trim() || form.officialName.trim()) ||
          `place-${Date.now().toString().slice(-6)}`;
        const res = await fetch('/api/admin/listings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('place-create')
          },
          body: JSON.stringify({
            slug: cleanSlug,
            officialName: form.officialName.trim(),
            commonName: form.commonName.trim() || form.officialName.trim(),
            categoryKey: form.categoryKey,
            cityCode: form.cityCode,
            ...(form.districtSlug.trim() ? { districtSlug: form.districtSlug.trim() } : {}),
            addressZh: form.addressZh.trim(),
            nearestMetroOrLandmark: form.nearestMetroOrLandmark.trim() || null,
            coordinatesWgs84: coords,
            spokenLanguages: form.spokenLanguages,
            priceBand: form.priceBand ? Number(form.priceBand) : null,
            trustLevel: form.trustLevel,
            contacts,
            hours,
            mediaUrls,
            wechatQrUrl: form.wechatQrUrl.trim() || null,
            ...(form.categoryKey === 'hotels' ? { accommodationProfile: form.accommodationProfile } : {}),
            ...(form.categoryKey === 'restaurants' ? { restaurantProfile: form.restaurantProfile } : {}),
            ...(form.categoryKey === 'freight' ? { freightProfile: form.freightProfile } : {}),
            ...(form.categoryKey === 'sourcing' ? { sourcingProfile: form.sourcingProfile } : {}),
            ...(form.categoryKey === 'interpreters' ? { interpreterProfile: form.interpreterProfile } : {}),
            translations
          })
        });
        if (!res.ok) {
          const err = (await res.json()) as { message?: string };
          notify(err.message ?? 'Create failed.', 'err');
          return;
        }
        setDrawerOpen(false);
        notify('Place created in draft status.');
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: string, action: 'publish' | 'suspend' | 'archive') => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/listings/${id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`place-${action}`)
        },
        body: JSON.stringify({ action, reason: `Admin Places CRUD ${action}` })
      });
      if (res.ok) {
        notify(`Place ${action}ed.`);
        await load();
      } else {
        const err = (await res.json()) as { message?: string };
        notify(err.message ?? 'Action denied.', 'err');
      }
    } finally {
      setBusyId(null);
    }
  };

  const previewUrls = form.mediaUrlsText
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s));

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
            Places Management
          </h1>
          <p className="mt-0.5 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            Full CRUD across all 6 Guangdong cities · translations, contacts, hours & media.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreate}
            className="rounded-full bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-[#053F30]"
          >
            + Add Place
          </button>
          <button
            type="button"
            onClick={() => setShowCsv((v) => !v)}
            className="rounded-full border border-[#0B1F17]/20 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            {showCsv ? 'Hide CSV' : 'Import / Export CSV'}
          </button>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-xs font-bold ${
            toast.tone === 'ok'
              ? 'bg-[#064E3B] text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Compact 4-Card KPI Strip (Dashboard standard) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#064E3B] p-3.5 text-white shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold text-white/85">Total Places</span>
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#F59E0B]">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-3 w-3" aria-hidden>
                <path d="M5 11 11 5M6 5h5v5" />
              </svg>
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight">{total}</p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Published</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#064E3B] dark:text-[#34D399]">
            {stats.published}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Verified</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#0B1F17] dark:text-white">
            {stats.verified}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Draft / Paused</span>
          <p className="mt-1.5 text-2xl font-black leading-none tracking-tight text-[#F59E0B]">{stats.drafts}</p>
        </div>
      </div>

      {showCsv ? <AdminCsvPanel /> : null}

      {/* Compact Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#12271F]">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, slug, Chinese address…"
          className="min-w-[200px] flex-1 rounded-full border border-[#E2E7DC] bg-white px-3.5 py-2 text-xs font-medium text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        />
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="">All cities (6)</option>
          {GUANGDONG_CITIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="suspended">Suspended</option>
          <option value="archived">Archived</option>
        </select>

        {/* View Switcher: List vs Gallery */}
        <div
          role="group"
          aria-label="Places view mode"
          className="ml-auto inline-flex items-center rounded-full border border-[#E2E7DC] bg-white p-0.5 dark:border-[#223D32] dark:bg-[#091812]"
        >
          <button
            type="button"
            onClick={() => changeViewMode('list')}
            aria-pressed={viewMode === 'list'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
              viewMode === 'list'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
            }`}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden>
              <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
            </svg>
            List
          </button>
          <button
            type="button"
            onClick={() => changeViewMode('gallery')}
            aria-pressed={viewMode === 'gallery'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
              viewMode === 'gallery'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-white'
            }`}
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
              <rect x="2.2" y="2.2" width="4.8" height="4.8" rx="1" />
              <rect x="9" y="2.2" width="4.8" height="4.8" rx="1" />
              <rect x="2.2" y="9" width="4.8" height="4.8" rx="1" />
              <rect x="9" y="9" width="4.8" height="4.8" rx="1" />
            </svg>
            Gallery
          </button>
        </div>
      </div>

      {/* Places View: List Table OR Gallery Grid */}
      {viewMode === 'gallery' ? (
        loading ? (
          <div className="rounded-3xl border border-[#E2E7DC] bg-white px-4 py-12 text-center text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F]">
            Loading places…
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-[#E2E7DC] bg-white px-4 py-12 text-center text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F]">
            No places match these filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const thumb =
                item.mediaUrls?.[0] ?? getListingMedia(item.categoryKey, item.slug).imageUrl;
              return (
                <article
                  key={item.id}
                  className="afl-qa-card group flex flex-col overflow-hidden rounded-2xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]"
                >
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B1F17] text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt={item.commonName ?? item.officialName}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-2.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold shadow-sm ${
                          item.status === 'published'
                            ? 'bg-[#064E3B] text-white'
                            : item.status === 'draft'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-white/90 text-[#0B1F17]'
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="rounded-full bg-[#0B1F17]/80 px-2.5 py-0.5 text-[10px] font-bold capitalize text-white backdrop-blur-sm">
                        {item.cityCode}
                      </span>
                    </div>
                  </button>

                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-[#0B1F17] dark:text-white">
                        {item.commonName ?? item.officialName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                        {item.addressZh || item.slug}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[10px] font-bold text-[#0B1F17] dark:bg-[#091812] dark:text-white">
                        {item.categoryKey}
                      </span>
                      <span className="rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-[#064E3B]/30 dark:text-[#34D399]">
                        {item.trustLevel}
                      </span>
                    </div>

                    <div className="mt-auto flex items-center gap-1.5 border-t border-[#E2E7DC] pt-3 dark:border-[#223D32]">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="flex-1 rounded-full border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      >
                        Edit
                      </button>
                      {item.status !== 'published' ? (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void runAction(item.id, 'publish')}
                          className="flex-1 rounded-full bg-[#064E3B] px-2.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
                        >
                          Publish
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void runAction(item.id, 'suspend')}
                          className="flex-1 rounded-full border border-[#F59E0B]/40 bg-[#FEF3C7]/60 px-2.5 py-1.5 text-[11px] font-extrabold text-[#92400E] transition hover:bg-[#FEF3C7] disabled:opacity-50"
                        >
                          Pause
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void runAction(item.id, 'archive')}
                        className="rounded-full border border-[#E2E7DC] px-2.5 py-1.5 text-[11px] font-bold text-[#5F6E66] transition hover:border-red-400 hover:text-red-600 disabled:opacity-50 dark:border-[#223D32]"
                      >
                        Archive
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-[#E2E7DC] bg-white dark:border-[#223D32] dark:bg-[#12271F]">
          <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-[#E2E7DC] bg-[#F3F5EE]/70 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
            <tr>
              <th className="px-4 py-3">Place</th>
              <th className="px-3 py-3">City / Category</th>
              <th className="px-3 py-3">Trust</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E7DC] dark:divide-[#223D32]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-semibold text-[#5F6E66]">
                  Loading places…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-semibold text-[#5F6E66]">
                  No places match these filters.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const thumb =
                  item.mediaUrls?.[0] ?? getListingMedia(item.categoryKey, item.slug).imageUrl;
                return (
                  <tr key={item.id} className="transition hover:bg-[#F3F5EE]/50 dark:hover:bg-[#091812]/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumb}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-xl object-cover bg-[#0B1F17]"
                        />
                        <div className="min-w-0 max-w-[260px]">
                          <p className="truncate font-black text-[#0B1F17] dark:text-white">
                            {item.commonName ?? item.officialName}
                          </p>
                          <p className="truncate text-[10px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                            {item.addressZh || item.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[11px] font-bold capitalize text-[#0B1F17] dark:bg-[#091812] dark:text-white">
                        {item.cityCode}
                      </span>
                      <span className="ml-1.5 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        {item.categoryKey}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-[#064E3B]/30 dark:text-[#34D399]">
                        {item.trustLevel}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          item.status === 'published'
                            ? 'bg-[#064E3B] text-white'
                            : item.status === 'draft'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#F3F5EE] text-[#5F6E66]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        >
                          Edit
                        </button>
                        {item.status !== 'published' ? (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void runAction(item.id, 'publish')}
                            className="rounded-full bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
                          >
                            Publish
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void runAction(item.id, 'suspend')}
                            className="rounded-full border border-[#F59E0B]/40 bg-[#FEF3C7]/60 px-3 py-1 text-[11px] font-extrabold text-[#92400E] transition hover:bg-[#FEF3C7] disabled:opacity-50"
                          >
                            Pause
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void runAction(item.id, 'archive')}
                          className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-bold text-[#5F6E66] transition hover:border-red-400 hover:text-red-600 disabled:opacity-50"
                        >
                          Archive
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {nextCursor ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void load(nextCursor, true)}
            className="rounded-full border border-[#064E3B]/30 bg-white px-5 py-2 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white"
          >
            Load 50 more ({items.length} / {total})
          </button>
        </div>
      ) : null}

      {/* Full Tabbed Create / Edit Place Modal */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? 'Edit Place' : 'Add Place'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSave}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0B1F17]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E7DC] bg-[#064E3B] px-5 py-4 text-white dark:border-[#223D32]">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                  Places CRUD
                </p>
                <h2 className="text-base font-black">
                  {form.id ? `Edit · ${form.commonName || form.officialName}` : 'Add New Place'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white hover:bg-white/25"
              >
                ✕
              </button>
            </div>

            {/* Modal Step Tabs */}
            <div className="flex gap-2 border-b border-[#E2E7DC] bg-[#F3F5EE]/70 px-5 py-2.5 dark:border-[#223D32] dark:bg-[#12271F]">
              {(
                [
                  { id: 'core' as const, label: '1. Core & Location' },
                  { id: 'translations' as const, label: '2. Translations (FR/EN/ZH)' },
                  { id: 'media' as const, label: '3. Contacts, Hours & Media' },
                  ...(form.categoryKey === 'hotels'
                    ? [{ id: 'profile' as const, label: '4. Rooms & Rates' }]
                    : form.categoryKey === 'restaurants'
                      ? [{ id: 'profile' as const, label: '4. Menu & Dishes' }]
                      : form.categoryKey === 'freight'
                        ? [{ id: 'profile' as const, label: '4. Corridors & Rates' }]
                        : form.categoryKey === 'sourcing'
                          ? [{ id: 'profile' as const, label: '4. Sourcing & QC' }]
                          : form.categoryKey === 'interpreters'
                            ? [{ id: 'profile' as const, label: '4. Languages & Rates' }]
                            : [])
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDrawerTab(t.id)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                    drawerTab === t.id
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#4B5B53] hover:bg-white dark:text-[#C2D1C9]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {drawerTab === 'core' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Official Name *</span>
                    <input
                      required
                      value={form.officialName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          officialName: val,
                          slug: prev.id ? prev.slug : slugify(val)
                        }));
                      }}
                      placeholder="e.g. Guangzhou Baima Clothing Market"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Common Name (1-line display)</span>
                    <input
                      value={form.commonName}
                      onChange={(e) => setForm((p) => ({ ...p, commonName: e.target.value }))}
                      placeholder="e.g. Baima Apparel Market"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Slug *</span>
                    <input
                      required
                      disabled={Boolean(form.id)}
                      value={form.slug}
                      onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                      placeholder="baima-apparel-market"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/60 px-3 py-2 font-mono text-[#0B1F17] disabled:opacity-60 dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Category *</span>
                    <select
                      value={form.categoryKey}
                      onChange={(e) => setForm((p) => ({ ...p, categoryKey: e.target.value as CategoryKey }))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.key} value={c.key}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Guangdong City *</span>
                    <select
                      value={form.cityCode}
                      onChange={(e) => handleCityChange(e.target.value as CityCode)}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    >
                      {GUANGDONG_CITIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.name} ({c.zhName})</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Trust Level</span>
                    <select
                      value={form.trustLevel}
                      onChange={(e) => setForm((p) => ({ ...p, trustLevel: e.target.value as TrustKey }))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    >
                      {TRUST_LEVELS.map((t) => (
                        <option key={t.key} value={t.key}>{t.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Chinese Address (Taxi Card) *</span>
                    <input
                      required
                      value={form.addressZh}
                      onChange={(e) => setForm((p) => ({ ...p, addressZh: e.target.value }))}
                      placeholder="广州市越秀区站南路16号白马服装市场"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Nearest Metro / Landmark</span>
                    <input
                      value={form.nearestMetroOrLandmark}
                      onChange={(e) => setForm((p) => ({ ...p, nearestMetroOrLandmark: e.target.value }))}
                      placeholder="Metro Line 2/5 · Guangzhou Railway Station (Exit D4)"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Latitude (WGS-84)</span>
                    <input
                      value={form.lat}
                      onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Longitude (WGS-84)</span>
                    <input
                      value={form.lng}
                      onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="block font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Spoken Languages</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_LANGS.map((lang) => {
                        const on = form.spokenLanguages.includes(lang);
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => toggleLanguage(lang)}
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                              on
                                ? 'bg-[#064E3B] text-white'
                                : 'border border-[#E2E7DC] bg-white text-[#5F6E66] dark:border-[#223D32] dark:bg-[#12271F]'
                            }`}
                          >
                            {lang.toUpperCase()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <label className="space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Price Band (1–4)</span>
                    <select
                      value={form.priceBand}
                      onChange={(e) => setForm((p) => ({ ...p, priceBand: e.target.value }))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    >
                      <option value="">Not specified</option>
                      <option value="1">$ · Budget</option>
                      <option value="2">$$ · Standard Wholesale</option>
                      <option value="3">$$$ · Mid-High</option>
                      <option value="4">$$$$ · Premium</option>
                    </select>
                  </label>
                </div>
              ) : null}

              {drawerTab === 'translations' ? (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    {(['en', 'fr', 'zh-CN'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setTrLocale(loc)}
                        className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                          trLocale === loc
                            ? 'bg-[#064E3B] text-white'
                            : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53]'
                        }`}
                      >
                        {loc.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Title ({trLocale})</span>
                    <input
                      value={form.translations[trLocale].title}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          translations: {
                            ...p.translations,
                            [trLocale]: { ...p.translations[trLocale], title: e.target.value }
                          }
                        }))
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Short Summary ({trLocale})</span>
                    <input
                      value={form.translations[trLocale].summary}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          translations: {
                            ...p.translations,
                            [trLocale]: { ...p.translations[trLocale], summary: e.target.value }
                          }
                        }))
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Description ({trLocale})</span>
                    <textarea
                      rows={3}
                      value={form.translations[trLocale].description}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          translations: {
                            ...p.translations,
                            [trLocale]: { ...p.translations[trLocale], description: e.target.value }
                          }
                        }))
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white p-3 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Translated Address ({trLocale})</span>
                    <input
                      value={form.translations[trLocale].addressTranslated}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          translations: {
                            ...p.translations,
                            [trLocale]: { ...p.translations[trLocale], addressTranslated: e.target.value }
                          }
                        }))
                      }
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Product / Service Tags (comma-separated)</span>
                    <input
                      value={form.translations[trLocale].tags}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          translations: {
                            ...p.translations,
                            [trLocale]: { ...p.translations[trLocale], tags: e.target.value }
                          }
                        }))
                      }
                      placeholder="Wholesale Apparel, Denim, Export"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>
                </div>
              ) : null}

              {drawerTab === 'media' ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">WhatsApp (leave blank if unconfirmed)</span>
                      <input
                        value={form.whatsapp}
                        onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
                        placeholder="+86..."
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">WeChat ID (enables QR badge)</span>
                      <input
                        value={form.wechat}
                        onChange={(e) => setForm((p) => ({ ...p, wechat: e.target.value }))}
                        placeholder="wechat_handle"
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Phone</span>
                      <input
                        value={form.phone}
                        onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="+8620..."
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">Email</span>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="contact@partner.com"
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">WeChat QR Image URL (real scannable QR, https://…)</span>
                      <input
                        type="url"
                        value={form.wechatQrUrl}
                        onChange={(e) => setForm((p) => ({ ...p, wechatQrUrl: e.target.value }))}
                        placeholder="https://…/wechat-qr.png"
                        className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 font-mono text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                      />
                    </label>
                  </div>

                  <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
                    <label className="flex items-center gap-2 font-bold text-[#0B1F17] dark:text-white">
                      <input
                        type="checkbox"
                        checked={form.hasConfirmedHours}
                        onChange={(e) => setForm((p) => ({ ...p, hasConfirmedHours: e.target.checked }))}
                        className="h-4 w-4 accent-[#064E3B]"
                      />
                      <span>Opening hours confirmed</span>
                    </label>
                    {form.hasConfirmedHours ? (
                      <div className="mt-2.5 grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-[#5F6E66]">Opens at</span>
                          <input
                            type="time"
                            value={form.opensAt}
                            onChange={(e) => setForm((p) => ({ ...p, opensAt: e.target.value }))}
                            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-1.5 font-mono text-[#0B1F17]"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-semibold text-[#5F6E66]">Closes at</span>
                          <input
                            type="time"
                            value={form.closesAt}
                            onChange={(e) => setForm((p) => ({ ...p, closesAt: e.target.value }))}
                            className="w-full rounded-xl border border-[#E2E7DC] bg-white px-3 py-1.5 font-mono text-[#0B1F17]"
                          />
                        </label>
                      </div>
                    ) : null}
                  </div>

                  <label className="block space-y-1">
                    <span className="font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      Photo URLs (1 per line — Pexels, Unsplash, or Supabase Storage)
                    </span>
                    <textarea
                      rows={3}
                      value={form.mediaUrlsText}
                      onChange={(e) => setForm((p) => ({ ...p, mediaUrlsText: e.target.value }))}
                      placeholder="https://images.pexels.com/photos/1884581/pexels-photo-1884581.jpeg?auto=compress&cs=tinysrgb&w=1200"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-white p-3 font-mono text-[11px] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                    />
                  </label>

                  {previewUrls.length > 0 ? (
                    <div className="grid grid-cols-4 gap-2">
                      {previewUrls.slice(0, 4).map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={url}
                          src={url}
                          alt=""
                          className="h-16 w-full rounded-xl object-cover border border-[#E2E7DC]"
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {drawerTab === 'profile' && form.categoryKey === 'hotels' ? (
                <AdminHotelProfileEditor
                  value={form.accommodationProfile}
                  onChange={(next) => setForm((p) => ({ ...p, accommodationProfile: next }))}
                />
              ) : null}

              {drawerTab === 'profile' && form.categoryKey === 'restaurants' ? (
                <AdminRestaurantProfileEditor
                  value={form.restaurantProfile}
                  onChange={(next) => setForm((p) => ({ ...p, restaurantProfile: next }))}
                />
              ) : null}

              {drawerTab === 'profile' && form.categoryKey === 'freight' ? (
                <AdminFreightProfileEditor
                  value={form.freightProfile}
                  onChange={(next) => setForm((p) => ({ ...p, freightProfile: next }))}
                />
              ) : null}

              {drawerTab === 'profile' && form.categoryKey === 'sourcing' ? (
                <AdminSourcingProfileEditor
                  value={form.sourcingProfile}
                  onChange={(next) => setForm((p) => ({ ...p, sourcingProfile: next }))}
                />
              ) : null}

              {drawerTab === 'profile' && form.categoryKey === 'interpreters' ? (
                <AdminInterpreterProfileEditor
                  value={form.interpreterProfile}
                  onChange={(next) => setForm((p) => ({ ...p, interpreterProfile: next }))}
                />
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#E2E7DC] bg-[#F3F5EE]/50 px-5 py-3.5 dark:border-[#223D32] dark:bg-[#12271F]">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full border border-[#E2E7DC] bg-white px-4 py-2 text-xs font-bold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
              >
                {saving ? 'Saving…' : form.id ? 'Save Changes' : 'Create Place'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
