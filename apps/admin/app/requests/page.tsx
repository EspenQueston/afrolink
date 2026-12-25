import React from 'react';
import { AdminRequestsManager } from '@/components/admin-requests-manager';

export default function AdminRequestsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Demandes Qualifiées, Affectations & Crédits B2B
        </h1>
      </div>
      <AdminRequestsManager />
    </div>
  );
}
