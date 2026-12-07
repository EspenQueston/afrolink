import React from 'react';
import { AdminModerationManager } from '@/components/admin-moderation-manager';

export default function AdminModerationPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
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
