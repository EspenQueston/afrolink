import React from 'react';
import { AdminVerificationsManager } from '@/components/admin-verifications-manager';

export default function AdminVerificationsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          File de Vérification KYB & Terrain
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Consultation sécurisée des justificatifs (URL signée ≤ 120 s) et décisions graduées avec date d’expiration.
        </p>
      </div>
      <AdminVerificationsManager />
    </div>
  );
}
