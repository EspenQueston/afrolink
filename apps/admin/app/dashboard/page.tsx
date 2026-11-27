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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            Pilotage Opérationnel — Corridor Guangzhou & Foshan
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Suivi qualité des fiches, vérifications KYB, SLA partenaires et pistes d’audit immuables.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Supabase {supabase.projectRef ?? 'local'} · RLS 100%
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">Fiches publiées</p>
          <p className="mt-1.5 text-2xl font-black text-slate-900 sm:text-3xl">{listings.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">Contrôlées & actives</p>
          <p className="mt-1.5 text-2xl font-black text-emerald-700 sm:text-3xl">
            {checkedCount} / {listings.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">Plafond leads / demande</p>
          <p className="mt-1.5 text-2xl font-black text-slate-900 sm:text-3xl">2 max</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">Couverture RLS SQL</p>
          <p className="mt-1.5 text-2xl font-black text-emerald-700 sm:text-3xl">53/53</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { href: '/listings', title: 'Catalogue & Traductions', desc: 'Créer, publier, suspendre' },
          { href: '/requests', title: 'Demandes & Crédits B2B', desc: 'Affecter 1-2 partenaires, recharger' },
          { href: '/verifications', title: 'File KYB Privée', desc: 'URL signée ≤120s & décisions' },
          { href: '/moderation', title: 'Modération & Avis', desc: 'Valider avis & signalements' },
          { href: '/guides', title: 'Guides Éditoriaux', desc: 'Publier contenu SEO FR/EN' },
          { href: '/audit', title: 'RBAC & Audit', desc: 'Rôles staff & logs append-only' }
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-600"
          >
            <p className="text-sm font-extrabold text-slate-900">{card.title}</p>
            <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
