import React from 'react';

export default function AdminRequestsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pipeline Demandes Qualifiées & Affectation (1–2 Partenaires Max)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Qualification, mise en correspondance manuelle/semi-automatique avec des partenaires
          vérifiés (indépendamment du sponsoring) et invalidation/remboursement objectif idempotent.
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        Endpoints opérationnels : <code>GET /api/admin/requests</code>,{' '}
        <code>POST /api/admin/requests/[id]/assign</code>,{' '}
        <code>POST /api/admin/requests/[id]/invalidate-refund</code> et{' '}
        <code>POST /api/admin/credits/topup</code>.
      </div>
    </div>
  );
}
