import React from 'react';
import { queryPilotCatalog } from '@afrolink/database';
import { SponsoredBadge, TrustBadge } from '@afrolink/ui-web';

export default function AdminListingsPage() {
  const listings = queryPilotCatalog({ limit: 50 }, 'fr');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Catalogue & Matrice de Traduction
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Publication, suspension et suivi des traductions FR / EN (PT et ZH-CN préparés).
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Fiche / Nom officiel</th>
              <th className="px-4 py-3">Ville & District</th>
              <th className="px-4 py-3">Niveau de Confiance</th>
              <th className="px-4 py-3">Sponsoring</th>
              <th className="px-4 py-3">Langues parlées</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listings.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.officialName}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {item.cityCode.toUpperCase()} · {item.districtName}
                </td>
                <td className="px-4 py-3">
                  <TrustBadge trustLevel={item.trustLevel} locale="fr" />
                </td>
                <td className="px-4 py-3">
                  {item.isSponsoredPlacement ? (
                    <SponsoredBadge locale="fr" />
                  ) : (
                    <span className="text-xs text-slate-400">Organique</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-medium text-slate-700">
                  {item.spokenLanguages.join(', ').toUpperCase()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
