import React from 'react';
import { AdminRequestsManager } from '@/components/admin-requests-manager';

export default function AdminRequestsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          Demandes Qualifiées, Affectations & Crédits B2B
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Assignation plafonnée à 1–2 partenaires vérifiés, remboursement objectif et rechargement sur facture B2B.
        </p>
      </div>
      <AdminRequestsManager />
    </div>
  );
}
