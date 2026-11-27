import React from 'react';
import { AdminListingsManager } from '@/components/admin-listings-manager';

export default function AdminListingsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          Gestion du Catalogue & Traductions
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Création, édition multilingue et cycle de vie (draft, published, suspended, expired, archived).
        </p>
      </div>
      <AdminListingsManager />
    </div>
  );
}
