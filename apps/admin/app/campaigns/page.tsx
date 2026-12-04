import React from 'react';
import { AdminCampaignsManager } from '@/components/admin-campaigns-manager';

export default function AdminCampaignsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          Campagnes Sponsorisées &amp; Placements
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Gestion des emplacements sponsorisés Guangzhou/Foshan — strictement séparés du niveau de confiance KYB.
        </p>
      </div>
      <AdminCampaignsManager />
    </div>
  );
}
