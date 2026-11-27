import React from 'react';
import { AdminGuidesManager } from '@/components/admin-guides-manager';

export default function AdminGuidesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          Guides Éditoriaux SEO Multilingues
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Publication et mise à jour des guides pratiques du corridor Guangzhou–Foshan.
        </p>
      </div>
      <AdminGuidesManager />
    </div>
  );
}
