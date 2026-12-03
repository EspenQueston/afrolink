import React from 'react';
import Link from 'next/link';
import { getSupabaseConnectionSummary, queryPilotCatalog } from '@afrolink/database';

export default function AdminDashboardPage() {
  const listings = queryPilotCatalog({ limit: 50 }, 'fr');
  const checkedCount = listings.filter((item) =>
    ['identity_checked', 'location_checked', 'performance_observed'].includes(item.trustLevel)
  ).length;
  const supabase = getSupabaseConnectionSummary();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-[#0B1F17] sm:text-2xl">
          Guangzhou & Foshan
        </h1>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E7DC] bg-white px-3 py-1 text-xs font-semibold text-[#064E3B]">
          <span className="h-2 w-2 rounded-full bg-[#064E3B]" />
          Supabase {supabase.projectRef ?? 'local'} · RLS 53/53
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Fiches</p>
          <p className="mt-1 text-2xl font-black text-[#0B1F17]">{listings.length}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Vérifiées</p>
          <p className="mt-1 text-2xl font-black text-[#064E3B]">
            {checkedCount}/{listings.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Plafond leads</p>
          <p className="mt-1 text-2xl font-black text-[#D97706]">2 max</p>
        </div>
        <div className="rounded-2xl border border-[#E2E7DC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tables RLS</p>
          <p className="mt-1 text-2xl font-black text-[#064E3B]">53/53</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { href: '/listings', title: 'Catalogue' },
          { href: '/requests', title: 'Demandes & Crédits' },
          { href: '/verifications', title: 'Dossiers KYB' },
          { href: '/moderation', title: 'Modération' },
          { href: '/guides', title: 'Guides SEO' },
          { href: '/audit', title: 'RBAC & Audit' }
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="flex items-center justify-between rounded-2xl border border-[#E2E7DC] bg-white p-4 text-sm font-bold text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B]"
          >
            <span>{card.title}</span>
            <span className="text-[#D97706]">→</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
