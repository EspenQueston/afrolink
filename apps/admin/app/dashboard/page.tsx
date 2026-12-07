import React from 'react';
import Link from 'next/link';
import { GUANGDONG_CITIES, GUANGDONG_MARKETS } from '@afrolink/config/guangdong';
import {
  createDataAccess,
  getSupabaseConnectionSummary,
  resolveExecutionMode
} from '@afrolink/database';

function ArrowUpRight({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden>
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

const TRUST_GROUPS = [
  { key: 'performance_observed', label: 'Performance observed', hint: 'Field-tested over time', color: '#064E3B' },
  { key: 'location_checked', label: 'Site checked', hint: 'Address visited on site', color: 'rgba(6,78,59,0.7)' },
  { key: 'identity_checked', label: 'Identity checked', hint: 'KYB documents verified', color: 'rgba(6,78,59,0.42)' },
  { key: 'claimed', label: 'Claimed', hint: 'Owner claimed, not yet checked', color: '#F59E0B' },
  { key: 'unclaimed', label: 'Unclaimed', hint: 'Public data only', color: 'rgba(245,158,11,0.35)' },
  { key: 'expired', label: 'Expired', hint: 'Check needs renewal', color: '#5F6E66' }
] as const;

export default async function AdminDashboardPage() {
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const catalogRes = await repos.catalog.searchListings({ limit: 200 }, 'en');
  const listings = catalogRes.items;
  const totalPlaces = catalogRes.totalCount ?? listings.length;
  const verifiedCount = listings.filter((item) =>
    ['identity_checked', 'location_checked', 'performance_observed'].includes(item.trustLevel)
  ).length;
  const verifiedPct = totalPlaces > 0 ? Math.round((verifiedCount / totalPlaces) * 100) : 0;
  const trustBreakdown = TRUST_GROUPS.map((g) => {
    const count = listings.filter((l) => l.trustLevel === g.key).length;
    return { ...g, count, pct: listings.length > 0 ? (count / listings.length) * 100 : 0 };
  }).filter((g) => g.count > 0);
  const pendingCount = Math.max(0, totalPlaces - verifiedCount);
  const ringR = 42;
  const ringLen = 2 * Math.PI * ringR;

  const cityCounts = GUANGDONG_CITIES.map((c) => ({
    code: c.code,
    short: c.name.slice(0, 2).toUpperCase(),
    name: c.name,
    count: listings.filter((l) => l.cityCode === c.code).length
  }));
  const maxCity = Math.max(1, ...cityCounts.map((c) => c.count));

  const supabase = getSupabaseConnectionSummary();
  const dbMode = resolveExecutionMode();
  const syncLabel =
    dbMode === 'postgres'
      ? 'postgres · live'
      : process.env.AFROLINK_LOCAL_STATE_FILE?.trim()
        ? 'shared-sync · web + mobile'
        : 'memory';
  const emailLive = Boolean(process.env.RESEND_API_KEY?.trim());
  const pushLive = Boolean(process.env.EXPO_ACCESS_TOKEN?.trim());
  const amapLive = Boolean(process.env.AMAP_WEB_SERVICE_KEY?.trim());

  return (
    <div className="space-y-5">
      {/* Dashboard header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">Dashboard</h1>
          <p className="mt-0.5 truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            Guangzhou · Foshan · Shenzhen · Dongguan · Zhongshan · Zhaoqing · {supabase.projectRef ?? 'local'} ({syncLabel})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/listings?create=1"
            className="inline-flex items-center rounded-full bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-sm transition hover:bg-[#053F30]"
          >
            + Add Place
          </Link>
          <Link
            href="/team?add=1"
            className="inline-flex items-center rounded-full border border-[#0B1F17]/20 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            + Add Member
          </Link>
        </div>
      </div>

      {/* Compact KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { href: '/listings', label: 'Total Places', value: String(totalPlaces), sub: `${GUANGDONG_MARKETS.length} Guangdong markets`, primary: true },
          { href: '/verifications', label: 'Verified Places', value: String(verifiedCount), sub: `${verifiedPct}% field or KYB checked`, primary: false },
          { href: '/users', label: 'Users Directory', value: 'Live', sub: 'Profiles, blocks & GDPR', primary: false },
          { href: '/team', label: 'Team & RBAC', value: 'AAL2', sub: 'Scoped roles · 53/53 RLS', primary: false }
        ].map((k) => (
          <Link
            key={k.href}
            href={k.href}
            className={`group rounded-2xl p-3.5 transition ${
              k.primary
                ? 'bg-[#064E3B] text-white shadow-sm hover:bg-[#053F30]'
                : 'border border-[#E2E7DC] bg-white hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`truncate text-[11px] font-bold ${k.primary ? 'text-white/85' : 'text-[#5F6E66] dark:text-[#8FA49A]'}`}>
                {k.label}
              </p>
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  k.primary
                    ? 'bg-white/15 text-[#F59E0B]'
                    : 'border border-[#E2E7DC] text-[#064E3B] dark:border-[#223D32] dark:text-[#F59E0B]'
                }`}
              >
                <ArrowUpRight />
              </span>
            </div>
            <p className={`mt-1.5 text-2xl font-black leading-none tracking-tight ${k.primary ? '' : 'text-[#0B1F17] dark:text-white'}`}>
              {k.value}
            </p>
            <p className={`mt-1.5 truncate text-[10px] font-semibold ${k.primary ? 'text-white/75' : 'text-[#5F6E66] dark:text-[#8FA49A]'}`}>
              {k.sub}
            </p>
          </Link>
        ))}
      </div>

      {/* Fernly-style Bento Row 2: City Analytics Pill Bars + Operations Focus + Quick Places List */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.85fr_1fr]">
        {/* City Distribution Pill Bar Chart */}
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
              Places by Guangdong City
            </h2>
            <span className="rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
              6 cities
            </span>
          </div>
          <div className="mt-5 grid grid-cols-6 items-end gap-2.5 pt-2">
            {cityCounts.map((c, idx) => {
              const pct = Math.max(22, Math.round((c.count / maxCity) * 100));
              const highlight = idx === 0 || idx === 2;
              return (
                <Link
                  key={c.code}
                  href={`/listings?city=${c.code}`}
                  className="group flex flex-col items-center gap-1.5"
                >
                  <span className="text-[10px] font-black text-[#5F6E66] group-hover:text-[#064E3B] dark:text-[#8FA49A]">
                    {c.count}
                  </span>
                  <div className="flex h-32 w-full items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-[38px] rounded-full transition group-hover:scale-y-105 ${
                        highlight
                          ? 'bg-[#064E3B]'
                          : idx === 1
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#064E3B]/25 dark:bg-[#10B981]/30'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-extrabold text-[#5F6E66] dark:text-[#8FA49A]">
                    {c.short}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Operations Actions Card */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div>
            <p className="text-xs font-bold text-[#5F6E66] dark:text-[#8FA49A]">Operations</p>
            <h2 className="mt-2 text-lg font-black leading-snug text-[#064E3B] dark:text-[#34D399]">
              KYB, Leads & Moderation
            </h2>
            <p className="mt-1 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
              Max 2 partners per qualified lead · Audited credits.
            </p>
          </div>
          <div className="mt-5 space-y-2">
            <Link
              href="/requests"
              className="inline-flex w-full items-center justify-center rounded-full bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
            >
              Open Requests Queue
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/verifications"
                className="rounded-full border border-[#E2E7DC] py-2 text-center text-[11px] font-bold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:text-white"
              >
                KYB Queue
              </Link>
              <Link
                href="/moderation"
                className="rounded-full border border-[#E2E7DC] py-2 text-center text-[11px] font-bold text-[#0B1F17] transition hover:border-[#064E3B] dark:border-[#223D32] dark:text-white"
              >
                Moderation
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-bold">
              <span
                className={`rounded-full px-2 py-0.5 ${
                  emailLive
                    ? 'bg-[#064E3B]/15 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]'
                    : 'bg-[#F3F5EE] text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]'
                }`}
              >
                Email: {emailLive ? 'Resend' : 'Sandbox'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 ${
                  pushLive
                    ? 'bg-[#064E3B]/15 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]'
                    : 'bg-[#F3F5EE] text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]'
                }`}
              >
                Push: {pushLive ? 'Expo Live' : 'Expo Dev'}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 ${
                  amapLive
                    ? 'bg-[#064E3B]/15 text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#F59E0B]'
                    : 'bg-[#F3F5EE] text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]'
                }`}
              >
                Routing: {amapLive ? 'Amap Live' : 'TD-TOPTW'}
              </span>
            </div>
          </div>
        </section>

        {/* Quick Places Preview Card */}
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">Featured Places</h2>
            <Link
              href="/listings?create=1"
              className="rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:text-white"
            >
              + New
            </Link>
          </div>
          <div className="mt-3.5 space-y-2.5">
            {listings.slice(0, 5).map((item, idx) => (
              <Link
                key={item.id}
                href={`/listings?q=${encodeURIComponent(item.slug)}`}
                className="flex items-center justify-between gap-2.5 rounded-xl p-1.5 transition hover:bg-[#F3F5EE] dark:hover:bg-[#091812]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[11px] font-black ${
                      idx % 2 === 0
                        ? 'bg-[#064E3B] text-[#F59E0B]'
                        : 'bg-[#F59E0B] text-[#0B1F17]'
                    }`}
                  >
                    {item.cityCode.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#0B1F17] dark:text-white">
                      {item.commonName ?? item.title}
                    </p>
                    <p className="truncate text-[10px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                      {item.cityCode} · {item.categoryKey}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Access + Catalog Verification */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">Quick Access</h2>
            <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Tap a module to open</span>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { href: '/listings', title: 'Places', sub: `${totalPlaces} live records` },
              { href: '/users', title: 'Users', sub: 'Search, edit & block' },
              { href: '/team', title: 'Team & Roles', sub: 'RBAC & offboarding' },
              { href: '/partners', title: 'Partners', sub: 'Claims & credits' },
              { href: '/guides', title: 'Guides', sub: 'Multilingual SEO' },
              { href: '/audit', title: 'Audit Trail', sub: 'Immutable ops log' }
            ].map((m, idx) => (
              <Link
                key={m.href}
                href={m.href}
                style={{ ['--qa-delay' as string]: `${idx * 80}ms` } as React.CSSProperties}
                className="afl-qa-card group flex items-start justify-between gap-2 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3 hover:bg-white dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">{m.title}</p>
                  <p className="mt-0.5 truncate text-[10px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">{m.sub}</p>
                </div>
                <span className="afl-qa-arrow inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#E2E7DC] bg-white text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]">
                  <ArrowUpRight />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">Catalog Verification</h2>
            <Link
              href="/verifications"
              className="inline-flex items-center gap-1 rounded-full border border-[#E2E7DC] px-2.5 py-1 text-[10px] font-extrabold text-[#064E3B] transition hover:border-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]"
            >
              KYB queue <ArrowUpRight className="h-2.5 w-2.5" />
            </Link>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-24 w-24 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="50" cy="50" r={ringR} fill="none" strokeWidth="10" className="stroke-[#F3F5EE] dark:stroke-[#091812]" />
                <circle
                  cx="50"
                  cy="50"
                  r={ringR}
                  fill="none"
                  strokeWidth="10"
                  strokeLinecap="round"
                  stroke="#064E3B"
                  strokeDasharray={ringLen}
                  strokeDashoffset={ringLen * (1 - verifiedPct / 100)}
                  style={{ ['--ring-len' as string]: `${ringLen}` } as React.CSSProperties}
                  className="afl-ring-progress dark:stroke-[#34D399]"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-xl font-black leading-none text-[#0B1F17] dark:text-white">{verifiedPct}%</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">verified</p>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#064E3B]/10 p-2.5 dark:bg-[#34D399]/10">
                <p className="text-lg font-black leading-none text-[#064E3B] dark:text-[#34D399]">{verifiedCount}</p>
                <p className="mt-1 text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">Verified</p>
              </div>
              <div className="rounded-xl bg-[#F59E0B]/15 p-2.5">
                <p className="text-lg font-black leading-none text-[#92400E] dark:text-[#F59E0B]">{pendingCount}</p>
                <p className="mt-1 text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">To verify</p>
              </div>
              <p className="col-span-2 text-[10px] font-medium leading-snug text-[#5F6E66] dark:text-[#8FA49A]">
                Verified = identity, site or performance checked.
              </p>
            </div>
          </div>

          {/* Stacked trust-level distribution */}
          <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-[#F3F5EE] dark:bg-[#091812]">
            {trustBreakdown.map((g) => (
              <span
                key={g.key}
                title={`${g.label}: ${g.count}`}
                className="afl-bar-in h-full"
                style={{ width: `${g.pct}%`, backgroundColor: g.color }}
              />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {trustBreakdown.map((g) => (
              <li key={g.key} className="flex items-center justify-between gap-2 text-[11px]" title={g.hint}>
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: g.color }} />
                  <span className="truncate font-semibold text-[#0B1F17] dark:text-[#E6EEE9]">{g.label}</span>
                </span>
                <span className="shrink-0 font-black text-[#0B1F17] dark:text-white">
                  {g.count}
                  <span className="ml-1 font-semibold text-[#5F6E66] dark:text-[#8FA49A]">{Math.round(g.pct)}%</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
