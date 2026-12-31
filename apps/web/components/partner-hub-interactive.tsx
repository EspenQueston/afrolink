'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AFRICAN_COUNTRIES, CHINA_COUNTRY } from '@afrolink/config/countries';
import { formatCityLabel } from '@afrolink/config/guangdong';
import type { PublicLocale, SupportedLocale } from '@afrolink/i18n';
import { processAvatarWithoutBgAsFile } from '@/lib/remove-avatar-bg';
import { AccountSecurityPanel } from './auth/account-security-panel';
import { EncryptedChatWorkspace } from './chat/encrypted-chat-workspace';
import { PartnerBillingPanel } from './partner-billing-panel';
import { PartnerCampaignsPanel } from './partner-campaigns-panel';
import {
  PartnerServicesEditor,
  type PartnerDirectBooking,
  type PartnerEditableListing
} from './partner-services-editor';

type PartnerSection = 'dashboard' | 'messages' | 'services' | 'campaigns' | 'account';

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

interface PartnerAssignment {
  assignmentId: string;
  requestId: string;
  referenceCode: string;
  requestType: string;
  city: string;
  summaryNeed: string;
  status: string;
  creditCost: number;
  contactUnlocked: boolean;
  requesterContactDisplay: string;
  trackedWhatsAppUrl?: string | null;
}

interface PartnerMetrics {
  leadsReceived: number;
  leadsAccepted: number;
  quotesSent: number;
  dealsWon: number;
  creditsSpent: number;
  currentBalance: number;
  profileViews?: number;
  contactClicks?: number;
  directBookingsCount?: number;
  kybStatus?: 'not_submitted' | 'pending' | 'approved' | 'rejected';
  kybSubmittedAt?: string | null;
  kybReviewNote?: string | null;
}

interface PartnerAccountProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  phoneE164: string | null;
  countryCode?: string | null;
  preferredLocale?: string;
  preferredChannel?: string;
}

interface PartnerReview {
  id: string;
  listingName: string;
  authorLabel: string;
  overallRating: number | null;
  comment: string;
  partnerReply: string | null;
  createdAt: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return (name.trim().slice(0, 2) || 'PT').toUpperCase();
}

function PartnerActivityChart({
  views,
  clicks,
  leads,
  isEn
}: {
  views: number;
  clicks: number;
  leads: number;
  isEn: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days = useMemo(() => {
    const labelsFr = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Auj'];
    const labelsEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
    const labels = isEn ? labelsEn : labelsFr;
    const weights = [0.11, 0.14, 0.12, 0.17, 0.15, 0.13, 0.18];
    const baseViews = Math.max(views, 0);
    const baseClicks = Math.max(clicks, 0);
    return labels.map((label, i) => {
      const w = weights[i] ?? 0.14;
      const v = baseViews === 0 ? 0 : Math.max(i === 6 ? 1 : 0, Math.round(baseViews * w));
      const c = baseClicks === 0 ? 0 : Math.round(baseClicks * w);
      return { label, views: v, clicks: c };
    });
  }, [views, clicks, isEn]);

  const maxVal = Math.max(4, ...days.map((d) => Math.max(d.views, d.clicks)));
  const width = 520;
  const height = 165;
  const padX = 22;
  const padY = 18;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const toCoords = (vals: number[]) =>
    vals.map((val, i) => {
      const x = padX + (i / (vals.length - 1)) * chartW;
      const y = padY + chartH - (val / maxVal) * chartH;
      return { x, y, val };
    });

  const viewPts = toCoords(days.map((d) => d.views));
  const clickPts = toCoords(days.map((d) => d.clicks));

  const smoothLine = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return '';
    let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1]!;
      const cur = pts[i]!;
      const cx = ((prev.x + cur.x) / 2).toFixed(1);
      d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${cur.y.toFixed(1)}, ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`;
    }
    return d;
  };

  const viewLine = smoothLine(viewPts);
  const viewArea = `${viewLine} L ${viewPts[viewPts.length - 1]!.x.toFixed(1)} ${(height - padY).toFixed(1)} L ${viewPts[0]!.x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  const clickLine = smoothLine(clickPts);
  const activeDay = hoveredIdx !== null ? days[hoveredIdx] : days[days.length - 1];

  return (
    <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
            {isEn ? '7-Day Visibility Trend' : 'Activité 7 jours'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#064E3B] dark:text-[#34D399]">
            <span className="h-2 w-2 rounded-full bg-[#064E3B] dark:bg-[#34D399]" />
            {isEn ? 'Views' : 'Vues'} ({activeDay?.views ?? views})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#B45309] dark:text-[#F59E0B]">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
            {isEn ? 'Clicks' : 'Clics'} ({activeDay?.clicks ?? clicks})
          </span>
          <span className="hidden rounded-full bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1F17] dark:bg-[#132A20] dark:text-white sm:inline-block">
            {leads} {isEn ? 'leads' : 'leads'}
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
          <defs>
            <linearGradient id="partnerViewsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#064E3B" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#064E3B" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padY + chartH * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-[#E2E7DC] dark:text-[#1D352B]"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            );
          })}
          <path d={viewArea} fill="url(#partnerViewsGrad)" />
          <path d={viewLine} fill="none" stroke="#064E3B" strokeWidth="2.6" strokeLinecap="round" />
          <path d={clickLine} fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 3" />

          {viewPts.map((pt, i) => (
            <g
              key={days[i]!.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={pt.x - chartW / 14}
                y={0}
                width={chartW / 7}
                height={height}
                fill="transparent"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoveredIdx === i ? 5.5 : 3.5}
                fill="#FFFFFF"
                stroke="#064E3B"
                strokeWidth="2.5"
              />
              <circle
                cx={clickPts[i]!.x}
                cy={clickPts[i]!.y}
                r={hoveredIdx === i ? 4.5 : 2.8}
                fill="#F59E0B"
              />
              <text
                x={pt.x}
                y={height - 2}
                textAnchor="middle"
                fontSize="10"
                fontWeight={hoveredIdx === i ? '800' : '600'}
                fill="currentColor"
                className="text-[#5F6E66] dark:text-[#8FA49A]"
              >
                {days[i]!.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function PartnerHubInteractive({ locale }: { locale: SupportedLocale }) {
  const router = useRouter();
  const isEn = locale === 'en';
  const publicLocale: PublicLocale = locale === 'en' ? 'en' : 'fr';

  const [activeSection, setActiveSection] = useState<PartnerSection>('dashboard');
  const [billingFocus, setBillingFocus] = useState<'topup' | 'upgrade' | null>(null);
  const [billingTrigger, setBillingTrigger] = useState(0);
  const [profileFormOpen, setProfileFormOpen] = useState(true);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [insufficientCreditLead, setInsufficientCreditLead] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [kybDismissed, setKybDismissed] = useState(false);

  const [profile, setProfile] = useState<PartnerAccountProfile | null>(null);
  const [assignments, setAssignments] = useState<PartnerAssignment[]>([]);
  const [partnerListings, setPartnerListings] = useState<PartnerEditableListing[]>([]);
  const [directBookings, setDirectBookings] = useState<PartnerDirectBooking[]>([]);
  const [metrics, setMetrics] = useState<PartnerMetrics | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [partnerReviews, setPartnerReviews] = useState<PartnerReview[]>([]);

  const [qrSlug, setQrSlug] = useState('');
  const [qrData, setQrData] = useState<{
    title: string;
    checkInUrl: string;
    expiresAt: string;
    qrSvg: string;
  } | null>(null);
  const [qrPanelOpen, setQrPanelOpen] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [notPartner, setNotPartner] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // KYB Form (when not yet approved)
  const [kybOpen, setKybOpen] = useState(false);
  const [kybLicenseNo, setKybLicenseNo] = useState('');
  const [kybLicenseUrl, setKybLicenseUrl] = useState('');
  const [kybOfficeUrl, setKybOfficeUrl] = useState('');
  const [kybNotes, setKybNotes] = useState('');
  const [kybBusy, setKybBusy] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Review replies
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  // Account Tab Form state (100% synced with /api/v1/me User Account)
  const [accDisplayName, setAccDisplayName] = useState('');
  const [accPhone, setAccPhone] = useState('');
  const [accCountryCode, setAccCountryCode] = useState('');
  const [accPreferredLocale, setAccPreferredLocale] = useState('fr');
  const [accPreferredChannel, setAccPreferredChannel] = useState('whatsapp');
  const [accAvatarUrl, setAccAvatarUrl] = useState<string | null>(null);
  const [accWechatQrUrl, setAccWechatQrUrl] = useState<string | null>(null);
  const [accSaving, setAccSaving] = useState(false);
  const [syncingUserAcc, setSyncingUserAcc] = useState(false);

  const sortedAfricaCountries = useMemo(
    () =>
      [...AFRICAN_COUNTRIES].sort((a, b) =>
        (isEn ? a.nameEn : a.nameFr).localeCompare(isEn ? b.nameEn : b.nameFr, isEn ? 'en' : 'fr')
      ),
    [isEn]
  );

  const primaryListing = partnerListings[0] ?? null;
  const isVerified = metrics?.kybStatus === 'approved';
  const partnerBrandName =
    primaryListing?.commonName ??
    primaryListing?.officialName ??
    profile?.displayName ??
    (isEn ? 'Partner Studio' : 'Espace Partenaire');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('afl-partner-sidebar-collapsed');
      if (saved === '1') setSidebarCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!profile?.id) return;
    try {
      const dismissed = window.localStorage.getItem(`afl-partner-kyb-dismissed:${profile.id}`);
      setKybDismissed(dismissed === '1');
    } catch {
      // ignore storage errors
    }
  }, [profile?.id]);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('afl-partner-sidebar-collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const dismissKybBanner = () => {
    setKybDismissed(true);
    if (profile?.id) {
      try {
        window.localStorage.setItem(`afl-partner-kyb-dismissed:${profile.id}`, '1');
      } catch {
        // ignore
      }
    }
  };

  const loadData = useCallback(async () => {
    try {
      const [aRes, mRes, cRes, lRes, rRes, meRes] = await Promise.all([
        fetch('/api/v1/partner/assignments', { cache: 'no-store' }),
        fetch('/api/v1/partner/metrics', { cache: 'no-store' }),
        fetch('/api/v1/partner/credits', { cache: 'no-store' }),
        fetch('/api/v1/partner/listings', { cache: 'no-store' }),
        fetch('/api/v1/partner/reviews', { cache: 'no-store' }),
        fetch('/api/v1/me', { cache: 'no-store' })
      ]);
      if (aRes.status === 401) {
        setUnauth(true);
        setNotPartner(false);
        return;
      }
      if (aRes.status === 403) {
        setUnauth(false);
        setNotPartner(true);
        return;
      }
      setUnauth(false);
      setNotPartner(false);

      if (aRes.ok) {
        const data = (await aRes.json()) as { items?: PartnerAssignment[] };
        setAssignments(data.items ?? []);
      }
      if (mRes.ok) {
        setMetrics((await mRes.json()) as PartnerMetrics);
      }
      if (cRes.ok) {
        const c = (await cRes.json()) as { balance: number };
        setBalance(c.balance);
      }
      if (lRes.ok) {
        const l = (await lRes.json()) as {
          items?: PartnerEditableListing[];
          directBookings?: PartnerDirectBooking[];
        };
        const items = l.items ?? [];
        setPartnerListings(items);
        setDirectBookings(l.directBookings ?? []);
        if (items[0]) {
          setQrSlug((prev) => prev || items[0]!.slug);
          setAccWechatQrUrl(items[0]!.wechatQrUrl ?? null);
        }
      }
      if (rRes.ok) {
        const rv = (await rRes.json()) as { items?: PartnerReview[] };
        setPartnerReviews(rv.items ?? []);
      }
      if (meRes.ok) {
        const me = (await meRes.json()) as { profile?: PartnerAccountProfile } & Partial<PartnerAccountProfile>;
        const p = me.profile ?? (me.id ? (me as PartnerAccountProfile) : null);
        if (p) {
          setProfile(p);
          setAccDisplayName(p.displayName ?? '');
          setAccPhone(p.phoneE164 ?? '');
          setAccCountryCode(p.countryCode ?? '');
          setAccPreferredLocale(p.preferredLocale ?? 'fr');
          setAccPreferredChannel(p.preferredChannel ?? 'whatsapp');
          setAccAvatarUrl(p.avatarUrl ?? null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const syncFromUserAccount = async () => {
    setSyncingUserAcc(true);
    setToast(null);
    try {
      const res = await fetch('/api/v1/me', { cache: 'no-store' });
      if (!res.ok) {
        setToast(isEn ? 'Could not sync user account.' : 'Échec de synchronisation du compte.');
        return;
      }
      const me = (await res.json()) as { profile?: PartnerAccountProfile } & Partial<PartnerAccountProfile>;
      const p = me.profile ?? (me.id ? (me as PartnerAccountProfile) : null);
      if (p) {
        setProfile(p);
        setAccDisplayName(p.displayName ?? '');
        setAccPhone(p.phoneE164 ?? '');
        setAccCountryCode(p.countryCode ?? '');
        setAccPreferredLocale(p.preferredLocale ?? 'fr');
        setAccPreferredChannel(p.preferredChannel ?? 'whatsapp');
        setAccAvatarUrl(p.avatarUrl ?? null);
        setToast(isEn ? 'Synced with your User Account ✓' : 'Informations importées depuis votre Compte ✓');
      }
    } finally {
      setSyncingUserAcc(false);
    }
  };

  const uploadPartnerFile = async (
    file: File,
    purpose: 'kyb_license' | 'kyb_office' | 'wechat_qr' | 'logo',
    onUrl: (url: string) => void
  ) => {
    setUploadingField(purpose);
    setToast(null);
    try {
      const processedFile =
        purpose === 'logo'
          ? await processAvatarWithoutBgAsFile(file).catch(() => file)
          : file;
      const fd = new FormData();
      fd.append('file', processedFile);
      fd.append('purpose', purpose);
      const res = await fetch('/api/v1/partner/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        setToast(data.message ?? (isEn ? 'Upload failed.' : 'Échec du téléversement.'));
        return;
      }
      onUrl(data.url);
      // Immediately synchronize uploaded Logo/Avatar to User Account (/api/v1/me)
      if (purpose === 'logo') {
        await fetch('/api/v1/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('partner-logo-sync')
          },
          body: JSON.stringify({ avatarUrl: data.url })
        }).catch(() => null);
        router.refresh();
        setToast(
          isEn
            ? 'Logo uploaded (background removed) & synced ✓'
            : 'Logo importé (fond retiré) et synchronisé ✓'
        );
      } else {
        setToast(isEn ? 'File uploaded ✓' : 'Fichier importé ✓');
      }
    } finally {
      setUploadingField(null);
    }
  };

  const saveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccSaving(true);
    setToast(null);
    try {
      const profileRes = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('partner-acc')
        },
        body: JSON.stringify({
          displayName: accDisplayName.trim() || undefined,
          avatarUrl: accAvatarUrl,
          countryCode: accCountryCode ? accCountryCode.toUpperCase() : null,
          preferredLocale: accPreferredLocale,
          preferredChannel: accPreferredChannel
        })
      });
      if (!profileRes.ok) {
        const err = (await profileRes.json().catch(() => ({}))) as { message?: string };
        setToast(err.message ?? (isEn ? 'Profile update failed.' : 'Échec de mise à jour du profil.'));
        return;
      }

      if (accPhone.trim() && accPhone.trim() !== (profile?.phoneE164 ?? '')) {
        await fetch('/api/v1/me/phone', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('partner-phone')
          },
          body: JSON.stringify({ phone: { raw: accPhone.trim() } })
        }).catch(() => null);
      }

      if (primaryListing && accWechatQrUrl !== (primaryListing.wechatQrUrl ?? null)) {
        await fetch('/api/v1/partner/listings', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idem('partner-wqr')
          },
          body: JSON.stringify({
            listingId: primaryListing.id,
            wechatQrUrl: accWechatQrUrl || null
          })
        });
      }

      setToast(
        isEn
          ? 'Partner & User Account saved and synchronized ✓'
          : 'Compte Partenaire & Utilisateur enregistré et synchronisé ✓'
      );
      router.refresh();
      await loadData();
    } finally {
      setAccSaving(false);
    }
  };

  const submitReviewReply = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (reply.length < 3) return;
    setReplyBusyId(reviewId);
    try {
      const res = await fetch(`/api/v1/partner/reviews/${reviewId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply })
      });
      if (res.ok) {
        setToast(isEn ? 'Reply published ✓' : 'Réponse publiée ✓');
        setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
        await loadData();
      } else {
        setToast(isEn ? 'Failed to publish reply.' : 'Échec de publication.');
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const generatePartnerQr = async () => {
    const slug = qrSlug.trim() || primaryListing?.slug || '';
    if (!slug) return;
    setQrBusy(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/v1/partner/qr/${encodeURIComponent(slug)}?locale=${isEn ? 'en' : 'fr'}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        setToast(err.message ?? (isEn ? 'Unable to generate QR.' : 'Impossible de générer le QR.'));
        return;
      }
      const data = (await res.json()) as {
        title: string;
        checkInUrl: string;
        expiresAt: string;
        qrSvg: string;
      };
      setQrData(data);
      setQrPanelOpen(true);
    } finally {
      setQrBusy(false);
    }
  };

  const act = async (
    assignmentId: string,
    endpoint: string,
    body: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(assignmentId);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/partner/assignments/${assignmentId}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem(`partner-${endpoint}`)
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; code?: string; message?: string };
        if (
          res.status === 402 ||
          err.error === 'INSUFFICIENT_CREDITS' ||
          err.code === 'INSUFFICIENT_CREDITS'
        ) {
          setInsufficientCreditLead(assignmentId);
          setToast(
            isEn
              ? 'Not enough credits to accept this request (1 credit required).'
              : 'Vous n’avez pas assez de crédits pour accepter cette demande (1 crédit requis).'
          );
          return;
        }
        setToast(err.message ?? (isEn ? 'Action refused.' : 'Action refusée.'));
        return;
      }
      setInsufficientCreditLead(null);
      setToast(successMsg);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const submitKyb = async (e: React.FormEvent) => {
    e.preventDefault();
    setKybBusy(true);
    setToast(null);
    try {
      const res = await fetch('/api/v1/partner/kyb', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('partner-kyb')
        },
        body: JSON.stringify({
          businessLicenseNo: kybLicenseNo.trim(),
          licenseDocUrl: kybLicenseUrl.trim(),
          officePhotoUrl: kybOfficeUrl.trim(),
          notes: kybNotes.trim() || undefined
        })
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setToast(data.message ?? (isEn ? 'KYB submission failed.' : 'Échec de soumission KYB.'));
        return;
      }
      setKybOpen(false);
      setToast(isEn ? 'KYB dossier submitted ✓' : 'Dossier KYB transmis ✓');
      await loadData();
    } finally {
      setKybBusy(false);
    }
  };

  const quickPlaces = useMemo(
    () =>
      partnerListings.map((l) => ({
        slug: l.slug,
        title: l.commonName ?? l.officialName,
        cityCode: l.cityCode,
        categoryKey: l.categoryKey
      })),
    [partnerListings]
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center rounded-3xl border border-[#DCE5DD] bg-white p-8 dark:border-[#223D32] dark:bg-[#0D2119]">
        <div className="flex items-center gap-3 text-xs font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#064E3B] border-t-transparent" />
          <span>{isEn ? 'Loading Partner Studio…' : 'Chargement de votre Espace Partenaire…'}</span>
        </div>
      </div>
    );
  }

  if (unauth) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-[#DCE5DD] bg-white p-6 text-center shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <h1 className="text-lg font-black text-[#0B1F17] dark:text-white">
          {isEn ? 'Partner Studio' : 'Espace Partenaire'}
        </h1>
        <p className="mt-2 text-xs text-[#5F6E66] dark:text-[#8FA49A]">
          {isEn ? 'Sign in to access your partner workspace.' : 'Connectez-vous pour accéder à votre espace partenaire.'}
        </p>
        <Link
          href={`/${locale}/auth/sign-in?next=/${locale}/partner`}
          className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E]"
        >
          {isEn ? 'Sign in →' : 'Se connecter →'}
        </Link>
      </div>
    );
  }

  if (notPartner) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#DCE5DD] border-t-4 border-t-[#F59E0B] bg-white p-6 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
        <h1 className="text-lg font-black text-[#0B1F17] dark:text-white">
          {isEn ? 'Activate your Partner Studio' : 'Activer votre Espace Partenaire'}
        </h1>
        <p className="mt-1.5 text-xs text-[#5F6E66] dark:text-[#9EB3A9]">
          {isEn
            ? 'Claim your existing business listing or choose a B2B plan to unlock leads, messaging, and analytics.'
            : 'Revendiquez votre fiche entreprise ou choisissez un plan B2B pour débloquer vos leads, la messagerie et vos statistiques.'}
        </p>
        <Link
          href={`/${locale}/partner/join`}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E]"
        >
          {isEn ? 'Claim my business listing →' : 'Revendiquer ma fiche entreprise →'}
        </Link>
      </div>
    );
  }

  const navItems: Array<{
    key: PartnerSection;
    label: string;
    badge?: number;
    icon: React.ReactNode;
  }> = [
    {
      key: 'dashboard',
      label: isEn ? 'Dashboard' : 'Tableau de bord',
      badge: assignments.filter((a) => a.status === 'offered').length || undefined,
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      )
    },
    {
      key: 'messages',
      label: isEn ? 'Messages' : 'Messagerie',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    },
    {
      key: 'services',
      label: isEn ? 'Services' : 'Services',
      badge: directBookings.length || undefined,
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      )
    },
    {
      key: 'campaigns',
      label: isEn ? 'Sponsoring' : 'Sponsorisation',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2Z" />
        </svg>
      )
    },
    {
      key: 'account',
      label: isEn ? 'Account' : 'Compte',
      icon: (
        <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 0 0-16 0" strokeLinecap="round" />
        </svg>
      )
    }
  ];

  const viewsCount = metrics?.profileViews ?? 0;
  const clicksCount = metrics?.contactClicks ?? 0;
  const leadsCount = metrics?.leadsReceived ?? assignments.length;
  const acceptedCount = metrics?.leadsAccepted ?? 0;
  const wonCount = metrics?.dealsWon ?? 0;
  const directCount = metrics?.directBookingsCount ?? directBookings.length;
  const creditsCount = balance ?? metrics?.currentBalance ?? 0;

  const funnelSteps = [
    { label: isEn ? 'Profile Views' : 'Vues fiche', value: viewsCount, color: '#064E3B' },
    { label: isEn ? 'Contact Clicks' : 'Clics contact', value: clicksCount, color: '#0F766E' },
    { label: isEn ? 'Qualified Leads' : 'Leads reçus', value: leadsCount, color: '#F59E0B' },
    { label: isEn ? 'Deals Won' : 'Affaires gagnées', value: wonCount, color: '#0B1F17' }
  ];
  const funnelMax = Math.max(1, ...funnelSteps.map((s) => s.value));

  return (
    <div className="flex flex-col gap-3 md:h-[calc(100vh-88px)] md:flex-row md:gap-4 md:overflow-hidden">
      {/* ── DESKTOP PARTNER STUDIO SIDEBAR (Independent Scroll) ── */}
      <aside
        className={`hidden shrink-0 flex-col justify-between rounded-3xl bg-[#0B1F17] p-3 text-white shadow-lg transition-all duration-200 md:flex md:h-full md:overflow-y-auto ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[252px]'
        }`}
      >
        <div className="space-y-4">
          {/* Brand & Collapse Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            <div className={`flex min-w-0 items-center gap-2.5 ${sidebarCollapsed ? 'justify-center' : ''}`}>
              <div
                className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-full ${
                  accAvatarUrl ? 'bg-transparent' : 'border border-[#F59E0B]/40 bg-[#064E3B]'
                }`}
              >
                {accAvatarUrl ? (
                  <img src={accAvatarUrl} alt={partnerBrandName} className="h-full w-full object-contain" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-xs font-black text-[#F59E0B]">
                    {getInitials(partnerBrandName)}
                  </span>
                )}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-white">{partnerBrandName}</p>
                  <div className="mt-0.5 flex items-center gap-1">
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
                        ✓ {isEn ? 'Verified' : 'Vérifié'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-white/60">
                        {isEn ? 'Partner Studio' : 'Studio Partenaire'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? (isEn ? 'Expand' : 'Agrandir') : (isEn ? 'Collapse' : 'Réduire')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <svg
                className={`h-4 w-4 transition-transform ${sidebarCollapsed ? 'rotate-180' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5" aria-label="Partner Navigation">
            {navItems.map((item) => {
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-extrabold transition ${
                    active
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                  } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#F59E0B]" />
                  )}
                  <span className={active ? 'text-[#F59E0B]' : 'text-white/70'}>{item.icon}</span>
                  {!sidebarCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!sidebarCollapsed && item.badge ? (
                    <span className="rounded-full bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-black text-[#0B1F17]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Actions */}
        <div className="space-y-2 border-t border-white/10 pt-3">
          {primaryListing && (
            <Link
              href={`/${locale}/places/${primaryListing.slug}`}
              title={isEn ? 'View public listing' : 'Voir ma fiche publique'}
              className={`flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white/85 transition hover:bg-white/15 ${
                sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <svg className="h-4 w-4 shrink-0 text-[#F59E0B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="15 3 21 3 21 9" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="10" y1="14" x2="21" y2="3" strokeLinecap="round" />
              </svg>
              {!sidebarCollapsed && <span className="truncate">{isEn ? 'Public listing' : 'Ma fiche publique'}</span>}
            </Link>
          )}
          <Link
            href={`/${locale}/partner/join`}
            title={isEn ? 'Plans & Credits' : 'Plans & Crédits'}
            className={`flex items-center gap-2.5 rounded-2xl bg-[#F59E0B] px-3 py-2.5 text-xs font-black text-[#0B1F17] transition hover:bg-[#FBBF24] ${
              sidebarCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {!sidebarCollapsed && <span className="truncate">{isEn ? 'Boost & Plans' : 'Plans & Crédits'}</span>}
          </Link>
        </div>
      </aside>

      {/* ── MOBILE / PWA TOP STUDIO STRIP ── */}
      <div className="space-y-2.5 md:hidden">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#0B1F17] px-3.5 py-3 text-white shadow-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-full ${
                accAvatarUrl ? 'bg-transparent' : 'border border-[#F59E0B]/40 bg-[#064E3B]'
              }`}
            >
              {accAvatarUrl ? (
                <img src={accAvatarUrl} alt={partnerBrandName} className="h-full w-full object-contain" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-xs font-black text-[#F59E0B]">
                  {getInitials(partnerBrandName)}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-black">{partnerBrandName}</p>
                {isVerified && (
                  <span className="shrink-0 rounded-full bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
                    ✓ {isEn ? 'Verified' : 'Vérifié'}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-semibold text-white/65">
                {creditsCount} {isEn ? 'credits' : 'crédits'}
              </p>
            </div>
          </div>
          <Link
            href={`/${locale}/partner/join`}
            className="shrink-0 rounded-xl bg-[#F59E0B] px-3 py-1.5 text-[11px] font-black text-[#0B1F17]"
          >
            {isEn ? 'Plans' : 'Plans'}
          </Link>
        </div>

        {/* Compact 4-tab bar matching Mobile App */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#DCE5DD] bg-white p-1 dark:border-[#223D32] dark:bg-[#0D2119]">
          {navItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSection(item.key)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-extrabold transition ${
                  active
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-[#5F6E66] hover:bg-[#F3F5EE] dark:text-[#8FA49A] dark:hover:bg-[#132A20]'
                }`}
              >
                <span className={active ? 'text-[#F59E0B]' : ''}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── MAIN WORKSPACE CONTENT (Independent Scroll) ── */}
      <div className="min-w-0 flex-1 space-y-4 md:h-full md:overflow-y-auto md:pr-1">
        {/* Global Toast */}
        {toast ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#0B1F17] px-4 py-2.5 text-xs font-bold text-[#F59E0B] shadow-sm">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="text-white/70 hover:text-white">
              ✕
            </button>
          </div>
        ) : null}

        {/* ═══════════════════════ 1. DASHBOARD SECTION ═══════════════════════ */}
        {activeSection === 'dashboard' && (
          <div className="space-y-4">
            {/* Section Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-black text-[#0B1F17] dark:text-white sm:text-xl">
                  {isEn ? 'Partner Dashboard' : 'Tableau de bord'}
                </h1>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                    ✓ {isEn ? 'Verified' : 'Vérifié'}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void loadData()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold text-[#0B1F17] transition hover:bg-[#F3F5EE] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
              >
                ↻ {isEn ? 'Refresh' : 'Actualiser'}
              </button>
            </div>

            {/* Dismissible KYB Verification Block */}
            {isVerified && !kybDismissed ? (
              <div className="relative flex items-center justify-between gap-3 rounded-2xl border border-[#064E3B]/25 bg-gradient-to-r from-[#064E3B] to-[#0B1F17] px-4 py-3.5 text-white shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-base font-black text-[#0B1F17]">
                    ✓
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-black">{isEn ? 'KYB Verification' : 'Vérification KYB'}</p>
                      <span className="rounded-full bg-[#F59E0B]/20 px-2 py-0.5 text-[10px] font-black uppercase text-[#F59E0B]">
                        {isEn ? 'Verified' : 'Vérifié'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-white/75">
                      {isEn
                        ? 'Your business is verified. Your badge is active on your profile.'
                        : 'Votre entreprise est vérifiée. Votre badge est actif sur votre compte.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissKybBanner}
                  aria-label={isEn ? 'Close banner' : 'Fermer'}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white/80 transition hover:bg-white/20 hover:text-white"
                >
                  ✕
                </button>
              </div>
            ) : !isVerified ? (
              <div className="rounded-2xl border border-[#F59E0B]/40 bg-white p-4 shadow-sm dark:border-[#F59E0B]/30 dark:bg-[#0D2119]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                    <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
                      {isEn ? 'KYB Verification' : 'Vérification KYB'}
                    </h3>
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#92400E]">
                      {metrics?.kybStatus === 'pending'
                        ? isEn ? 'Pending' : 'En attente'
                        : metrics?.kybStatus === 'rejected'
                          ? isEn ? 'Action needed' : 'À corriger'
                          : isEn ? 'Required' : 'Non soumis'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setKybOpen((v) => !v)}
                    className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E]"
                  >
                    {kybOpen
                      ? isEn ? 'Close' : 'Fermer'
                      : isEn ? 'Submit KYB' : 'Déposer mon dossier'}
                  </button>
                </div>
                {kybOpen ? (
                  <form onSubmit={submitKyb} className="mt-3 grid gap-2.5 border-t border-[#E2E7DC] pt-3 text-xs sm:grid-cols-2 dark:border-[#223D32]">
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={kybLicenseNo}
                      onChange={(e) => setKybLicenseNo(e.target.value)}
                      placeholder={isEn ? 'Business License No. (USCC)' : 'N° Licence commerciale (营业执照)'}
                      className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required
                        value={kybLicenseUrl}
                        onChange={(e) => setKybLicenseUrl(e.target.value)}
                        placeholder={isEn ? 'License photo →' : 'Photo licence →'}
                        className="min-w-0 flex-1 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      />
                      <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-3 py-2 text-[11px] font-extrabold text-[#F59E0B]">
                        {uploadingField === 'kyb_license' ? '…' : isEn ? 'Upload' : 'Importer'}
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadPartnerFile(f, 'kyb_license', setKybLicenseUrl);
                          }}
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required
                        value={kybOfficeUrl}
                        onChange={(e) => setKybOfficeUrl(e.target.value)}
                        placeholder={isEn ? 'Office photo →' : 'Photo bureau →'}
                        className="min-w-0 flex-1 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                      />
                      <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-3 py-2 text-[11px] font-extrabold text-[#F59E0B]">
                        {uploadingField === 'kyb_office' ? '…' : isEn ? 'Upload' : 'Importer'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void uploadPartnerFile(f, 'kyb_office', setKybOfficeUrl);
                          }}
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={kybNotes}
                      onChange={(e) => setKybNotes(e.target.value)}
                      placeholder={isEn ? 'Notes (optional)' : 'Précisions (optionnel)'}
                      className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={kybBusy}
                        className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E] disabled:opacity-50"
                      >
                        {kybBusy ? '…' : isEn ? 'Submit KYB' : 'Envoyer pour vérification'}
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            ) : null}

            {/* 4 Modern KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#064E3B] to-[#0B1F17] p-4 text-white shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-white/75">
                    {isEn ? 'Credits' : 'Solde crédits'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setBillingFocus('topup');
                      setActiveSection('account');
                    }}
                    className="rounded-lg bg-[#F59E0B] px-2 py-0.5 text-[10px] font-black text-[#0B1F17] transition hover:bg-[#FBBF24]"
                  >
                    + {isEn ? 'Top up' : 'Recharger'}
                  </button>
                </div>
                <p className="mt-2 text-2xl font-black sm:text-3xl">{creditsCount}</p>
              </div>

              <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Profile Views' : 'Vues fiche'}
                </p>
                <p className="mt-2 text-2xl font-black text-[#0B1F17] dark:text-white sm:text-3xl">{viewsCount}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#064E3B] dark:text-[#34D399]">
                  {clicksCount} {isEn ? 'contact clicks' : 'clics contact'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'B2B Leads' : 'Leads reçus'}
                </p>
                <p className="mt-2 text-2xl font-black text-[#0B1F17] dark:text-white sm:text-3xl">{leadsCount}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {acceptedCount} {isEn ? 'accepted' : 'acceptés'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Direct Requests' : 'Demandes directes'}
                </p>
                <p className="mt-2 text-2xl font-black text-[#F59E0B] sm:text-3xl">{directCount}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {wonCount} {isEn ? 'deals won' : 'gagnés'}
                </p>
              </div>
            </div>

            {/* Charts Row: Simplified on Mobile/PWA (trend only), Full Funnel on Desktop */}
            <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
              <PartnerActivityChart
                views={viewsCount}
                clicks={clicksCount}
                leads={leadsCount}
                isEn={isEn}
              />

              <div className="hidden flex-col justify-between rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] md:flex sm:p-5">
                <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {isEn ? 'Conversion Funnel' : 'Entonnoir de conversion'}
                </h3>
                <div className="mt-3 space-y-3">
                  {funnelSteps.map((step) => {
                    const pct = Math.max(step.value > 0 ? 12 : 3, Math.round((step.value / funnelMax) * 100));
                    return (
                      <div key={step.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#0B1F17] dark:text-white">{step.label}</span>
                          <span className="font-black text-[#064E3B] dark:text-[#34D399]">{step.value}</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F5EE] dark:bg-[#132A20]">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: step.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Leads Inbox */}
            <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                  {isEn ? `B2B Leads Inbox (${assignments.length})` : `Boîte de réception des prospects (${assignments.length})`}
                </h2>
              </div>

              {/* Insufficient Credits Action Prompt: Top-Up OR Upgrade Plan */}
              {insufficientCreditLead ? (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B] bg-[#FEF3C7]/60 p-3.5 text-xs dark:bg-[#F59E0B]/15">
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-[#0B1F17] dark:text-white">
                      {isEn
                        ? 'Insufficient credits to accept this request'
                        : 'Crédits insuffisants pour accepter cette demande'}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#5F6E66] dark:text-[#D5E6DD]">
                      {isEn
                        ? 'Top up credits (3, 5, 10 or 15) or upgrade to a monthly plan.'
                        : 'Rechargez vos crédits (3, 5, 10 ou 15) ou passez à un plan supérieur.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBillingFocus('topup');
                        setActiveSection('account');
                      }}
                      className="rounded-xl bg-[#064E3B] px-3.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]"
                    >
                      + {isEn ? 'Top-Up Credits' : 'Recharger (Top-Up)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBillingFocus('upgrade');
                        setActiveSection('account');
                      }}
                      className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-[11px] font-black text-[#0B1F17] transition hover:bg-[#FBBF24]"
                    >
                      ↑ {isEn ? 'Upgrade Plan' : 'Plan supérieur'}
                    </button>
                  </div>
                </div>
              ) : null}

              {assignments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D6DFD8] bg-[#F3F5EE]/40 py-7 text-center text-xs font-medium text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
                  {isEn ? 'No B2B leads assigned yet.' : 'Aucune demande affectée pour le moment.'}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {assignments.map((a) => (
                    <div
                      key={a.assignmentId}
                      className="flex flex-col justify-between rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/50 p-4 text-xs dark:border-[#223D32] dark:bg-[#091812]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-black text-[#064E3B] dark:text-[#34D399]">{a.referenceCode}</span>
                          <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                            {a.status}
                          </span>
                        </div>
                        <p className="mt-1.5 font-extrabold text-[#0B1F17] dark:text-white">
                          {a.requestType} · {a.city} ({a.creditCost} cr.)
                        </p>
                        <p className="mt-1 text-[#5F6E66] dark:text-[#9EB3A9]">{a.summaryNeed}</p>
                        <p className="mt-2 rounded-xl bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#0B1F17] dark:bg-[#0D2119] dark:text-white">
                          {a.requesterContactDisplay}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#DCE5DD] pt-3 dark:border-[#223D32]">
                        {a.status === 'offered' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === a.assignmentId}
                              onClick={() =>
                                void act(a.assignmentId, 'accept', {}, isEn ? 'Lead accepted ✓' : 'Lead accepté ✓')
                              }
                              className="rounded-xl bg-[#064E3B] px-3 py-1.5 font-extrabold text-white"
                            >
                              {isEn ? `Accept (-${a.creditCost})` : `Accepter (-${a.creditCost} cr.)`}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === a.assignmentId}
                              onClick={() =>
                                void act(a.assignmentId, 'decline', {}, isEn ? 'Lead declined.' : 'Lead refusé.')
                              }
                              className="rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                            >
                              {isEn ? 'Decline' : 'Refuser'}
                            </button>
                          </>
                        ) : null}
                        {a.status === 'accepted' ? (
                          <button
                            type="button"
                            disabled={busyId === a.assignmentId}
                            onClick={() =>
                              void act(a.assignmentId, 'status', { status: 'contacted' }, 'Contacted ✓')
                            }
                            className="rounded-xl bg-[#064E3B] px-3 py-1.5 font-extrabold text-white"
                          >
                            {isEn ? 'Mark Contacted' : 'Contacté'}
                          </button>
                        ) : null}
                        {a.status === 'contacted' ? (
                          <button
                            type="button"
                            disabled={busyId === a.assignmentId}
                            onClick={() =>
                              void act(a.assignmentId, 'status', { status: 'quoted' }, 'Quoted ✓')
                            }
                            className="rounded-xl bg-[#F59E0B] px-3 py-1.5 font-extrabold text-[#0B1F17]"
                          >
                            {isEn ? 'Quote Sent' : 'Devis envoyé'}
                          </button>
                        ) : null}
                        {a.status === 'quoted' ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === a.assignmentId}
                              onClick={() => void act(a.assignmentId, 'status', { status: 'won' }, 'Won ✓')}
                              className="rounded-xl bg-[#064E3B] px-3 py-1.5 font-extrabold text-white"
                            >
                              {isEn ? 'Won' : 'Gagné'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === a.assignmentId}
                              onClick={() => void act(a.assignmentId, 'status', { status: 'lost' }, 'Lost')}
                              className="rounded-xl border border-[#DCE5DD] px-3 py-1.5 font-bold text-[#5F6E66]"
                            >
                              {isEn ? 'Lost' : 'Perdu'}
                            </button>
                          </>
                        ) : null}
                        {a.contactUnlocked && a.trackedWhatsAppUrl ? (
                          <a
                            href={a.trackedWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-xl bg-[#064E3B]/10 px-3 py-1.5 font-extrabold text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]"
                          >
                            WhatsApp ↗
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══════════════════════ 2. MESSAGERIE SECTION ═══════════════════════ */}
        {activeSection === 'messages' && (
          <div className="space-y-3">
            <EncryptedChatWorkspace locale={publicLocale} quickPlaces={quickPlaces} />
          </div>
        )}

        {/* ═══════════════════════ 3. SERVICES SECTION ═══════════════════════ */}
        {activeSection === 'campaigns' && (
          <PartnerCampaignsPanel locale={publicLocale} listings={partnerListings} />
        )}

        {activeSection === 'services' && (
          <div className="space-y-5">
            <PartnerServicesEditor
              locale={locale}
              listings={partnerListings}
              directBookings={directBookings}
              onSaved={(msg) => {
                setToast(msg);
                void loadData();
              }}
            />

            {/* Client Reviews & Partner Public Reply */}
            <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
              <h3 className="mb-3 text-sm font-black text-[#0B1F17] dark:text-white">
                {isEn ? `Client Reviews (${partnerReviews.length})` : `Avis clients (${partnerReviews.length})`}
              </h3>
              {partnerReviews.length === 0 ? (
                <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'No client reviews yet.' : 'Aucun avis client pour le moment.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {partnerReviews.map((rv) => (
                    <div
                      key={rv.id}
                      className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 p-3.5 text-xs dark:border-[#223D32] dark:bg-[#091812]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0B1F17] dark:text-white">
                          {rv.authorLabel} · {rv.listingName}
                        </span>
                        {typeof rv.overallRating === 'number' ? (
                          <span className="font-black text-[#F59E0B]">★ {rv.overallRating}</span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[#0B1F17]/85 dark:text-[#D5E6DD]">{rv.comment}</p>
                      {rv.partnerReply ? (
                        <div className="mt-2 rounded-lg border-l-2 border-[#064E3B] bg-[#064E3B]/10 px-3 py-1.5 text-[11px] text-[#0B1F17] dark:text-[#D5E6DD]">
                          <span className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                            {isEn ? 'Your reply: ' : 'Votre réponse : '}
                          </span>
                          {rv.partnerReply}
                        </div>
                      ) : null}
                      <div className="mt-2.5 flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[rv.id] ?? ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rv.id]: e.target.value }))}
                          placeholder={isEn ? 'Write a public reply…' : 'Répondre publiquement…'}
                          className="min-w-0 flex-1 rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={replyBusyId === rv.id || (replyDrafts[rv.id] ?? '').trim().length < 3}
                          onClick={() => void submitReviewReply(rv.id)}
                          className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white disabled:opacity-40"
                        >
                          {replyBusyId === rv.id ? '…' : isEn ? 'Reply' : 'Répondre'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══════════════════════ 4. COMPTE SECTION (Synchronized with User Account + Security) ═══════════════════════ */}
        {activeSection === 'account' && (
          <div className="space-y-4">
            {/* Useful Partner Business Overview Card */}
            <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Linked Business Entity' : 'Structure partenaire liée'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-black text-[#0B1F17] dark:text-white">{partnerBrandName}</h2>
                    {isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-black text-[#F59E0B]">
                        ✓ {isEn ? 'KYB Verified' : 'Vérifié KYB'}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={syncingUserAcc}
                  onClick={() => void syncFromUserAccount()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#064E3B]/30 bg-[#F3F5EE] px-3 py-1.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white disabled:opacity-50 dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
                >
                  <span>↻</span>
                  <span>
                    {syncingUserAcc
                      ? isEn ? 'Syncing…' : 'Synchro…'
                      : isEn ? 'Import from User Account' : 'Synchroniser depuis mon compte'}
                  </span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-[#F3F5EE]/70 p-3 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'City' : 'Ville'}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-black text-[#0B1F17] dark:text-white">
                    {primaryListing ? formatCityLabel(primaryListing.cityCode) : 'Guangzhou'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE]/70 p-3 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Category' : 'Catégorie'}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-black uppercase text-[#0B1F17] dark:text-white">
                    {primaryListing?.categoryKey ?? 'B2B'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE]/70 p-3 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Listings' : 'Fiches actives'}
                  </p>
                  <p className="mt-0.5 text-xs font-black text-[#064E3B] dark:text-[#34D399]">
                    {partnerListings.length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F5EE]/70 p-3 dark:bg-[#091812]">
                  <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Wallet' : 'Crédits'}
                  </p>
                  <p className="mt-0.5 text-xs font-black text-[#F59E0B]">{creditsCount}</p>
                </div>
              </div>
            </div>

            <form onSubmit={saveAccountProfile} className="space-y-4">
              {/* Identity Header Card with Collapsible Profile Form (Open by default) */}
              <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
                <div className={`flex flex-wrap items-center justify-between gap-3 ${profileFormOpen ? 'border-b border-[#E2E7DC] pb-4 dark:border-[#223D32]' : ''}`}>
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-full ${
                        accAvatarUrl ? 'bg-transparent' : 'border-2 border-[#064E3B] bg-[#0B1F17]'
                      }`}
                    >
                      {accAvatarUrl ? (
                        <img src={accAvatarUrl} alt={partnerBrandName} className="h-full w-full object-contain" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-base font-black text-[#F59E0B]">
                          {getInitials(accDisplayName || partnerBrandName)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-base font-black text-[#0B1F17] dark:text-white">
                          {accDisplayName || partnerBrandName}
                        </h2>
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-black text-[#F59E0B]">
                            ✓ {isEn ? 'Verified' : 'Vérifié'}
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#5F6E66] dark:bg-[#132A20] dark:text-[#8FA49A]">
                            {isEn ? 'Unverified' : 'En attente KYB'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                        {profile?.email ?? '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#064E3B]/30 bg-[#F3F5EE] px-3 py-2 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]">
                      <span>
                        {uploadingField === 'logo'
                          ? isEn ? 'Processing…' : 'Traitement…'
                          : isEn ? 'Logo' : 'Logo'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadPartnerFile(f, 'logo', (url) => setAccAvatarUrl(url));
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setProfileFormOpen((v) => !v)}
                      aria-expanded={profileFormOpen}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      <span>{profileFormOpen ? (isEn ? 'Hide' : 'Fermer') : isEn ? 'Edit' : 'Afficher'}</span>
                      <svg
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${profileFormOpen ? 'rotate-180' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                      >
                        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Synchronized Account Details Fields (Collapsible, Open by default) */}
                {profileFormOpen ? (
                  <div className="mt-4 space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Full Name / Brand' : 'Nom / Raison commerciale'}
                        </span>
                        <input
                          type="text"
                          value={accDisplayName}
                          onChange={(e) => setAccDisplayName(e.target.value)}
                          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        />
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Email Address' : 'Adresse e-mail'}
                        </span>
                        <input
                          type="email"
                          value={profile?.email ?? ''}
                          readOnly
                          className="w-full cursor-not-allowed rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3.5 py-2.5 text-xs font-semibold text-[#5F6E66] dark:border-[#223D32] dark:bg-[#091812]/60 dark:text-[#8FA49A]"
                        />
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Country' : 'Pays'}
                        </span>
                        <select
                          value={accCountryCode}
                          onChange={(e) => setAccCountryCode(e.target.value)}
                          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        >
                          <option value="">{isEn ? '— Select —' : '— Choisir —'}</option>
                          <option value={CHINA_COUNTRY.code}>
                            {isEn ? CHINA_COUNTRY.nameEn : CHINA_COUNTRY.nameFr}
                          </option>
                          {sortedAfricaCountries.map((c) => (
                            <option key={c.code} value={c.code}>
                              {isEn ? c.nameEn : c.nameFr}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Preferred Contact Channel' : 'Canal de contact préféré'}
                        </span>
                        <select
                          value={accPreferredChannel}
                          onChange={(e) => setAccPreferredChannel(e.target.value)}
                          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        >
                          <option value="whatsapp">WhatsApp</option>
                          <option value="wechat">WeChat</option>
                          <option value="phone">{isEn ? 'Phone' : 'Téléphone'}</option>
                          <option value="email">E-mail</option>
                        </select>
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Preferred Language' : 'Langue préférée'}
                        </span>
                        <select
                          value={accPreferredLocale}
                          onChange={(e) => setAccPreferredLocale(e.target.value)}
                          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        >
                          <option value="fr">Français</option>
                          <option value="en">English</option>
                        </select>
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Phone / WhatsApp' : 'Téléphone / WhatsApp'}
                        </span>
                        <input
                          type="tel"
                          value={accPhone}
                          onChange={(e) => setAccPhone(e.target.value)}
                          placeholder="+86 138 0000 0000"
                          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="submit"
                        disabled={accSaving}
                        className="rounded-xl bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053D2E] disabled:opacity-50"
                      >
                        {accSaving
                          ? isEn ? 'Saving…' : 'Enregistrement…'
                          : isEn ? 'Save & Sync' : 'Enregistrer'}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Quick Actions Bar: Mobile = 2 QR buttons horizontal + Top-Up below; Desktop = all 3 on one row */}
              <div className="rounded-2xl border border-[#DCE5DD] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                  {/* 1. WeChat QR Upload Button */}
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-3 py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-[#053D2E]">
                    <svg className="h-4 w-4 shrink-0 text-[#F59E0B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <path d="M14 14h3v3h-3zM20 14v7h-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="truncate">
                      {uploadingField === 'wechat_qr'
                        ? '…'
                        : accWechatQrUrl
                          ? isEn ? 'WeChat QR ✓' : 'QR WeChat ✓'
                          : isEn ? 'Upload QR' : 'Importer QR'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadPartnerFile(f, 'wechat_qr', (url) => setAccWechatQrUrl(url));
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* 2. On-Site Verified QR Button */}
                  <button
                    type="button"
                    disabled={qrBusy || !(qrSlug || primaryListing?.slug)}
                    onClick={() => {
                      if (qrData && !qrPanelOpen) {
                        setQrPanelOpen(true);
                      } else {
                        void generatePartnerQr();
                      }
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#064E3B]/30 bg-[#F3F5EE] px-3 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white disabled:opacity-50 dark:border-[#223D32] dark:bg-[#091812] dark:text-[#34D399]"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="truncate">
                      {qrBusy
                        ? '…'
                        : qrData && !qrPanelOpen
                          ? isEn ? 'Open QR' : 'Afficher QR'
                          : isEn ? 'Generate QR' : 'Générer QR'}
                    </span>
                  </button>

                  {/* 3. Top-Up Credits Button (Full-width row below on mobile; 3rd column on desktop) */}
                  <button
                    type="button"
                    onClick={() => {
                      setBillingFocus('topup');
                      setBillingTrigger((n) => n + 1);
                    }}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-3 py-2.5 text-xs font-black text-[#0B1F17] shadow-xs transition hover:bg-[#FBBF24] md:col-span-1"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="truncate">
                      {isEn ? `Top-Up (${creditsCount} cr.)` : `Top-Up (${creditsCount} cr.)`}
                    </span>
                  </button>
                </div>

                {/* Compact WeChat QR Preview (only when uploaded) */}
                {accWechatQrUrl ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/60 px-3 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                    <div className="flex items-center gap-2.5">
                      <img src={accWechatQrUrl} alt="WeChat QR" className="h-10 w-10 rounded-lg border border-[#DCE5DD] bg-white object-contain p-0.5" />
                      <span className="text-xs font-bold text-[#0B1F17] dark:text-white">
                        {isEn ? 'WeChat QR active' : 'QR WeChat actif'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAccWechatQrUrl(null)}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:border-red-900/40"
                    >
                      {isEn ? 'Remove' : 'Retirer'}
                    </button>
                  </div>
                ) : null}

                {/* Multi-listing selector + Closable On-Site Verified QR Preview */}
                {partnerListings.length > 1 && qrPanelOpen ? (
                  <div className="mt-3 flex items-center gap-2">
                    <select
                      value={qrSlug}
                      onChange={(e) => setQrSlug(e.target.value)}
                      className="flex-1 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-1.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      {partnerListings.map((l) => (
                        <option key={l.id} value={l.slug}>
                          {l.commonName ?? l.officialName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={qrBusy}
                      onClick={() => void generatePartnerQr()}
                      className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-extrabold text-white"
                    >
                      {isEn ? 'Refresh' : 'Actualiser'}
                    </button>
                  </div>
                ) : null}

                {qrData && qrPanelOpen ? (
                  <div className="relative mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
                    <button
                      type="button"
                      onClick={() => setQrPanelOpen(false)}
                      aria-label={isEn ? 'Close QR panel' : 'Fermer la fenêtre QR'}
                      title={isEn ? 'Close' : 'Fermer'}
                      className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-black text-[#5F6E66] shadow-xs transition hover:bg-[#0B1F17] hover:text-white dark:bg-[#0D2119] dark:text-[#8FA49A]"
                    >
                      ✕
                    </button>
                    <div
                      className="afl-keep-light h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#DCE5DD] bg-white p-1.5"
                      dangerouslySetInnerHTML={{ __html: qrData.qrSvg }}
                    />
                    <div className="min-w-0 flex-1 space-y-1 pr-7 text-xs">
                      <p className="font-black text-[#0B1F17] dark:text-white">{qrData.title}</p>
                      <p className="truncate font-mono text-[11px] text-[#064E3B] dark:text-[#34D399]">
                        {qrData.checkInUrl}
                      </p>
                      <p className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                        {isEn ? 'Valid until' : 'Valide jusqu’au'} {qrData.expiresAt.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            </form>

            {/* Billing, Subscription (Upgrade/Downgrade) & Credit Top-Up (3, 5, 10, 15) */}
            <PartnerBillingPanel
              locale={locale}
              initialMode={billingFocus}
              focusTrigger={billingTrigger}
              onUpdated={() => void loadData()}
            />

            {/* Collapsible Security Panel (Closed by default; click "Security / Sécurité" or toggle button to open) */}
            <div className="rounded-2xl border border-[#DCE5DD] bg-white shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
              <button
                type="button"
                onClick={() => setSecurityOpen((v) => !v)}
                aria-expanded={securityOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#F3F5EE]/60 dark:hover:bg-[#132A20]/60 sm:px-5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#10B981]/15 dark:text-[#34D399]">
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-white">
                    {isEn ? 'Security' : 'Sécurité'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-1.5 text-xs font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white">
                  <span>{securityOpen ? (isEn ? 'Close' : 'Fermer') : isEn ? 'Open' : 'Ouvrir'}</span>
                  <svg
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${securityOpen ? 'rotate-180' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                  >
                    <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>
              {securityOpen ? (
                <div className="border-t border-[#E2E7DC] p-4 dark:border-[#223D32] sm:p-5">
                  <AccountSecurityPanel
                    locale={publicLocale}
                    phoneE164={profile?.phoneE164 ?? null}
                    isStaff={false}
                    hideTitle
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
