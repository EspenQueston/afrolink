import React from 'react';
import { AdminGuidesManager } from '@/components/admin-guides-manager';

export default function AdminGuidesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
          Guides Éditoriaux SEO Multilingues
        </h1>
      </div>
      <AdminGuidesManager />
    </div>
  );
}
