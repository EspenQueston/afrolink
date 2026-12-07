import React from 'react';
import { AdminBillingManager } from '@/components/admin-billing-manager';

export default function AdminBillingPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Offres B2B, Abonnements &amp; Facturation Externe
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Plans Starter / Verified / Growth / Business, références de facturation hors-app (MVP) et attribution automatique des crédits mensuels.
        </p>
      </div>
      <AdminBillingManager />
    </div>
  );
}
