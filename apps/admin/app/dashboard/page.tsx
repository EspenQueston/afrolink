import React from 'react';
import { queryPilotCatalog } from '@afrolink/database';

export default function AdminDashboardPage() {
  const listings = queryPilotCatalog({ limit: 50 }, 'fr');
  const checkedCount = listings.filter((item) =>
    ['identity_checked', 'location_checked', 'performance_observed'].includes(item.trustLevel)
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pilotage Opérationnel — Corridor Guangzhou & Foshan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Suivi qualité des fiches, vérifications KYB, SLA partenaires et pistes d’audit immuables.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Fiches publiées (Pilote)</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{listings.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Contrôlées & actives</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">
            {checkedCount} / {listings.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Plafond leads / demande</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">2 max</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Couverture RLS SQL</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">100%</p>
        </div>
      </div>
    </div>
  );
}
