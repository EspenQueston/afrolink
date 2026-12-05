import React from 'react';
import Link from 'next/link';
import { GUANGDONG_CITIES, GUANGDONG_MARKETS } from '@afrolink/config/guangdong';
import {
  createDataAccess,
  getSupabaseConnectionSummary,
  resolveExecutionMode
} from '@afrolink/database';

export default async function AdminDashboardPage() {
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const catalogRes = await repos.catalog.searchListings({ limit: 200 }, 'en');
  const listings = catalogRes.items;
  const totalPlaces = catalogRes.totalCount ?? listings.length;
  const verifiedCount = listings.filter((item) =>
    ['identity_checked', 'location_checked', 'performance_observed'].includes(item.trustLevel)
  ).length;
  const verifiedPct = totalPlaces > 0 ? Math.round((verifiedCount / totalPlaces) * 100) : 0;

  const cityCounts = GUANGDONG_CITIES.map((c) => ({
    code: c.code,
    short: c.name.slice(0, 2).toUpperCase(),
    name: c.name,
    count: listings.filter((l) => l.cityCode === c.code).length
  }));
  const maxCity = Math.max(1, ...cityCounts.map((c) => c.count));

  const supabase = getSupabaseConnectionSummary();
  const dbMode = resolveExecutionMode();

  return (
    <div className="space-y-6">
      {/* Fernly-style Dashboard Header + Dual Pill CTAs */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#0B1F17] dark:text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
            Guangzhou · Foshan · Shenzhen · Dongguan · Zhongshan · Zhaoqing · Supabase {supabase.projectRef ?? 'local'} ({dbMode})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/listings?create=1"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30]"
          >
            <span>+ Add Place</span>
          </Link>
          <Link
            href="/team?add=1"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0B1F17]/20 bg-white px-4 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
          >
            <span>+ Add Member</span>
          </Link>
        </div>
      </div>

      {/* Fernly-style 4-Column KPI Cards (Card 1 = Deep Emerald Highlight) */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Link
          href="/listings"
          className="group rounded-3xl bg-[#064E3B] p-5 text-white shadow-sm transition hover:bg-[#053F30]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-white/85">Total Places</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-black text-[#064E3B]">
              ↗
            </span>
          </div>
          <p className="mt-3 text-4xl font-black tracking-tight">{totalPlaces}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/80">
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-black text-[#F59E0B]">
              {GUANGDONG_MARKETS.length}
            </span>
            <span>Guangdong markets</span>
          </p>
        </Link>

        <Link
          href="/verifications"
          className="group rounded-3xl border border-[#E2E7DC] bg-white p-5 transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#0B1F17] dark:text-white">Verified Places</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] text-xs font-black text-[#0B1F17] transition group-hover:border-[#064E3B] group-hover:text-[#064E3B] dark:border-[#223D32] dark:text-white">
              ↗
            </span>
          </div>
          <p className="mt-3 text-4xl font-black tracking-tight text-[#0B1F17] dark:text-white">
            {verifiedCount}
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
            {verifiedPct}% field or KYB checked
          </p>
        </Link>

        <Link
          href="/users"
          className="group rounded-3xl border border-[#E2E7DC] bg-white p-5 transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#0B1F17] dark:text-white">Users Directory</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] text-xs font-black text-[#0B1F17] transition group-hover:border-[#064E3B] group-hover:text-[#064E3B] dark:border-[#223D32] dark:text-white">
              ↗
            </span>
          </div>
          <p className="mt-3 text-4xl font-black tracking-tight text-[#0B1F17] dark:text-white">
            Live
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
            Profiles, blocks & GDPR control
          </p>
        </Link>

        <Link
          href="/team"
          className="group rounded-3xl border border-[#E2E7DC] bg-white p-5 transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#0B1F17] dark:text-white">Team & RBAC</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] text-xs font-black text-[#0B1F17] transition group-hover:border-[#064E3B] group-hover:text-[#064E3B] dark:border-[#223D32] dark:text-white">
              ↗
            </span>
          </div>
          <p className="mt-3 text-4xl font-black tracking-tight text-[#0B1F17] dark:text-white">
            AAL2
          </p>
          <p className="mt-2 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
            Scoped roles · 53/53 RLS tables
          </p>
        </Link>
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

      {/* Fernly-style Bento Row 3: Quick Modules + Verification Progress */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.95fr]">
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">Workspace Modules</h2>
            <Link
              href="/users"
              className="rounded-full border border-[#E2E7DC] px-3 py-1 text-[11px] font-bold text-[#064E3B] dark:border-[#223D32] dark:text-[#34D399]"
            >
              Manage Users →
            </Link>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { href: '/listings', title: 'Places CRUD', sub: `${totalPlaces} live records` },
              { href: '/users', title: 'Users Directory', sub: 'Search, edit & block' },
              { href: '/team', title: 'Team & Roles', sub: 'RBAC & offboarding' },
              { href: '/partners', title: 'Partners CRM', sub: 'Claims & credits' },
              { href: '/guides', title: 'Guides CMS', sub: 'Multilingual SEO' },
              { href: '/audit', title: 'Audit Trail', sub: 'Immutable ops log' }
            ].map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3.5 transition hover:border-[#064E3B] hover:bg-white dark:border-[#223D32] dark:bg-[#091812]"
              >
                <p className="text-xs font-black text-[#0B1F17] dark:text-white">{m.title}</p>
                <p className="mt-0.5 text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                  {m.sub}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-3xl border border-[#E2E7DC] bg-white p-5 dark:border-[#223D32] dark:bg-[#12271F]">
          <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
            Catalog Verification Rate
          </h2>
          <div className="my-3 flex flex-col items-center">
            <div className="relative flex h-28 w-48 items-end justify-center overflow-hidden">
              <div className="h-44 w-44 rounded-full border-[16px] border-[#F3F5EE] dark:border-[#091812]" />
              <div
                className="absolute bottom-0 h-44 w-44 rounded-full border-[16px] border-[#064E3B] border-b-transparent border-l-transparent"
                style={{ transform: `rotate(${Math.min(180, Math.round((verifiedPct / 100) * 180)) - 135}deg)` }}
              />
              <div className="absolute bottom-1 text-center">
                <p className="text-3xl font-black text-[#0B1F17] dark:text-white">{verifiedPct}%</p>
                <p className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                  Verified & Checked
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-4 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#064E3B] dark:text-[#34D399]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#064E3B]" /> Verified ({verifiedCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#5F6E66] dark:text-[#8FA49A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> Pending ({Math.max(0, totalPlaces - verifiedCount)})
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
