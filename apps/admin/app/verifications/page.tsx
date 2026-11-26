import React from 'react';

export default function AdminVerificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          File de Revendication & Vérification (KYB / Terrain)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Rôle requis : <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">verifier</code> ou{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">admin</code> avec MFA AAL2.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Cloisonnement des preuves documentaires :</strong> les pièces du bucket privé{' '}
        <code>partner-kyb-private</code> ne sont jamais exposées publiquement ; chaque consultation
        génère une URL signée courte (&le; 120s) tracée dans <code>audit_logs</code>.
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">
          Checklist obligatoire d’une décision de vérification
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>Identité du vérificateur et horodatage serveur</li>
          <li>Méthode appliquée (registre AIC/SAMR, visite sur site, visio contradictoire, SLA observé)</li>
          <li>Pièces consultées référencées par UUID</li>
          <li>Date d’expiration explicite déclenchant le basculement automatique en <code>expired</code></li>
          <li>Séparation stricte : un vérificateur ne peut ni modifier les tarifs ni éditer les rôles</li>
        </ul>
      </div>
    </div>
  );
}
