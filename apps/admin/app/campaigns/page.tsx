import React from 'react';
import { AdminCampaignsManager } from '@/components/admin-campaigns-manager';

export default function AdminCampaignsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Campagnes Sponsorisées &amp; Placements
        </h1>
      </div>
      <AdminCampaignsManager />
    </div>
  );
}
