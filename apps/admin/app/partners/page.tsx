import React from 'react';
import { AdminPartnersManager } from '@/components/admin-partners-manager';

export default function AdminPartnersPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          CRM Partenaires &amp; Performance ROI
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Suivi des organisations vérifiées, plans B2B, soldes de crédits et taux de transformation des leads.
        </p>
      </div>
      <AdminPartnersManager />
    </div>
  );
}
