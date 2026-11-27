import React from 'react';
import { AdminModerationManager } from '@/components/admin-moderation-manager';

export default function AdminModerationPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          Modération, Avis Vérifiés & Signalements
        </h1>
        <p className="text-xs text-slate-600 sm:text-sm">
          Validation des avis vérifiés et traitement documenté des signalements utilisateurs.
        </p>
      </div>
      <AdminModerationManager />
    </div>
  );
}
