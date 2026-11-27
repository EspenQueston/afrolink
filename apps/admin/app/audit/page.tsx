import React from 'react';
import { AdminAuditManager } from '@/components/admin-audit-manager';

export default function AdminAuditPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          RBAC Staff & Journal d’Audit Append-Only
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Gestion nominative des habilitations et traçabilité rédigée des opérations sensibles.
        </p>
      </div>
      <AdminAuditManager />
    </div>
  );
}
