import React from 'react';
import { AdminPartnersManager } from '@/components/admin-partners-manager';

export default function AdminPartnersPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          CRM Partenaires &amp; Performance ROI
        </h1>
      </div>
      <AdminPartnersManager />
    </div>
  );
}
